import { useEffect, useState } from 'react';
import { CheckCircle2, Download, FileCheck2 } from 'lucide-react';
import type {
  CertificateOrientation,
  CertificateRecord,
  CertificateTemplate,
  Organization,
  Student,
} from '../types';
import { api } from '../api';
import { validateCertificateForm, type CertificateFormValues } from '../utils/certificateLogic';
import { CertificateCanvas } from './CertificateCanvas';

interface GeneratorStudioProps {
  students: Student[];
  templates: CertificateTemplate[];
  organization: Organization | null;
  initialStudent: Student | null;
  initialTemplate: CertificateTemplate | null;
  onCertificateCreated: (cert: CertificateRecord) => Promise<void>;
  onDownloadPdf: (cert: CertificateRecord) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function GeneratorStudio({
  students,
  templates,
  organization,
  initialStudent,
  initialTemplate,
  onCertificateCreated,
  onDownloadPdf,
  onNotify,
}: GeneratorStudioProps) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultTemplate = initialTemplate || templates[0];

  const [form, setForm] = useState<CertificateFormValues>({
    studentId: initialStudent?.id ?? null,
    studentName: initialStudent?.fullName ?? '',
    studentCode: initialStudent?.studentCode ?? '',
    email: initialStudent?.email ?? '',
    courseName: initialStudent?.courseName ?? '',
    eventName: initialStudent?.eventName ?? '',
    organizationName: initialStudent?.organizationName || organization?.name || 'Meridian Institute of Technology',
    completionDate: initialStudent?.completionDate ?? today,
    issueDate: today,
    description:
      defaultTemplate?.descriptionDefault ||
      'In recognition of exceptional dedication, technical mastery, and successful completion of all program evaluations.',
    signatoryName: organization?.defaultSignatory || 'Dr. Elena Vance',
    designation: organization?.defaultDesignation || 'Director of Academic Programs',
    templateId: defaultTemplate?.id ?? 1,
    orientation: defaultTemplate?.orientation ?? 'landscape',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [issuedCert, setIssuedCert] = useState<CertificateRecord | null>(null);

  useEffect(() => {
    if (initialStudent) {
      setForm((prev) => ({
        ...prev,
        studentId: initialStudent.id,
        studentName: initialStudent.fullName,
        studentCode: initialStudent.studentCode,
        email: initialStudent.email,
        courseName: initialStudent.courseName,
        eventName: initialStudent.eventName,
        organizationName: initialStudent.organizationName,
        completionDate: initialStudent.completionDate,
      }));
      setIssuedCert(null);
    }
  }, [initialStudent]);

  useEffect(() => {
    if (initialTemplate) {
      setForm((prev) => ({
        ...prev,
        templateId: initialTemplate.id,
        orientation: initialTemplate.orientation,
        description: initialTemplate.descriptionDefault,
      }));
      setIssuedCert(null);
    }
  }, [initialTemplate]);

  const activeTemplate = templates.find((t) => t.id === form.templateId) || templates[0];

  const handleSelectStudent = (studentIdRaw: string) => {
    if (!studentIdRaw) {
      setForm((prev) => ({ ...prev, studentId: null }));
      return;
    }
    const found = students.find((s) => s.id === Number(studentIdRaw));
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      studentId: found.id,
      studentName: found.fullName,
      studentCode: found.studentCode,
      email: found.email,
      courseName: found.courseName,
      eventName: found.eventName,
      organizationName: found.organizationName,
      completionDate: found.completionDate,
    }));
    setErrors({});
    setIssuedCert(null);
  };

  const handleSelectTemplate = (tpl: CertificateTemplate) => {
    setForm((prev) => ({
      ...prev,
      templateId: tpl.id,
      orientation: tpl.orientation,
      description: prev.description.trim() ? prev.description : tpl.descriptionDefault,
    }));
    setIssuedCert(null);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const fieldErrors = validateCertificateForm(form);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      onNotify('Please review the highlighted fields before generating.', 'error');
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      const res = await api.createCertificate(form);
      setIssuedCert(res.certificate);
      await onCertificateCreated(res.certificate);
      onNotify(`Generated certificate ${res.certificate.certificateCode} for ${res.certificate.studentName}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate certificate.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left Floating Glass Control Panel */}
      <form
        onSubmit={handleGenerate}
        noValidate
        className="glass-surface order-2 space-y-4 rounded-3xl p-5 sm:p-6 xl:order-1 xl:col-span-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Certificate Details</h2>
            <p className="text-xs text-slate-500">Live preview updates as you type</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white/65 p-1 ring-1 ring-slate-200/70">
            {(['landscape', 'portrait'] as CertificateOrientation[]).map((ori) => (
              <button
                key={ori}
                type="button"
                onClick={() => setForm({ ...form, orientation: ori })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  form.orientation === ori
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ori}
              </button>
            ))}
          </div>
        </div>

        {/* Quick pick student */}
        <div>
          <label htmlFor="gen-student-pick" className="mb-1 block text-xs font-semibold text-slate-700">
            Pre-fill from Student Roster
          </label>
          <select
            id="gen-student-pick"
            value={form.studentId ?? ''}
            onChange={(e) => handleSelectStudent(e.target.value)}
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-slate-900"
          >
            <option value="">Enter manually or select a student...</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} — {s.studentCode} ({s.courseName})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-name" className="mb-1 block text-xs font-semibold text-slate-700">
              Recipient Full Name
            </label>
            <input
              id="gen-name"
              type="text"
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              placeholder="Ananya Sharma"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.studentName && <p className="mt-1 text-xs text-rose-600">{errors.studentName}</p>}
          </div>
          <div>
            <label htmlFor="gen-code" className="mb-1 block text-xs font-semibold text-slate-700">
              Student ID
            </label>
            <input
              id="gen-code"
              type="text"
              value={form.studentCode}
              onChange={(e) => setForm({ ...form, studentCode: e.target.value })}
              placeholder="MIT-2026-101"
              className="glass-input font-mono-data w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.studentCode && <p className="mt-1 text-xs text-rose-600">{errors.studentCode}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-email" className="mb-1 block text-xs font-semibold text-slate-700">
              Email Address
            </label>
            <input
              id="gen-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="student@meridian.edu"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email}</p>}
          </div>
          <div>
            <label htmlFor="gen-org" className="mb-1 block text-xs font-semibold text-slate-700">
              Organization Name
            </label>
            <input
              id="gen-org"
              type="text"
              value={form.organizationName}
              onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.organizationName && <p className="mt-1 text-xs text-rose-600">{errors.organizationName}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-course" className="mb-1 block text-xs font-semibold text-slate-700">
              Course / Program Name
            </label>
            <input
              id="gen-course"
              type="text"
              value={form.courseName}
              onChange={(e) => setForm({ ...form, courseName: e.target.value })}
              placeholder="Full-Stack Web Engineering"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.courseName && <p className="mt-1 text-xs text-rose-600">{errors.courseName}</p>}
          </div>
          <div>
            <label htmlFor="gen-event" className="mb-1 block text-xs font-semibold text-slate-700">
              Event Name (optional)
            </label>
            <input
              id="gen-event"
              type="text"
              value={form.eventName}
              onChange={(e) => setForm({ ...form, eventName: e.target.value })}
              placeholder="Annual Capstone Showcase"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-completion" className="mb-1 block text-xs font-semibold text-slate-700">
              Completion Date
            </label>
            <input
              id="gen-completion"
              type="date"
              value={form.completionDate}
              onChange={(e) => setForm({ ...form, completionDate: e.target.value })}
              className="glass-input font-mono-data w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.completionDate && <p className="mt-1 text-xs text-rose-600">{errors.completionDate}</p>}
          </div>
          <div>
            <label htmlFor="gen-issue" className="mb-1 block text-xs font-semibold text-slate-700">
              Certificate Issue Date
            </label>
            <input
              id="gen-issue"
              type="date"
              value={form.issueDate}
              onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              className="glass-input font-mono-data w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.issueDate && <p className="mt-1 text-xs text-rose-600">{errors.issueDate}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="gen-desc" className="mb-1 block text-xs font-semibold text-slate-700">
            Certificate Description
          </label>
          <textarea
            id="gen-desc"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
          />
          {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="gen-signatory" className="mb-1 block text-xs font-semibold text-slate-700">
              Signatory Name
            </label>
            <input
              id="gen-signatory"
              type="text"
              value={form.signatoryName}
              onChange={(e) => setForm({ ...form, signatoryName: e.target.value })}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.signatoryName && <p className="mt-1 text-xs text-rose-600">{errors.signatoryName}</p>}
          </div>
          <div>
            <label htmlFor="gen-designation" className="mb-1 block text-xs font-semibold text-slate-700">
              Designation
            </label>
            <input
              id="gen-designation"
              type="text"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm text-slate-900"
            />
            {errors.designation && <p className="mt-1 text-xs text-rose-600">{errors.designation}</p>}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-liquid-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold cursor-pointer"
        >
          <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          {submitting ? 'Generating PDF Certificate...' : 'Generate & Save Certificate'}
        </button>

        {issuedCert && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/85 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900">Certificate Issued</p>
                  <p className="font-mono-data text-xs text-emerald-700">
                    ID: {issuedCert.certificateCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDownloadPdf(issuedCert)}
                className="btn-liquid-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Right Live Preview & Template Carousel */}
      <div className="order-1 flex flex-col gap-5 xl:order-2 xl:col-span-7">
        <div className="glass-strong flex flex-1 flex-col rounded-3xl p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Live Preview</h2>
              <p className="text-xs text-slate-500">
                {activeTemplate?.name || 'Template'} · A4{' '}
                {form.orientation === 'portrait' ? 'Portrait (210 × 297 mm)' : 'Landscape (297 × 210 mm)'}
              </p>
            </div>
            {issuedCert && (
              <button
                type="button"
                onClick={() => onDownloadPdf(issuedCert)}
                className="btn-liquid-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </button>
            )}
          </div>

          <div className="flex flex-1 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-100/80 via-white/70 to-indigo-50/70 p-4 sm:p-6">
            {activeTemplate && (
              <div className={form.orientation === 'portrait' ? 'w-full max-w-[390px]' : 'w-full max-w-[680px]'}>
                <CertificateCanvas
                  heading={activeTemplate.heading}
                  recipientName={form.studentName || 'Recipient Full Name'}
                  studentCode={form.studentCode || 'MIT-2026-000'}
                  courseName={form.courseName || 'Course or Program Name'}
                  eventName={form.eventName}
                  organizationName={form.organizationName}
                  description={form.description}
                  completionDate={form.completionDate}
                  issueDate={form.issueDate}
                  certificateCode={issuedCert?.certificateCode || 'AUTO-GENERATED'}
                  signatoryName={form.signatoryName}
                  designation={form.designation}
                  primaryColor={activeTemplate.primaryColor}
                  accentColor={activeTemplate.accentColor}
                  bgStyle={activeTemplate.bgStyle}
                  orientation={form.orientation}
                  customBgPath={activeTemplate.customBgPath}
                  logoPath={organization?.logoPath}
                />
              </div>
            )}
          </div>
        </div>

        {/* Template Selection Carousel */}
        <div className="glass-surface rounded-2xl p-4">
          <p className="mb-3 text-xs font-semibold text-slate-700">Select Template Design</p>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {templates.map((tpl) => {
              const selected = tpl.id === form.templateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`flex w-40 shrink-0 flex-col rounded-xl p-2 text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-white ring-2 ring-indigo-500 shadow-md shadow-indigo-500/15'
                      : 'bg-white/60 ring-1 ring-slate-200/70 hover:bg-white'
                  }`}
                >
                  <CertificateCanvas
                    heading={tpl.heading}
                    recipientName={form.studentName || 'Recipient'}
                    studentCode={form.studentCode || 'ID'}
                    courseName={form.courseName || 'Course'}
                    organizationName={form.organizationName}
                    description={tpl.descriptionDefault}
                    completionDate={form.completionDate}
                    issueDate={form.issueDate}
                    certificateCode="PREVIEW"
                    signatoryName={form.signatoryName}
                    designation={form.designation}
                    primaryColor={tpl.primaryColor}
                    accentColor={tpl.accentColor}
                    bgStyle={tpl.bgStyle}
                    orientation="landscape"
                    customBgPath={tpl.customBgPath}
                    compact
                  />
                  <span className="mt-2 truncate text-[11px] font-semibold text-slate-800">
                    {tpl.name.replace(' Certificate', '')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
