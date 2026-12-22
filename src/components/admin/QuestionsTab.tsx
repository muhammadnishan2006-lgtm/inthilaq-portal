import { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { getCampaignService } from '../../services';
import type { QuestionRecord, QuestionType } from '../../types/campaign';

interface QuestionsTabProps {
  questions: QuestionRecord[];
  onRefresh: () => Promise<void>;
}

const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text (Paragraph)' },
  { value: 'tel', label: 'Phone Number' },
  { value: 'email', label: 'Email Address' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown List' },
  { value: 'radio', label: 'Multiple Choice (Radio)' },
];

interface DraftQuestion {
  id?: string;
  field_key?: string;
  label: string;
  type: QuestionType;
  placeholder: string;
  help_text: string;
  optionsText: string;
  allow_other: boolean;
  required: boolean;
  active: boolean;
}

export function QuestionsTab({ questions, onRefresh }: QuestionsTabProps) {
  const service = getCampaignService();
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<DraftQuestion>({
    label: '',
    type: 'text',
    placeholder: '',
    help_text: '',
    optionsText: '',
    allow_other: false,
    required: true,
    active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreateModal = () => {
    setError(null);
    setDraft({
      label: '',
      type: 'text',
      placeholder: '',
      help_text: '',
      optionsText: '',
      allow_other: false,
      required: true,
      active: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (q: QuestionRecord) => {
    setError(null);
    setDraft({
      id: q.id,
      field_key: q.field_key,
      label: q.label,
      type: q.type,
      placeholder: q.placeholder,
      help_text: q.help_text,
      optionsText: q.options.join('\n'),
      allow_other: q.allow_other,
      required: q.required,
      active: q.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const options = draft.optionsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        label: draft.label.trim(),
        type: draft.type,
        placeholder: draft.placeholder.trim(),
        help_text: draft.help_text.trim(),
        options,
        allow_other: draft.allow_other,
        required: draft.required,
        active: draft.active,
      };

      if (draft.id) {
        await service.updateQuestion(draft.id, payload);
      } else {
        await service.createQuestion(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save question.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= questions.length) return;
    const copy = [...questions];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    await service.reorderQuestions(copy.map((q) => q.id));
    await onRefresh();
  };

  const handleDelete = async (q: QuestionRecord) => {
    if (!window.confirm(`Delete custom question "${q.label}"?`)) return;
    await service.deleteQuestion(q.id);
    await onRefresh();
  };

  const needsOptions = draft.type === 'select' || draft.type === 'radio';
  const lockCore = draft.field_key === 'photo' || draft.field_key === 'name';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-2xs">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#053B2C]">
            Registration Form Questions
          </h2>
          <p className="text-xs sm:text-sm text-[#476256]">
            Customize core field labels, dropdown options (such as positions), field ordering, or add custom campaign questions.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] px-4 py-2.5 text-sm font-extrabold text-[#053B2C] shadow-xs hover:bg-[#BEF264] shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Question
        </button>
      </div>

      <div className="space-y-3">
        {questions.map((q, idx) => (
          <div
            key={q.id}
            className={`rounded-2xl border bg-white p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
              q.active ? 'border-emerald-950/10' : 'border-slate-200 bg-slate-50 opacity-75'
            }`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-code text-xs font-bold text-slate-400">#{idx + 1}</span>
                <span className="text-base font-extrabold text-[#053B2C]">{q.label}</span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-600">
                  {q.type}
                </span>
                {q.is_core && (
                  <span className="rounded-md bg-[#053B2C] px-2 py-0.5 text-[11px] font-bold text-[#A3E635]">
                    Core
                  </span>
                )}
                {q.required ? (
                  <span className="rounded-md bg-lime-100 px-2 py-0.5 text-[11px] font-bold text-[#053B2C]">
                    Required
                  </span>
                ) : (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                    Optional
                  </span>
                )}
                {!q.active && (
                  <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">
                    Hidden
                  </span>
                )}
              </div>
              {q.help_text && <p className="text-xs text-[#476256]">{q.help_text}</p>}
              {q.options.length > 0 && (
                <p className="text-xs font-semibold text-[#15803D]">
                  Options: {q.options.join(' • ')} {q.allow_other ? ' (+ Other)' : ''}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                title="Move up"
                className="rounded-lg border border-emerald-950/15 p-2 text-[#053B2C] hover:bg-emerald-50 disabled:opacity-35 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={idx === questions.length - 1}
                onClick={() => handleMove(idx, 1)}
                title="Move down"
                className="rounded-lg border border-emerald-950/15 p-2 text-[#053B2C] hover:bg-emerald-50 disabled:opacity-35 cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openEditModal(q)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-lime-300 bg-lime-100 px-3 py-2 text-xs font-bold text-[#053B2C] hover:bg-lime-200 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
              {!q.is_core && (
                <button
                  type="button"
                  onClick={() => handleDelete(q)}
                  title="Delete question"
                  className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03261C]/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-emerald-950/15 overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-display text-base font-extrabold text-[#053B2C]">
                {draft.id ? 'Edit Question' : 'Add New Question'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close question dialog"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#053B2C]">Question Label</label>
                <input
                  type="text"
                  required
                  value={draft.label}
                  onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                  placeholder="e.g., Campus / Institution Name"
                  className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
                />
              </div>

              {draft.field_key !== 'photo' && (
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#053B2C]">Answer Type</label>
                  <select
                    disabled={lockCore}
                    value={draft.type}
                    onChange={(e) => setDraft({ ...draft, type: e.target.value as QuestionType })}
                    className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm disabled:bg-slate-100 focus:border-[#053B2C] focus:outline-none"
                  >
                    {QUESTION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {needsOptions && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#053B2C]">Options (one per line)</label>
                  <textarea
                    rows={4}
                    value={draft.optionsText}
                    onChange={(e) => setDraft({ ...draft, optionsText: e.target.value })}
                    placeholder={'President\nGeneral Secretary\nTreasurer'}
                    className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#335243] pt-1">
                    <input
                      type="checkbox"
                      checked={draft.allow_other}
                      onChange={(e) => setDraft({ ...draft, allow_other: e.target.checked })}
                      className="accent-[#053B2C]"
                    />
                    Include an &quot;Other (Specify)&quot; custom text option
                  </label>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#053B2C]">Placeholder</label>
                <input
                  type="text"
                  value={draft.placeholder}
                  onChange={(e) => setDraft({ ...draft, placeholder: e.target.value })}
                  className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#053B2C]">Help Text</label>
                <input
                  type="text"
                  value={draft.help_text}
                  onChange={(e) => setDraft({ ...draft, help_text: e.target.value })}
                  className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                  <input
                    type="checkbox"
                    disabled={lockCore}
                    checked={draft.required}
                    onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
                    className="accent-[#053B2C]"
                  />
                  Required field
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                  <input
                    type="checkbox"
                    disabled={lockCore}
                    checked={draft.active}
                    onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                    className="accent-[#053B2C]"
                  />
                  Visible on public form
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-[#F5F9F6]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#053B2C] px-5 py-2 text-sm font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4 text-[#A3E635]" />
                {saving ? 'Saving...' : 'Save Question'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
