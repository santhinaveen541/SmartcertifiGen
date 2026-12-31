import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateStudentForm,
  validateCertificateForm,
  filterCertificates,
  computeMonthlySeries,
  computeTemplateBreakdown,
  safeDisplayFilename,
  formatCertificateCode,
  isValidDateString,
  getRecipientFontSizePx,
  isSafeHttpOrRelativeUrl,
} from './certificateLogic';

test('isValidDateString accepts valid ISO dates and rejects invalid calendar dates', () => {
  assert.equal(isValidDateString('2026-12-30'), true);
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('12/30/2026'), false);
  assert.equal(isValidDateString(''), false);
});

test('validateStudentForm catches missing and invalid fields', () => {
  const errors = validateStudentForm({
    studentCode: '',
    fullName: 'A',
    email: 'invalid-email',
    courseName: '',
    eventName: '',
    organizationName: '',
    completionDate: '2026-99-99',
  });
  assert.ok(errors.fullName);
  assert.ok(errors.studentCode);
  assert.ok(errors.email);
  assert.ok(errors.courseName);
  assert.ok(errors.organizationName);
  assert.ok(errors.completionDate);

  const valid = validateStudentForm({
    studentCode: 'MIT-2026-104',
    fullName: 'Ananya Sharma',
    email: 'ananya.sharma@meridian.edu',
    courseName: 'Full-Stack Engineering',
    eventName: 'Annual Capstone Showcase',
    organizationName: 'Meridian Institute of Technology',
    completionDate: '2026-11-18',
  });
  assert.deepEqual(valid, {});
});

test('validateCertificateForm rejects issue date earlier than completion date', () => {
  const errors = validateCertificateForm({
    studentId: 1,
    studentName: 'Marcus Chen',
    studentCode: 'MIT-2026-202',
    email: 'marcus.chen@meridian.edu',
    courseName: 'Applied Product Design',
    eventName: 'Design Systems Cohort',
    organizationName: 'Meridian Institute of Technology',
    completionDate: '2026-12-10',
    issueDate: '2026-12-01',
    description: 'For outstanding mastery in interface engineering and visual craft.',
    signatoryName: 'Dr. Elena Vance',
    designation: 'Director of Academic Programs',
    templateId: 1,
    orientation: 'landscape',
  });
  assert.equal(errors.issueDate, 'Issue date cannot precede completion date.');
});

test('formatCertificateCode normalizes suffixes safely', () => {
  assert.equal(formatCertificateCode(2026, 'ab-12!x'), 'CERT-2026-AB12X');
  assert.equal(formatCertificateCode(2026, '7f'), 'CERT-2026-7F00');
});

test('filterCertificates filters by query, course, and date range', () => {
  const rows = [
    {
      certificateCode: 'CERT-2026-AA11',
      studentName: 'Maya Patel',
      courseName: 'Data Science',
      eventName: 'Fall Cohort',
      issueDate: '2026-09-15',
      templateName: 'Achievement Certificate',
    },
    {
      certificateCode: 'CERT-2026-BB22',
      studentName: 'Lucas Rivera',
      courseName: 'UI/UX Design',
      eventName: 'Design Sprint',
      issueDate: '2026-11-20',
      templateName: 'Workshop Certificate',
    },
  ];
  assert.equal(filterCertificates(rows, { query: 'bb22', course: 'all', dateFrom: '', dateTo: '' }).length, 1);
  assert.equal(filterCertificates(rows, { query: '', course: 'Data Science', dateFrom: '', dateTo: '' }).length, 1);
  assert.equal(filterCertificates(rows, { query: '', course: 'all', dateFrom: '2026-10-01', dateTo: '2026-12-31' }).length, 1);
  assert.equal(filterCertificates(rows, { query: 'maya', course: 'UI/UX Design', dateFrom: '', dateTo: '' }).length, 0);
});

test('computeMonthlySeries and computeTemplateBreakdown aggregate counts accurately', () => {
  const ref = new Date('2026-12-15T00:00:00Z');
  const series = computeMonthlySeries(
    ['2026-12-01', '2026-12-20', '2026-10-05', '2025-01-01'],
    6,
    ref,
  );
  assert.equal(series.length, 6);
  assert.equal(series[5].key, '2026-12');
  assert.equal(series[5].count, 2);
  assert.equal(series[3].key, '2026-10');
  assert.equal(series[3].count, 1);
  assert.equal(series[0].count, 0);

  const breakdown = computeTemplateBreakdown([
    { templateName: 'Achievement', primaryColor: '#6366F1' },
    { templateName: 'Workshop', primaryColor: '#8B5CF6' },
    { templateName: 'Achievement', primaryColor: '#6366F1' },
  ]);
  assert.equal(breakdown[0].name, 'Achievement');
  assert.equal(breakdown[0].count, 2);
  assert.equal(breakdown[1].count, 1);
});

test('safeDisplayFilename strips traversal and special characters', () => {
  assert.equal(
    safeDisplayFilename('../../etc/passwd<script>', 'CERT-2026-0099'),
    'CERT-2026-0099_etc-passwd-script.pdf',
  );
});

test('getRecipientFontSizePx scales down for long names', () => {
  assert.ok(getRecipientFontSizePx('Dr. Alexandra Bartholomew-Montgomery III', 'landscape') < getRecipientFontSizePx('Maya Lin', 'landscape'));
  assert.ok(getRecipientFontSizePx('Dr. Alexandra Bartholomew-Montgomery III', 'portrait') < getRecipientFontSizePx('Maya Lin', 'portrait'));
});

test('isSafeHttpOrRelativeUrl blocks javascript and data URIs', () => {
  assert.equal(isSafeHttpOrRelativeUrl('/api/uploads/logos/abc.png'), true);
  assert.equal(isSafeHttpOrRelativeUrl('https://meridian.edu'), true);
  assert.equal(isSafeHttpOrRelativeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpOrRelativeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpOrRelativeUrl('//evil.example/x.png'), false);
});
