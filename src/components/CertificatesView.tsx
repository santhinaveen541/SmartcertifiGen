import { useMemo, useState } from 'react';
import { Download, Eye, Search, Trash2, X } from 'lucide-react';
import type { CertificateRecord, CertificateTemplate, Organization } from '../types';
import { api } from '../api';
import { filterCertificates, formatReadableDate } from '../utils/certificateLogic';
import { CertificateCanvas } from './CertificateCanvas';

interface CertificatesViewProps {
  certificates: CertificateRecord[];
  templates: CertificateTemplate[];
  organization: Organization | null;
  onRefresh: () => Promise<void>;
  onDownloadPdf: (cert: CertificateRecord) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function CertificatesView({
  certificates,
  templates,
  organization,
  onRefresh,
  onDownloadPdf,
  onNotify,
}: CertificatesViewProps) {
  const [query, setQuery] = useState('');
  const [course, setCourse] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CertificateRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const courses = useMemo(
    () => Array.from(new Set(certificates.map((c) => c.courseName))).sort(),
    [certificates],
  );

  const filtered = useMemo(
    () => filterCertificates(certificates, { query, course, dateFrom, dateTo }),
    [certificates, query, course, dateFrom, dateTo],
  );

  const clearFilters = () => {
    setQuery('');
    setCourse('all');
    setDateFrom('');
    setDateTo('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteCertificate(deleteTarget.id);
      onNotify(`Deleted certificate ${deleteTarget.certificateCode}.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete certificate.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(query || course !== 'all' || dateFrom || dateTo);

  return (
    <div className="space-y-5">
      {/* Search & Filter Panel */}
      <div className="glass-surface grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-4">
          <label htmlFor="cert-search" className="mb-1 block text-[11px] font-semibold text-slate-600">
            Search Name or Certificate ID
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="cert-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Ananya or CERT-2026-9041"
              className="glass-input w-full rounded-xl py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="cert-course" className="mb-1 block text-[11px] font-semibold text-slate-600">
            Course Filter
          </label>
          <select
            id="cert-course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="glass-input w-full rounded-xl px-3 py-2 text-sm"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="cert-from" className="mb-1 block text-[11px] font-semibold text-slate-600">
            From Date
          </label>
          <input
            id="cert-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="glass-input font-mono-data w-full rounded-xl px-3 py-2 text-xs"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="cert-to" className="mb-1 block text-[11px] font-semibold text-slate-600">
            To Date
          </label>
          <input
            id="cert-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="glass-input font-mono-data w-full rounded-xl px-3 py-2 text-xs"
          />
        </div>

        <div className="lg:col-span-1">
          <button
            type="button"
            disabled={!hasFilters}
            onClick={clearFilters}
            className="btn-liquid-secondary w-full rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-45 cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {/* History Table */}
      <div className="glass-surface overflow-hidden rounded-3xl p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="font-mono-data text-slate-800">{filtered.length}</strong> of{' '}
            <strong className="font-mono-data text-slate-800">{certificates.length}</strong> issued certificates
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-xs font-semibold text-slate-500">
                <th className="pb-3 pr-4">Certificate ID</th>
                <th className="pb-3 pr-4">Recipient</th>
                <th className="pb-3 pr-4">Program & Template</th>
                <th className="pb-3 pr-4">Issue Date</th>
                <th className="pb-3 pr-4">Format</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {filtered.map((cert) => (
                <tr key={cert.id} className="transition-colors hover:bg-white/55">
                  <td className="font-mono-data py-3.5 pr-4 text-xs font-semibold text-indigo-700">
                    {cert.certificateCode}
                  </td>
                  <td className="py-3.5 pr-4">
                    <p className="font-semibold text-slate-900">{cert.studentName}</p>
                    <p className="text-xs text-slate-500">{cert.studentCode}</p>
                  </td>
                  <td className="py-3.5 pr-4">
                    <p className="text-slate-800">{cert.courseName}</p>
                    <p className="text-xs text-slate-500">{cert.templateName}</p>
                  </td>
                  <td className="font-mono-data py-3.5 pr-4 text-xs text-slate-600">
                    {formatReadableDate(cert.issueDate)}
                  </td>
                  <td className="py-3.5 pr-4 text-xs capitalize text-slate-600">
                    A4 {cert.orientation}
                  </td>
                  <td className="py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Preview certificate ${cert.certificateCode}`}
                        onClick={() => setPreviewCert(cert)}
                        className="btn-liquid-secondary rounded-lg p-1.5 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Download PDF ${cert.certificateCode}`}
                        onClick={() => onDownloadPdf(cert)}
                        className="btn-liquid-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        PDF
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete certificate ${cert.certificateCode}`}
                        onClick={() => setDeleteTarget(cert)}
                        className="btn-liquid-secondary rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No certificates matched the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview certificate ${previewCert.certificateCode}`}
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="glass-strong w-full max-w-4xl rounded-3xl p-6 fade-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{previewCert.studentName}</h2>
                <p className="font-mono-data text-xs text-slate-500">
                  {previewCert.certificateCode} · {previewCert.courseName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewCert(null)}
                className="btn-liquid-secondary rounded-xl p-2 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-[68vh] overflow-y-auto rounded-2xl bg-slate-100/75 p-4 sm:p-6">
              <div className={previewCert.orientation === 'portrait' ? 'mx-auto max-w-sm' : 'mx-auto max-w-2xl'}>
                <CertificateCanvas
                  heading={
                    templates.find((t) => t.id === previewCert.templateId)?.heading ||
                    previewCert.templateName
                  }
                  recipientName={previewCert.studentName}
                  studentCode={previewCert.studentCode}
                  courseName={previewCert.courseName}
                  eventName={previewCert.eventName}
                  organizationName={previewCert.organizationName}
                  description={previewCert.description}
                  completionDate={previewCert.completionDate}
                  issueDate={previewCert.issueDate}
                  certificateCode={previewCert.certificateCode}
                  signatoryName={previewCert.signatoryName}
                  designation={previewCert.designation}
                  primaryColor={previewCert.primaryColor}
                  accentColor={previewCert.accentColor}
                  bgStyle={previewCert.bgStyle}
                  orientation={previewCert.orientation}
                  customBgPath={previewCert.customBgPath}
                  logoPath={organization?.logoPath}
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                className="btn-liquid-secondary rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => onDownloadPdf(previewCert)}
                className="btn-liquid-primary inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm certificate deletion"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="glass-strong w-full max-w-md rounded-3xl p-6 fade-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900">Revoke Certificate Record?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Permanently delete <strong className="font-mono-data">{deleteTarget.certificateCode}</strong> issued to{' '}
              <strong>{deleteTarget.studentName}</strong> and remove its archived PDF file?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-liquid-secondary rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Certificate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
