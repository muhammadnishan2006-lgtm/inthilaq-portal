import type { RegistrationItem } from '../types/campaign';

/**
 * Generates an inline SVG avatar solely for visual development of the admin dashboard.
 * Never exposed as a real student registration.
 */
function makeSampleAvatar(initials: string, bgHex: string, accentHex: string): string {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgHex}"/>
          <stop offset="100%" stop-color="#03261C"/>
        </linearGradient>
      </defs>
      <rect width="320" height="320" fill="url(#g)"/>
      <circle cx="160" cy="122" r="56" fill="${accentHex}" opacity="0.22"/>
      <circle cx="160" cy="122" r="46" fill="#FFFFFF" opacity="0.14"/>
      <text x="160" y="178" text-anchor="middle" font-family="system-ui, sans-serif" font-size="84" font-weight="800" fill="#FFFFFF">${initials}</text>
      <rect x="42" y="256" width="236" height="32" rx="16" fill="${accentHex}" opacity="0.9"/>
      <text x="160" y="278" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="800" fill="#053B2C">VISUAL SAMPLE</text>
    </svg>
  `.trim();
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/**
 * Realistic sample entries strictly marked origin='sample_dev' for UI inspection only.
 * Separated from live/session registrations and never persisted to Supabase.
 */
export const SAMPLE_DEV_REGISTRATIONS: RegistrationItem[] = [
  {
    id: 'sample-001',
    reg_code: 'SAMPLE-001',
    name: 'Muhammed Nihal K',
    unit: 'Omassery Town Unit',
    phone: '9847000101',
    position: 'President',
    custom_answers: { institution_name: 'MES Arts & Science College' },
    photo_preview_url: makeSampleAvatar('MN', '#064E3B', '#A3E635'),
    origin: 'sample_dev',
    created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
  },
  {
    id: 'sample-002',
    reg_code: 'SAMPLE-002',
    name: 'Fathima Fida P',
    unit: 'Manakkad Unit',
    phone: '9847000102',
    position: 'General Secretary',
    custom_answers: { institution_name: 'GHSS Omassery' },
    photo_preview_url: makeSampleAvatar('FF', '#0A5C36', '#BEF264'),
    origin: 'sample_dev',
    created_at: new Date(Date.now() - 1000 * 60 * 110).toISOString(),
  },
  {
    id: 'sample-003',
    reg_code: 'SAMPLE-003',
    name: 'Shamil Rahman C',
    unit: 'Puthur Unit',
    phone: '9847000103',
    position: 'Treasurer',
    custom_answers: { institution_name: 'Farook College' },
    photo_preview_url: makeSampleAvatar('SR', '#053B2C', '#84CC16'),
    origin: 'sample_dev',
    created_at: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
  },
  {
    id: 'sample-004',
    reg_code: 'SAMPLE-004',
    name: 'Aysha Rinsha V',
    unit: 'Velimanna Unit',
    phone: '9847000104',
    position: 'Vice President',
    custom_answers: { institution_name: 'KMO Arts College, Koduvally' },
    photo_preview_url: makeSampleAvatar('AR', '#065F46', '#A3E635'),
    origin: 'sample_dev',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
  {
    id: 'sample-005',
    reg_code: 'SAMPLE-005',
    name: 'Muhammed Anas T',
    unit: 'Chokkur Unit',
    phone: '9847000105',
    position: 'Joint Secretary',
    custom_answers: { institution_name: 'Markaz Law College' },
    photo_preview_url: makeSampleAvatar('MA', '#042F22', '#BEF264'),
    origin: 'sample_dev',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 50).toISOString(),
  },
];
