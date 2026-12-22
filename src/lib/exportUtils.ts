import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { renderPosterToPngAndUrl } from './posterRenderer';
import { sanitizeExcelCell, sanitizeFilenameSegment } from './sanitize';
import type { PosterConfig, QuestionRecord, RegistrationItem } from '../types/campaign';

export async function buildRegistrationsExcelBlob(
  registrations: RegistrationItem[],
  questions: QuestionRecord[]
): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Inthilaq — MSF Omassery Panchayath';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Registrations', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const customQuestions = questions.filter(
    (q) => !['name', 'unit', 'phone', 'position', 'photo'].includes(q.field_key)
  );
  const knownKeys = new Set(customQuestions.map((q) => q.field_key));
  const extraKeys: string[] = [];
  for (const reg of registrations) {
    for (const key of Object.keys(reg.custom_answers)) {
      if (!knownKeys.has(key)) {
        knownKeys.add(key);
        extraKeys.push(key);
      }
    }
  }

  sheet.columns = [
    { header: 'Reg Code', key: 'reg_code', width: 16 },
    { header: 'Full Name', key: 'name', width: 28 },
    { header: 'Unit / Campus', key: 'unit', width: 26 },
    { header: 'Phone Number', key: 'phone', width: 18 },
    { header: 'Position', key: 'position', width: 22 },
    ...customQuestions.map((q) => ({
      header: q.label,
      key: `custom_${q.field_key}`,
      width: 24,
    })),
    ...extraKeys.map((k) => ({
      header: k.replace(/_/g, ' '),
      key: `custom_${k}`,
      width: 22,
    })),
    { header: 'Record Type', key: 'origin', width: 16 },
    { header: 'Submitted At', key: 'created_at', width: 24 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF053B2C' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 28;

  for (const reg of registrations) {
    const rowData: Record<string, string> = {
      reg_code: sanitizeExcelCell(reg.reg_code),
      name: sanitizeExcelCell(reg.name),
      unit: sanitizeExcelCell(reg.unit),
      phone: sanitizeExcelCell(reg.phone),
      position: sanitizeExcelCell(reg.position),
      origin: reg.origin === 'supabase_live' ? 'Live' : reg.origin === 'session_preview' ? 'Dev Test' : 'Sample',
      created_at: new Date(reg.created_at).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    };
    for (const q of customQuestions) {
      rowData[`custom_${q.field_key}`] = sanitizeExcelCell(reg.custom_answers[q.field_key] ?? '');
    }
    for (const k of extraKeys) {
      rowData[`custom_${k}`] = sanitizeExcelCell(reg.custom_answers[k] ?? '');
    }
    const added = sheet.addRow(rowData);
    added.alignment = { vertical: 'middle', wrapText: true };
  }

  const buf = await workbook.xlsx.writeBuffer();
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function buildPostersZipBlob(
  registrations: RegistrationItem[],
  posterConfig: PosterConfig
): Promise<Blob> {
  const zip = new JSZip();

  for (const reg of registrations) {
    const entryName = `${reg.reg_code}-${sanitizeFilenameSegment(reg.name)}-${sanitizeFilenameSegment(reg.unit, 'unit')}.png`;
    if (reg.poster_preview_url && reg.poster_preview_url.startsWith('data:image/')) {
      const base64 = reg.poster_preview_url.split(',')[1];
      if (base64) {
        zip.file(entryName, base64, { base64: true });
        continue;
      }
    }
    if (reg.poster_preview_url && !reg.poster_preview_url.startsWith('data:')) {
      const res = await fetch(reg.poster_preview_url);
      if (res.ok) {
        zip.file(entryName, await res.blob());
        continue;
      }
    }
    const rendered = await renderPosterToPngAndUrl(posterConfig, {
      photoSrc: reg.photo_preview_url ?? '',
      name: reg.name,
      unit: reg.unit,
      position: reg.position,
    });
    zip.file(entryName, rendered.blob);
  }

  return zip.generateAsync({ type: 'blob' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
