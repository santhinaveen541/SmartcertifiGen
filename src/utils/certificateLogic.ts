export interface StudentFormValues {
  studentCode: string;
  fullName: string;
  email: string;
  courseName: string;
  eventName: string;
  organizationName: string;
  completionDate: string;
}

export interface CertificateFormValues {
  studentId: number | null;
  studentName: string;
  studentCode: string;
  email: string;
  courseName: string;
  eventName: string;
  organizationName: string;
  completionDate: string;
  issueDate: string;
  description: string;
  signatoryName: string;
  designation: string;
  templateId: number;
  orientation: 'landscape' | 'portrait';
}

export interface FilterableCertificate {
  certificateCode: string;
  studentName: string;
  courseName: string;
  eventName: string;
  issueDate: string;
  templateName: string;
}

export interface CertificateFilters {
  query: string;
  course: string;
  dateFrom: string;
  dateTo: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function validateStudentForm(values: StudentFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.fullName.trim() || values.fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (!values.studentCode.trim() || values.studentCode.trim().length < 2) {
    errors.studentCode = 'Student ID is required.';
  }
  if (!values.email.trim() || !EMAIL_RE.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!values.courseName.trim()) {
    errors.courseName = 'Course or program name is required.';
  }
  if (!values.organizationName.trim()) {
    errors.organizationName = 'Organization name is required.';
  }
  if (!values.completionDate || !isValidDateString(values.completionDate)) {
    errors.completionDate = 'Select a valid completion date.';
  }
  return errors;
}

export function validateCertificateForm(values: CertificateFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.studentName.trim() || values.studentName.trim().length < 2) {
    errors.studentName = 'Recipient name is required.';
  }
  if (!values.studentCode.trim()) {
    errors.studentCode = 'Student ID is required.';
  }
  if (!values.email.trim() || !EMAIL_RE.test(values.email.trim())) {
    errors.email = 'Enter a valid recipient email.';
  }
  if (!values.courseName.trim()) {
    errors.courseName = 'Course or event title is required.';
  }
  if (!values.organizationName.trim()) {
    errors.organizationName = 'Organization name is required.';
  }
  if (!values.completionDate || !isValidDateString(values.completionDate)) {
    errors.completionDate = 'Enter a valid completion date.';
  }
  if (!values.issueDate || !isValidDateString(values.issueDate)) {
    errors.issueDate = 'Enter a valid issue date.';
  } else if (values.completionDate && isValidDateString(values.completionDate) && values.issueDate < values.completionDate) {
    errors.issueDate = 'Issue date cannot precede completion date.';
  }
  if (!values.description.trim() || values.description.trim().length < 10) {
    errors.description = 'Description must be at least 10 characters.';
  }
  if (!values.signatoryName.trim()) {
    errors.signatoryName = 'Authorized signatory name is required.';
  }
  if (!values.designation.trim()) {
    errors.designation = 'Signatory designation is required.';
  }
  if (!values.templateId || values.templateId <= 0) {
    errors.templateId = 'Select a certificate template.';
  }
  return errors;
}

export function formatCertificateCode(year: number, suffix: string): string {
  const cleaned = suffix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6).padEnd(4, '0');
  return `CERT-${year}-${cleaned}`;
}

export function filterCertificates<T extends FilterableCertificate>(
  items: T[],
  filters: CertificateFilters,
): T[] {
  const q = filters.query.trim().toLowerCase();
  const courseFilter = filters.course.trim().toLowerCase();
  return items.filter((item) => {
    if (q) {
      const match =
        item.studentName.toLowerCase().includes(q) ||
        item.certificateCode.toLowerCase().includes(q) ||
        item.courseName.toLowerCase().includes(q) ||
        item.eventName.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (courseFilter && courseFilter !== 'all') {
      if (item.courseName.toLowerCase() !== courseFilter) return false;
    }
    if (filters.dateFrom && item.issueDate < filters.dateFrom) return false;
    if (filters.dateTo && item.issueDate > filters.dateTo) return false;
    return true;
  });
}

export function computeMonthlySeries(
  dates: string[],
  monthsCount = 6,
  referenceDate = new Date(),
): { label: string; key: string; count: number }[] {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const buckets: { label: string; key: string; count: number }[] = [];
  const countsByKey = new Map<string, number>();

  for (const d of dates) {
    if (typeof d === 'string' && d.length >= 7) {
      const key = d.slice(0, 7);
      countsByKey.set(key, (countsByKey.get(key) ?? 0) + 1);
    }
  }

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth();

  for (let i = monthsCount - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(refYear, refMonth - i, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    buckets.push({
      label: `${monthNames[m]} ${String(y).slice(2)}`,
      key,
      count: countsByKey.get(key) ?? 0,
    });
  }
  return buckets;
}

export function computeTemplateBreakdown(
  items: { templateName: string; primaryColor: string }[],
): { name: string; color: string; count: number }[] {
  const map = new Map<string, { name: string; color: string; count: number }>();
  for (const item of items) {
    const existing = map.get(item.templateName);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(item.templateName, {
        name: item.templateName,
        color: item.primaryColor || '#6366F1',
        count: 1,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function safeDisplayFilename(studentName: string, certificateCode: string): string {
  const cleanName = studentName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'recipient';
  const cleanCode = certificateCode
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '')
    .slice(0, 24) || 'CERT';
  return `${cleanCode}_${cleanName}.pdf`;
}

export function formatReadableDate(isoDate: string): string {
  if (!isoDate || !isValidDateString(isoDate)) return isoDate;
  const dt = new Date(`${isoDate}T00:00:00Z`);
  return dt.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getRecipientFontSizePx(name: string, orientation: 'landscape' | 'portrait'): number {
  const len = name.trim().length;
  if (orientation === 'landscape') {
    if (len > 34) return 28;
    if (len > 26) return 34;
    if (len > 19) return 40;
    return 46;
  }
  if (len > 32) return 24;
  if (len > 24) return 30;
  if (len > 18) return 34;
  return 40;
}

export function isSafeHttpOrRelativeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return !url.startsWith('//');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
