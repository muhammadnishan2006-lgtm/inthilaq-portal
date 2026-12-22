import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Loader2,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { renderPosterToPngAndUrl } from '../../lib/posterRenderer';
import { sanitizeFilenameSegment } from '../../lib/sanitize';
import { getCampaignService } from '../../services';
import type {
  AdminRegistrationsResponse,
  PosterConfig,
  QuestionRecord,
  RegistrationItem,
} from '../../types/campaign';

interface RegistrationsTabProps {
  questions: QuestionRecord[];
  posterConfig: PosterConfig;
}

export function RegistrationsTab({ questions, posterConfig }: RegistrationsTabProps) {
  const service = getCampaignService();
  const [data, setData] = useState<AdminRegistrationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const [positionFilter, setPositionFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [includeSampleDev, setIncludeSampleDev] = useState(true);

  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const [previewItem, setPreviewItem] = useState<RegistrationItem | null>(null);
  const [previewPosterUrl, setPreviewPosterUrl] = useState<string | null>(null);
  const [renderingPreview, setRenderingPreview] = useState(false);

  const [editingItem, setEditingItem] = useState<RegistrationItem | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    unit: string;
    phone: string;
    position: string;
    custom_answers: Record<string, string>;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await service.listRegistrations({
        search,
        unit: unitFilter,
        position: positionFilter,
        dateFrom,
        dateTo,
        includeSampleDev,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load registrations.');
    } finally {
      setLoading(false);
    }
  }, [service, search, unitFilter, positionFilter, dateFrom, dateTo, includeSampleDev]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadRegistrations();
    }, 120);
    return () => clearTimeout(t);
  }, [loadRegistrations]);

  const openPosterPreview = async (reg: RegistrationItem) => {
    setPreviewItem(reg);
    if (reg.poster_preview_url) {
      setPreviewPosterUrl(reg.poster_preview_url);
      return;
    }
    setPreviewPosterUrl(null);
    setRenderingPreview(true);
    try {
      const rendered = await renderPosterToPngAndUrl(posterConfig, {
        photoSrc: reg.photo_preview_url ?? '',
        name: reg.name,
        unit: reg.unit,
        position: reg.position,
      });
      setPreviewPosterUrl(rendered.dataUrl);
    } finally {
      setRenderingPreview(false);
    }
  };

  const handleDownloadSinglePoster = async (reg: RegistrationItem) => {
    let url = reg.poster_preview_url;
    if (!url) {
      const rendered = await renderPosterToPngAndUrl(posterConfig, {
        photoSrc: reg.photo_preview_url ?? '',
        name: reg.name,
        unit: reg.unit,
        position: reg.position,
      });
      url = rendered.dataUrl;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reg.reg_code}-${sanitizeFilenameSegment(reg.name)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const registrations = data?.registrations ?? [];
  const exportableRows = registrations.filter((r) => r.origin !== 'sample_dev');

  const handleExportExcel = async () => {
    setNotice(null);
    if (exportableRows.length === 0) {
      setNotice(
        'No real or session-submitted registrations to export. Sample visual preview data is excluded so it is never treated as real registration records.'
      );
      return;
    }
    setExportingExcel(true);
    try {
      const { buildRegistrationsExcelBlob, triggerBlobDownload } = await import('../../lib/exportUtils');
      const blob = await buildRegistrationsExcelBlob(exportableRows, questions);
      triggerBlobDownload(blob, 'inthilaq-registrations.xlsx');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleDownloadAllZip = async () => {
    setNotice(null);
    if (exportableRows.length === 0) {
      setNotice(
        'No real or session-submitted posters to archive. Submit a registration in the public form to test ZIP export.'
      );
      return;
    }
    setExportingZip(true);
    try {
      const { buildPostersZipBlob, triggerBlobDownload } = await import('../../lib/exportUtils');
      const blob = await buildPostersZipBlob(exportableRows, posterConfig);
      triggerBlobDownload(blob, 'inthilaq-posters.zip');
    } finally {
      setExportingZip(false);
    }
  };

  const handleDelete = async (item: RegistrationItem) => {
    if (!window.confirm(`Delete entry ${item.reg_code} (${item.name})?`)) return;
    await service.deleteRegistration(item.id);
    if (previewItem?.id === item.id) setPreviewItem(null);
    await loadRegistrations();
  };

  const openEdit = (item: RegistrationItem) => {
    setEditingItem(item);
    setEditDraft({
      name: item.name,
      unit: item.unit,
      phone: item.phone,
      position: item.position,
      custom_answers: { ...item.custom_answers },
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editDraft) return;
    setSavingEdit(true);
    try {
      await service.updateRegistration(editingItem.id, editDraft);
      setEditingItem(null);
      setEditDraft(null);
      await loadRegistrations();
    } finally {
      setSavingEdit(false);
    }
  };

  const customQuestions = questions.filter(
    (q) => !['name', 'unit', 'phone', 'position', 'photo'].includes(q.field_key)
  );
  const questionLabelByKey = Object.fromEntries(customQuestions.map((q) => [q.field_key, q.label]));
  const stats = data?.stats;

  return (
    <div className="space-y-6">
      {/* Sample Mode Guardrail Banner */}
      {service.backendMode === 'sample_preview' && (
        <div className="rounded-2xl border border-lime-400/70 bg-lime-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#053B2C] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#053B2C]">
              <span className="font-extrabold">Visual Development Preview:</span> Rows badged{' '}
              <span className="inline-block rounded bg-[#053B2C] px-1.5 py-0.5 text-[10px] font-bold text-[#A3E635]">
                SAMPLE
              </span>{' '}
              are mockup records for UI inspection only and are excluded from real exports.
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#053B2C] shrink-0 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSampleDev}
              onChange={(e) => setIncludeSampleDev(e.target.checked)}
              className="accent-[#053B2C]"
            />
            Show visual sample rows
          </label>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Displayed Entries"
          value={stats?.total ?? 0}
          icon={<Users className="h-5 w-5 text-[#053B2C]" />}
        />
        <StatCard
          label="Units Represented"
          value={stats?.uniqueUnits ?? 0}
          icon={<Archive className="h-5 w-5 text-[#15803D]" />}
        />
        <StatCard
          label="Today's Entries"
          value={stats?.todayCount ?? 0}
          icon={<Calendar className="h-5 w-5 text-[#053B2C]" />}
        />
        <StatCard
          label="Matching Filters"
          value={stats?.filteredCount ?? 0}
          icon={<Search className="h-5 w-5 text-[#15803D]" />}
        />
      </div>

      {/* Filter & Export Toolbar */}
      <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, unit, phone, position, or ID..."
              className="w-full rounded-xl border border-emerald-950/15 bg-white pl-10 pr-4 py-2.5 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none focus:ring-2 focus:ring-[#A3E635]/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-950/15 bg-lime-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#053B2C] hover:bg-lime-100 disabled:opacity-50 cursor-pointer"
            >
              {exportingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              Export Excel ({exportableRows.length})
            </button>
            <button
              type="button"
              onClick={handleDownloadAllZip}
              disabled={exportingZip}
              className="inline-flex items-center gap-2 rounded-xl bg-[#053B2C] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#064E3B] disabled:opacity-50 cursor-pointer"
            >
              {exportingZip ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#A3E635]" />
              ) : (
                <Download className="h-4 w-4 text-[#A3E635]" />
              )}
              Download ZIP ({exportableRows.length})
            </button>
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            aria-label="Filter by Unit"
            className="rounded-xl border border-emerald-950/15 bg-white px-3 py-2 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none"
          >
            <option value="all">All Units</option>
            {(data?.filterOptions.units ?? []).map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <select
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
            aria-label="Filter by Position"
            className="rounded-xl border border-emerald-950/15 bg-white px-3 py-2 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none"
          >
            <option value="all">All Positions</option>
            {(data?.filterOptions.positions ?? []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="rounded-xl border border-emerald-950/15 bg-white px-3 py-2 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="rounded-xl border border-emerald-950/15 bg-white px-3 py-2 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none"
          />

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setUnitFilter('all');
              setPositionFilter('all');
              setDateFrom('');
              setDateTo('');
            }}
            className="rounded-xl border border-emerald-950/15 bg-[#F5F9F6] px-3 py-2 text-sm font-bold text-[#476256] hover:bg-emerald-50 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Responsive Table (Desktop) + Cards (Mobile) */}
      <div className="rounded-2xl border border-emerald-950/10 bg-white shadow-2xs overflow-hidden">
        {loading && !data ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-[#053B2C]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm font-semibold text-red-600">{error}</div>
        ) : registrations.length === 0 ? (
          <div className="p-12 text-center space-y-1.5">
            <p className="font-display text-base font-extrabold text-[#053B2C]">No registrations found</p>
            <p className="text-sm text-[#476256]">
              {service.backendMode === 'supabase'
                ? stats?.total
                  ? 'Try clearing or adjusting your search and filter criteria.'
                  : 'Registrations will appear here as soon as members submit the public campaign form.'
                : 'Adjust your filters, enable sample preview rows, or submit a test entry from the public form.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs xl:text-sm">
                <thead className="bg-[#F5F9F6] border-b border-emerald-950/10 text-[11px] font-extrabold uppercase tracking-wider text-[#476256]">
                  <tr>
                    <th className="px-3 py-3">Member</th>
                    <th className="px-3 py-3">Unit</th>
                    <th className="px-3 py-3">Position</th>
                    <th className="px-3 py-3">Phone</th>
                    <th className="px-3 py-3">Extra Info</th>
                    <th className="px-3 py-3">Submitted</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations.map((reg) => {
                    const customEntries = Object.entries(reg.custom_answers).filter(([, v]) => v.trim());
                    const dt = new Date(reg.created_at);
                    const datePart = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
                    const timePart = dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
                    return (
                      <tr key={reg.id} className="hover:bg-lime-50/35 transition">
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            {reg.photo_preview_url ? (
                              <img
                                src={reg.photo_preview_url}
                                alt={reg.name}
                                className="h-9 w-9 rounded-full object-cover border-2 border-[#84CC16] bg-slate-100 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-[#053B2C] text-[#A3E635] flex items-center justify-center font-bold text-xs shrink-0">
                                {reg.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-[#053B2C] whitespace-nowrap">{reg.name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono-code text-[11px] font-semibold text-[#15803D]">
                                  {reg.reg_code}
                                </span>
                                {reg.origin === 'sample_dev' && (
                                  <span className="rounded bg-[#053B2C] px-1.5 py-0.5 text-[9px] font-bold text-[#A3E635] leading-none">
                                    SAMPLE
                                  </span>
                                )}
                                {reg.origin === 'session_preview' && (
                                  <span className="rounded bg-lime-200 px-1.5 py-0.5 text-[9px] font-bold text-[#053B2C] leading-none">
                                    TEST
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-semibold text-[#335243]">{reg.unit}</td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-full bg-lime-100 px-2.5 py-0.5 text-[11px] font-bold text-[#053B2C] border border-lime-300 whitespace-nowrap">
                            {reg.position}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono-code text-xs text-slate-700 whitespace-nowrap">
                          {reg.phone}
                        </td>
                        <td className="px-3 py-3 max-w-[135px]">
                          {customEntries.length === 0 ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            <div className="space-y-0.5 text-[11px] text-[#476256]">
                              {customEntries.map(([k, v]) => (
                                <div key={k} className="truncate" title={`${questionLabelByKey[k] || k}: ${v}`}>
                                  <span className="font-bold text-[#053B2C]">
                                    {questionLabelByKey[k] || k}:
                                  </span>{' '}
                                  {v}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-[11px] text-[#476256] whitespace-nowrap leading-tight">
                          <div className="font-medium text-slate-700">{datePart}</div>
                          <div>{timePart}</div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openPosterPreview(reg)}
                              title="Preview poster"
                              aria-label={`Preview poster for ${reg.name}`}
                              className="rounded-lg border border-emerald-950/15 p-1.5 text-[#053B2C] hover:bg-emerald-50 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadSinglePoster(reg)}
                              title="Download poster PNG"
                              aria-label={`Download poster for ${reg.name}`}
                              className="rounded-lg border border-lime-300 bg-lime-100 p-1.5 text-[#053B2C] hover:bg-lime-200 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(reg)}
                              title="Edit details"
                              aria-label={`Edit ${reg.name}`}
                              className="rounded-lg border border-emerald-950/15 p-1.5 text-[#053B2C] hover:bg-emerald-50 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(reg)}
                              title="Delete entry"
                              aria-label={`Delete ${reg.name}`}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <div className="md:hidden divide-y divide-slate-100">
              {registrations.map((reg) => (
                <div key={reg.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    {reg.photo_preview_url && (
                      <img
                        src={reg.photo_preview_url}
                        alt={reg.name}
                        className="h-11 w-11 rounded-full object-cover border-2 border-[#84CC16] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[#053B2C] leading-snug">{reg.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span className="font-mono-code text-xs font-semibold text-[#15803D]">
                          {reg.reg_code}
                        </span>
                        {reg.origin === 'sample_dev' && (
                          <span className="rounded bg-[#053B2C] px-1.5 py-0.5 text-[10px] font-bold text-[#A3E635]">
                            SAMPLE
                          </span>
                        )}
                        {reg.origin === 'session_preview' && (
                          <span className="rounded bg-lime-200 px-1.5 py-0.5 text-[10px] font-bold text-[#053B2C]">
                            TEST
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-[#476256] flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-lime-100 px-2.5 py-0.5 text-[11px] font-bold text-[#053B2C] border border-lime-300">
                      {reg.position}
                    </span>
                    <span>
                      Unit: <strong className="text-[#053B2C]">{reg.unit}</strong>
                    </span>
                    <span className="font-mono-code">{reg.phone}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openPosterPreview(reg)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-950/15 py-2 text-xs font-bold text-[#053B2C]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSinglePoster(reg)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A3E635] py-2 text-xs font-extrabold text-[#053B2C]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Poster
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(reg)}
                      className="rounded-xl border border-emerald-950/15 p-2 text-[#053B2C]"
                      aria-label="Edit"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(reg)}
                      className="rounded-xl border border-red-200 p-2 text-red-600"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Poster & Detail Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03261C]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-emerald-950/15 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#053B2C]">{previewItem.name}</h3>
                <p className="text-xs font-semibold text-[#15803D]">
                  {previewItem.reg_code} • {previewItem.position} • {previewItem.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close preview"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
              <div className="rounded-2xl border border-emerald-950/15 bg-[#F5F9F6] overflow-hidden flex items-center justify-center min-h-[260px]">
                {renderingPreview ? (
                  <Loader2 className="h-7 w-7 animate-spin text-[#053B2C]" />
                ) : previewPosterUrl ? (
                  <img
                    src={previewPosterUrl}
                    alt={`Poster for ${previewItem.name}`}
                    className="w-full h-auto block"
                  />
                ) : null}
              </div>
              <div className="space-y-3 text-sm">
                <DetailRow label="Reg Code" value={previewItem.reg_code} />
                <DetailRow label="Full Name" value={previewItem.name} />
                <DetailRow label="Unit" value={previewItem.unit} />
                <DetailRow label="Position" value={previewItem.position} />
                <DetailRow label="Phone" value={previewItem.phone} />
                {Object.entries(previewItem.custom_answers).map(([k, v]) => (
                  <DetailRow key={k} label={questionLabelByKey[k] || k} value={v || '—'} />
                ))}

                <button
                  type="button"
                  onClick={() => handleDownloadSinglePoster(previewItem)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] px-4 py-3 text-sm font-extrabold text-[#053B2C] hover:bg-[#BEF264] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download Poster PNG
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingItem && editDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03261C]/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-emerald-950/15 overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-display text-base font-extrabold text-[#053B2C]">
                Edit Entry ({editingItem.reg_code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close edit dialog"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <EditInput
                label="Full Name"
                value={editDraft.name}
                onChange={(v) => setEditDraft({ ...editDraft, name: v })}
                required
              />
              <EditInput
                label="Unit / Campus"
                value={editDraft.unit}
                onChange={(v) => setEditDraft({ ...editDraft, unit: v })}
              />
              <EditInput
                label="Phone Number"
                value={editDraft.phone}
                onChange={(v) => setEditDraft({ ...editDraft, phone: v })}
              />
              <EditInput
                label="Position"
                value={editDraft.position}
                onChange={(v) => setEditDraft({ ...editDraft, position: v })}
              />
              {Object.entries(editDraft.custom_answers).map(([k, v]) => (
                <EditInput
                  key={k}
                  label={questionLabelByKey[k] || k}
                  value={v}
                  onChange={(val) =>
                    setEditDraft({
                      ...editDraft,
                      custom_answers: { ...editDraft.custom_answers, [k]: val },
                    })
                  }
                />
              ))}
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-[#F5F9F6]">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-[#053B2C] px-5 py-2 text-sm font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 sm:p-5 shadow-2xs flex items-center justify-between">
      <div>
        <p className="text-xs font-bold text-[#476256]">{label}</p>
        <p className="mt-1 font-display text-2xl sm:text-3xl font-black text-[#053B2C]">{value}</p>
      </div>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime-100 border border-lime-300">
        {icon}
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-slate-100 pb-2">
      <div className="text-[11px] font-bold text-[#476256] uppercase">{label}</div>
      <div className="mt-0.5 font-bold text-[#053B2C]">{value}</div>
    </div>
  );
}

function EditInput({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-bold text-[#053B2C]">{label}</label>
      <input
        type="text"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none"
      />
    </div>
  );
}
