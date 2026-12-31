import { useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import type { CertificateOrientation, CertificateTemplate, Organization } from '../types';
import { api } from '../api';
import { CertificateCanvas } from './CertificateCanvas';

interface TemplatesViewProps {
  templates: CertificateTemplate[];
  organization: Organization | null;
  onRefresh: () => Promise<void>;
  onSelectTemplate: (template: CertificateTemplate) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function TemplatesView({
  templates,
  organization,
  onRefresh,
  onSelectTemplate,
  onNotify,
}: TemplatesViewProps) {
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Custom');
  const [heading, setHeading] = useState('Certificate of Excellence');
  const [descriptionDefault, setDescriptionDefault] = useState(
    'In recognition of outstanding participation, dedication, and achievement throughout the program.',
  );
  const [orientation, setOrientation] = useState<CertificateOrientation>('landscape');
  const [primaryColor, setPrimaryColor] = useState('#4F46E5');
  const [accentColor, setAccentColor] = useState('#8B5CF6');
  const [bgFile, setBgFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<number | null>(null);

  const categories = ['All', ...Array.from(new Set(templates.map((t) => t.category)))];
  const visible =
    filterCategory === 'All'
      ? templates
      : templates.filter((t) => t.category === filterCategory);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onNotify('Enter a template name of at least 2 characters.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('name', name.trim());
      fd.append('category', category.trim() || 'Custom');
      fd.append('heading', heading.trim() || 'Certificate of Achievement');
      fd.append('descriptionDefault', descriptionDefault.trim());
      fd.append('orientation', orientation);
      fd.append('primaryColor', primaryColor);
      fd.append('accentColor', accentColor);
      if (bgFile) {
        fd.append('background', bgFile);
      }
      await api.createTemplate(fd);
      onNotify(`Created template "${name.trim()}".`);
      setCreateOpen(false);
      setName('');
      setBgFile(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create template.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplaceBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replaceTargetId) return;
    try {
      await api.uploadTemplateBackground(replaceTargetId, file);
      onNotify('Custom background uploaded and applied.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setReplaceTargetId(null);
    }
  };

  const handleDelete = async (tpl: CertificateTemplate) => {
    try {
      await api.deleteTemplate(tpl.id);
      onNotify(`Deleted custom template "${tpl.name}".`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete template.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleReplaceBg}
      />

      {/* Filter & Action Toolbar */}
      <div className="glass-surface flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/55 p-1 ring-1 ring-slate-200/70">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterCategory === cat
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="btn-liquid-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Custom Template
        </button>
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((tpl) => (
          <article key={tpl.id} className="glass-surface glass-card-interactive flex flex-col rounded-2xl p-4">
            <div className="flex h-52 items-center justify-center rounded-xl bg-slate-100/75 p-3">
              <div className={tpl.orientation === 'portrait' ? 'w-[130px]' : 'w-full max-w-[270px]'}>
                <CertificateCanvas
                  heading={tpl.heading}
                  recipientName="Ananya Sharma"
                  studentCode="MIT-2026-101"
                  courseName="Applied Design Systems"
                  organizationName={organization?.name || 'Meridian Institute of Technology'}
                  description={tpl.descriptionDefault}
                  completionDate="2026-12-12"
                  issueDate="2026-12-18"
                  certificateCode="CERT-2026-9041"
                  signatoryName={organization?.defaultSignatory || 'Dr. Elena Vance'}
                  designation={organization?.defaultDesignation || 'Director of Academic Programs'}
                  primaryColor={tpl.primaryColor}
                  accentColor={tpl.accentColor}
                  bgStyle={tpl.bgStyle}
                  orientation={tpl.orientation}
                  customBgPath={tpl.customBgPath}
                  logoPath={organization?.logoPath}
                  compact
                />
              </div>
            </div>

            <div className="mt-4 flex flex-1 flex-col justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">{tpl.name}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {tpl.category} · {tpl.orientation === 'portrait' ? 'A4 Portrait' : 'A4 Landscape'} ·{' '}
                  {tpl.isBuiltin ? 'Built-in' : 'Custom'}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl)}
                  className="btn-liquid-primary flex-1 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  Use in Studio
                </button>
                <button
                  type="button"
                  aria-label={`Upload background for ${tpl.name}`}
                  title="Upload custom background image"
                  onClick={() => {
                    setReplaceTargetId(tpl.id);
                    replaceInputRef.current?.click();
                  }}
                  className="btn-liquid-secondary rounded-xl p-2 cursor-pointer"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                </button>
                {!tpl.isBuiltin && (
                  <button
                    type="button"
                    aria-label={`Delete ${tpl.name}`}
                    onClick={() => handleDelete(tpl)}
                    className="btn-liquid-secondary rounded-xl p-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Create Custom Template Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Create custom certificate template"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="glass-strong w-full max-w-xl rounded-3xl p-6 fade-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Upload Custom Template</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                className="btn-liquid-secondary rounded-xl p-2 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="tpl-name" className="mb-1 block text-xs font-semibold text-slate-700">
                    Template Name
                  </label>
                  <input
                    id="tpl-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Annual Gala Award"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-category" className="mb-1 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <input
                    id="tpl-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Custom"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tpl-heading" className="mb-1 block text-xs font-semibold text-slate-700">
                  Certificate Heading
                </label>
                <input
                  id="tpl-heading"
                  type="text"
                  value={heading}
                  onChange={(e) => setHeading(e.target.value)}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="tpl-desc" className="mb-1 block text-xs font-semibold text-slate-700">
                  Default Description
                </label>
                <textarea
                  id="tpl-desc"
                  rows={2}
                  value={descriptionDefault}
                  onChange={(e) => setDescriptionDefault(e.target.value)}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="tpl-orientation" className="mb-1 block text-xs font-semibold text-slate-700">
                    Format
                  </label>
                  <select
                    id="tpl-orientation"
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as CertificateOrientation)}
                    className="glass-input w-full rounded-xl px-3 py-2.5 text-sm"
                  >
                    <option value="landscape">A4 Landscape</option>
                    <option value="portrait">A4 Portrait</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl-primary" className="mb-1 block text-xs font-semibold text-slate-700">
                    Primary Color
                  </label>
                  <input
                    id="tpl-primary"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="glass-input h-10 w-full cursor-pointer rounded-xl p-1"
                  />
                </div>
                <div>
                  <label htmlFor="tpl-accent" className="mb-1 block text-xs font-semibold text-slate-700">
                    Accent Color
                  </label>
                  <input
                    id="tpl-accent"
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="glass-input h-10 w-full cursor-pointer rounded-xl p-1"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tpl-bg-file" className="mb-1 block text-xs font-semibold text-slate-700">
                  Background Image (PNG, JPEG, or WebP, max 5 MB)
                </label>
                <label
                  htmlFor="tpl-bg-file"
                  className="glass-input flex cursor-pointer items-center justify-center gap-2 rounded-xl border-dashed px-4 py-4 text-xs font-medium text-slate-600"
                >
                  <ImagePlus className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                  <span>{bgFile ? bgFile.name : 'Choose custom background image (optional)'}</span>
                </label>
                <input
                  id="tpl-bg-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setBgFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="btn-liquid-secondary rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-liquid-primary rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Save Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
