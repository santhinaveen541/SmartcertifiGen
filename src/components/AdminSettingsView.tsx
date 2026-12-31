import { useEffect, useState } from 'react';
import { Building2, Save, Upload } from 'lucide-react';
import type { ActivityLog, Organization } from '../types';
import { api } from '../api';
import { isSafeHttpOrRelativeUrl } from '../utils/certificateLogic';

interface AdminSettingsViewProps {
  organization: Organization | null;
  activityLogs: ActivityLog[];
  onRefresh: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function AdminSettingsView({
  organization,
  activityLogs,
  onRefresh,
  onNotify,
}: AdminSettingsViewProps) {
  const [name, setName] = useState(organization?.name || '');
  const [tagline, setTagline] = useState(organization?.tagline || '');
  const [website, setWebsite] = useState(organization?.website || '');
  const [defaultSignatory, setDefaultSignatory] = useState(organization?.defaultSignatory || '');
  const [defaultDesignation, setDefaultDesignation] = useState(organization?.defaultDesignation || '');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logQuery, setLogQuery] = useState('');

  useEffect(() => {
    if (organization) {
      setName(organization.name);
      setTagline(organization.tagline);
      setWebsite(organization.website);
      setDefaultSignatory(organization.defaultSignatory);
      setDefaultDesignation(organization.defaultDesignation);
    }
  }, [organization]);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onNotify('Organization name must be at least 2 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.updateOrganization({
        name: name.trim(),
        tagline: tagline.trim(),
        website: website.trim(),
        defaultSignatory: defaultSignatory.trim(),
        defaultDesignation: defaultDesignation.trim(),
      });
      onNotify('Organization profile updated.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save organization settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    try {
      await api.uploadOrgLogo(file);
      onNotify('Organization logo updated.');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const safeLogo = isSafeHttpOrRelativeUrl(organization?.logoPath) ? organization?.logoPath : null;
  const filteredLogs = activityLogs.filter((l) => {
    const q = logQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      l.actor.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Organization Settings */}
      <section className="glass-surface rounded-3xl p-6 xl:col-span-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Organization Profile</h2>
            <p className="text-xs text-slate-500">Defaults applied to new certificates and PDFs</p>
          </div>
        </div>

        {/* Logo upload */}
        <div className="mt-6 flex items-center gap-4 rounded-2xl bg-white/55 p-4 ring-1 ring-slate-200/70">
          {safeLogo ? (
            <img
              src={safeLogo}
              alt="Organization logo"
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-xl bg-white object-contain p-1 ring-1 ring-slate-200"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
              {(name || 'MI')
                .split(/\s+/)
                .map((p) => p[0])
                .filter(Boolean)
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-slate-800">Organization Logo</p>
            <p className="text-[11px] text-slate-500">PNG, JPEG, or WebP (max 5 MB)</p>
            <label className="btn-liquid-secondary mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <form onSubmit={handleSaveOrg} className="mt-5 space-y-4">
          <div>
            <label htmlFor="org-name" className="mb-1 block text-xs font-semibold text-slate-700">
              Organization Name
            </label>
            <input
              id="org-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="org-tagline" className="mb-1 block text-xs font-semibold text-slate-700">
              Tagline
            </label>
            <input
              id="org-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="org-website" className="mb-1 block text-xs font-semibold text-slate-700">
              Website URL
            </label>
            <input
              id="org-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://meridian.edu"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-sig" className="mb-1 block text-xs font-semibold text-slate-700">
                Default Signatory
              </label>
              <input
                id="org-sig"
                type="text"
                required
                value={defaultSignatory}
                onChange={(e) => setDefaultSignatory(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="org-desig" className="mb-1 block text-xs font-semibold text-slate-700">
                Default Designation
              </label>
              <input
                id="org-desig"
                type="text"
                required
                value={defaultDesignation}
                onChange={(e) => setDefaultDesignation(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-liquid-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Organization Profile'}
          </button>
        </form>
      </section>

      {/* Activity History Table */}
      <section className="glass-surface rounded-3xl p-6 xl:col-span-7">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">Activity History</h2>
            <p className="text-xs text-slate-500">Audit log of administrative actions stored in SQLite</p>
          </div>
          <input
            type="search"
            aria-label="Filter activity logs"
            value={logQuery}
            onChange={(e) => setLogQuery(e.target.value)}
            placeholder="Filter logs..."
            className="glass-input rounded-xl px-3.5 py-2 text-xs sm:w-52"
          />
        </div>

        <div className="max-h-[540px] overflow-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 font-semibold text-slate-500">
                <th className="pb-2.5 pr-3">Timestamp</th>
                <th className="pb-2.5 pr-3">Actor</th>
                <th className="pb-2.5 pr-3">Action</th>
                <th className="pb-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-white/45">
                  <td className="font-mono-data py-3 pr-3 whitespace-nowrap text-slate-500">
                    {log.createdAt.slice(0, 16).replace('T', ' ')}
                  </td>
                  <td className="py-3 pr-3 font-medium whitespace-nowrap text-slate-800">{log.actor}</td>
                  <td className="font-mono-data py-3 pr-3 whitespace-nowrap text-[11px] text-indigo-700">
                    {log.action}
                  </td>
                  <td className="py-3 text-slate-600">{log.details}</td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No activity entries matched your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
