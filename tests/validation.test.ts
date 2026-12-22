import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CORE_QUESTIONS } from '../src/config/defaults.js';
import { sanitizeExcelCell, sanitizeFilenameSegment, sanitizeSvgText } from '../src/lib/sanitize.js';
import {
  isValidPhone,
  makeFieldKey,
  normalizePhone,
  validateRegistrationInputs,
} from '../src/lib/validation.js';

test('phone validation and normalization', () => {
  assert.equal(isValidPhone('9847000101'), true);
  assert.equal(isValidPhone('+91 98470-00101'), true);
  assert.equal(isValidPhone('12345'), false);
  assert.equal(normalizePhone('+91 98470-00101'), '+919847000101');
});

test('makeFieldKey generates unique snake_case keys', () => {
  const existing = new Set(['name', 'institution_name']);
  assert.equal(makeFieldKey('Institution Name', existing), 'institution_name_2');
  assert.equal(makeFieldKey('Blood Group?', existing), 'blood_group');
});

test('sanitization helpers guard Excel cells, filenames, and SVG scripts', () => {
  assert.equal(sanitizeExcelCell('=CMD()'), "'=CMD()");
  assert.equal(sanitizeExcelCell('Omassery'), 'Omassery');
  assert.equal(sanitizeFilenameSegment('../../Muhammed Ali!'), 'Muhammed-Ali');
  assert.equal(
    sanitizeSvgText('<svg onload="alert(1)"><script>bad()</script><circle/></svg>'),
    '<svg><circle/></svg>'
  );
});

test('validateRegistrationInputs enforces required photo and supports Other role', () => {
  const missingPhoto = validateRegistrationInputs(
    DEFAULT_CORE_QUESTIONS,
    { name: 'Nihal', unit: 'Omassery', phone: '9847000101', position: 'President' },
    {},
    false
  );
  assert.equal(missingPhoto.ok, false);

  const validOther = validateRegistrationInputs(
    DEFAULT_CORE_QUESTIONS,
    { name: 'Fida', unit: 'Manakkad', phone: '98470 00102', position: '__other__' },
    { position: 'Media Secretary' },
    true
  );
  assert.equal(validOther.ok, true);
  if (validOther.ok) {
    assert.equal(validOther.data.position, 'Media Secretary');
    assert.equal(validOther.data.phone, '9847000102');
  }
});
