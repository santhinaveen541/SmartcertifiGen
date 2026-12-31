import { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FileDown,
  Layers,
  LayoutTemplate,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { CertificateTemplate, Organization, VerifiedCertificateSummary } from '../types';
import { api } from '../api';
import { formatReadableDate } from '../utils/certificateLogic';
import { CertificateCanvas } from './CertificateCanvas';

interface LandingPageProps {
  templates: CertificateTemplate[];
  organization: Organization | null;
  onGetStarted: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_certificate_showcase_1798701981178.jpg';

export function LandingPage({ templates, organization, onGetStarted }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [verifyInput, setVerifyInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedCert, setVerifiedCert] = useState<VerifiedCertificateSummary | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<CertificateTemplate | null>(null);

  const orgName = organization?.name || 'Meridian Institute of Technology';
  const defaultSignatory = organization?.defaultSignatory || 'Dr. Elena Vance';
  const defaultDesignation = organization?.defaultDesignation || 'Director of Academic Programs';

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = verifyInput.trim().toUpperCase();
    if (!trimmed) {
      setVerifyError('Enter a Certificate ID such as CERT-2026-9041.');
      return;
    }
    setVerifying(true);
    setVerifyError(null);
    setVerifiedCert(null);
    try {
      const res = await api.verifyCertificate(trimmed);
      setVerifiedCert(res.certificate);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Unable to verify Certificate ID.');
    } finally {
      setVerifying(false);
    }
  };

  const quickTryVerify = async (code: string) => {
    setVerifyInput(code);
    setVerifying(true);
    setVerifyError(null);
    setVerifiedCert(null);
    try {
      const res = await api.verifyCertificate(code);
      setVerifiedCert(res.certificate);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Unable to verify Certificate ID.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="relative z-10 min-h-screen">
      {/* Floating Glass Top Bar — Strict 3-Zone Contract */}
      <div className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
        <header className="glass-nav mx-auto flex max-w-6xl items-center justify-between gap-8 rounded-2xl px-5 py-3 sm:px-6">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SmartcertifiGen
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#templates"
              className="transition-colors hover:text-indigo-600 whitespace-nowrap shrink-0"
            >
              Templates
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-indigo-600 whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="transition-colors hover:text-indigo-600 whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#verify"
              className="transition-colors hover:text-indigo-600 whitespace-nowrap shrink-0"
            >
              Verify
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="btn-liquid-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>
      </div>

      <main id="top" className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        {/* Hero Split */}
        <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="glass-surface flex flex-col justify-center rounded-3xl p-7 sm:p-10 lg:col-span-6">
            <p className="text-xs font-semibold tracking-[0.14em] text-indigo-600 uppercase">
              Online Certificate Generator
            </p>
            <h1 className="mt-4 text-[clamp(2.25rem,4vw,3.4rem)] font-bold leading-[1.08] tracking-tight text-slate-900">
              Create Professional Certificates in Seconds.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
              Design, preview, and issue print-ready A4 PDF certificates from one calm workspace. Manage student records, upload custom artwork, track monthly issuance, and let recipients verify every unique Certificate ID instantly.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onGetStarted}
                className="btn-liquid-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Admin Studio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <a
                href="#templates"
                className="btn-liquid-secondary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Browse Designs
              </a>
            </div>
          </div>

          <div className="glass-surface relative overflow-hidden rounded-3xl p-3 lg:col-span-6">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Embossed certificate resting on a frosted glass desk slab in soft daylight"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-full min-h-[280px] w-full rounded-2xl object-cover lg:h-full"
              />
            ) : (
              <div className="flex h-full min-h-[280px] w-full items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-6">
                <CertificateCanvas
                  heading="Certificate of Achievement"
                  recipientName="Ananya Sharma"
                  studentCode="MIT-2026-101"
                  courseName="Full-Stack Web Engineering"
                  organizationName={orgName}
                  description="In recognition of outstanding capstone design and engineering craftsmanship."
                  completionDate="2026-12-12"
                  issueDate="2026-12-18"
                  certificateCode="CERT-2026-9041"
                  signatoryName={defaultSignatory}
                  designation={defaultDesignation}
                  primaryColor="#4F46E5"
                  accentColor="#B48A3E"
                  bgStyle="achievement"
                  orientation="landscape"
                  compact
                />
              </div>
            )}
          </div>
        </section>

        {/* Proof Strip (4-column KPI strip below hero split) */}
        <section className="glass-surface mt-8 grid grid-cols-2 divide-x divide-y divide-slate-200/70 rounded-2xl sm:grid-cols-4 sm:divide-y-0">
          {[
            { label: 'Ready Templates', value: String(Math.max(6, templates.length)), detail: 'Landscape & Portrait' },
            { label: 'Output Format', value: 'A4 PDF', detail: 'Vector print precision' },
            { label: 'Verification', value: 'Unique ID', detail: 'Public lookup endpoint' },
            { label: 'Database', value: 'SQLite', detail: 'Relational persistence' },
          ].map((item) => (
            <div key={item.label} className="px-5 py-5 text-center sm:px-6">
              <p className="font-mono-data text-2xl font-bold tracking-tight text-slate-900">
                {item.value}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-700">{item.label}</p>
              <p className="mt-0.5 text-xs text-slate-500">{item.detail}</p>
            </div>
          ))}
        </section>

        {/* Certificate Design Previews */}
        <section id="templates" className="mt-20 scroll-mt-24">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-indigo-600 uppercase">
                Template Library
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Six crafted certificate designs, ready to personalize
              </h2>
            </div>
            <button
              type="button"
              onClick={onGetStarted}
              className="btn-liquid-secondary self-start rounded-xl px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
            >
              Upload Custom Artwork
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {templates.slice(0, 6).map((tpl) => (
              <div
                key={tpl.id}
                className="glass-surface glass-card-interactive flex flex-col rounded-2xl p-4"
              >
                <div className="flex h-52 items-center justify-center rounded-xl bg-slate-100/70 p-3">
                  <div className={tpl.orientation === 'portrait' ? 'w-[130px]' : 'w-full max-w-[270px]'}>
                    <CertificateCanvas
                      heading={tpl.heading}
                      recipientName="Ananya Sharma"
                      studentCode="MIT-2026-101"
                      courseName="Full-Stack Engineering"
                      organizationName={orgName}
                      description={tpl.descriptionDefault}
                      completionDate="2026-12-12"
                      issueDate="2026-12-18"
                      certificateCode="CERT-2026-9041"
                      signatoryName={defaultSignatory}
                      designation={defaultDesignation}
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
                    <h3 className="text-base font-semibold text-slate-900">{tpl.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {tpl.category} · {tpl.orientation === 'portrait' ? 'A4 Portrait' : 'A4 Landscape'}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(tpl)}
                      className="btn-liquid-secondary flex-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Preview Design
                    </button>
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="btn-liquid-primary flex-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Use Template
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mt-20 scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-indigo-600 uppercase">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              From recipient roster to signed PDF in three steps
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01.',
                icon: SlidersHorizontal,
                title: 'Enter Student Details',
                body: 'Store student profiles once in the database or enter names, course titles, event names, and signatory details directly in the studio.',
              },
              {
                num: '02.',
                icon: LayoutTemplate,
                title: 'Select & Preview Live',
                body: 'Switch between Achievement, Course, Participation, Appreciation, Internship, and Workshop templates in A4 landscape or portrait with instant live rendering.',
              },
              {
                num: '03.',
                icon: FileDown,
                title: 'Generate & Verify PDF',
                body: 'Issue a unique Certificate ID, write a print-grade vector PDF on the server, download immediately, and verify authenticity anytime.',
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <article key={step.num} className="glass-surface rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-data text-sm font-semibold text-indigo-600">
                      {step.num}
                    </span>
                    <Icon className="h-5 w-5 text-indigo-500" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Features & Benefits Asymmetric Bento */}
        <section id="features" className="mt-20 scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-indigo-600 uppercase">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Built for academic teams, bootcamps, and event organizers
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="glass-surface rounded-2xl p-7 md:col-span-7">
              <Award className="h-6 w-6 text-indigo-600" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-semibold text-slate-900">
                Print-Accurate Vector PDF Engine
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Every certificate is rendered server-side as a true A4 vector PDF with embossed seals, ornamental corner frames, authorized signatures, and dynamic typography that automatically scales long recipient names so nothing overflows or overlaps.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200/70 pt-5 text-sm text-slate-700">
                <p>A4 Landscape & Portrait</p>
                <p>Custom PNG/JPEG/WebP artwork</p>
                <p>Organization logo embedding</p>
                <p>Instant re-download archive</p>
              </div>
            </div>

            <div className="glass-surface rounded-2xl p-7 md:col-span-5">
              <ShieldCheck className="h-6 w-6 text-violet-600" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-semibold text-slate-900">
                Protected Admin Console
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Salted scrypt password hashing, expiring server-side sessions, parameterized SQLite queries, validated uploads, and confined PDF file streaming keep every record secure.
              </p>
            </div>

            <div className="glass-surface rounded-2xl p-7 md:col-span-5">
              <Layers className="h-6 w-6 text-sky-600" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-semibold text-slate-900">
                Live Analytics & Audit History
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Track real database metrics with Chart.js monthly issuance graphs, template breakdown charts, and a chronological activity log of every student, template, and certificate change.
              </p>
            </div>

            <div className="glass-surface rounded-2xl p-7 md:col-span-7">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-semibold text-slate-900">
                Zero-Friction Certificate Management
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Search issued credentials by recipient name or unique ID, filter by course or issue date window, preview any issued credential in one click, re-download archived PDFs, or revoke records cleanly when authorized.
              </p>
            </div>
          </div>
        </section>

        {/* Public Credential Verification */}
        <section id="verify" className="mt-20 scroll-mt-24">
          <div className="glass-strong rounded-3xl p-7 sm:p-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-indigo-600 uppercase">
                Public Verification
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Verify a Certificate ID
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Enter a unique Certificate ID to confirm its recipient, issuing organization, program title, and official issue date directly from the database.
              </p>
            </div>

            <form onSubmit={handleVerify} className="mt-6 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Certificate ID to verify"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder="Enter Certificate ID (e.g., CERT-2026-9041)"
                  className="glass-input font-mono-data w-full rounded-xl py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="btn-liquid-primary rounded-xl px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {verifying ? 'Checking...' : 'Verify Credential'}
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>Sample IDs:</span>
              {['CERT-2026-9041', 'CERT-2026-9038', 'CERT-2026-9025'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => quickTryVerify(code)}
                  className="font-mono-data font-medium text-indigo-600 underline-offset-2 hover:underline cursor-pointer"
                >
                  {code}
                </button>
              ))}
            </div>

            {verifyError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50/85 px-4 py-3 text-sm text-rose-700"
              >
                {verifyError}
              </div>
            )}

            {verifiedCert && (
              <div className="mt-6 rounded-2xl border border-emerald-200/90 bg-emerald-50/75 p-5">
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <p className="text-sm font-semibold">
                    Verified Authentic Credential · {verifiedCert.certificateCode}
                  </p>
                </div>
                <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-xs text-emerald-700/80">Recipient</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{verifiedCert.studentName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-emerald-700/80">Program / Course</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{verifiedCert.courseName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-emerald-700/80">Issuing Organization</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{verifiedCert.organizationName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-emerald-700/80">Issue Date</dt>
                    <dd className="font-mono-data mt-0.5 font-semibold text-slate-900">
                      {formatReadableDate(verifiedCert.issueDate)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/70 bg-white/45 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
          <p className="font-semibold text-slate-800">CertiGlass</p>
          <div className="flex items-center gap-6">
            <a href="#templates" className="hover:text-slate-900">Templates</a>
            <a href="#how-it-works" className="hover:text-slate-900">How It Works</a>
            <a href="#verify" className="hover:text-slate-900">Verify</a>
            <button type="button" onClick={onGetStarted} className="hover:text-indigo-600 cursor-pointer">
              Admin Login
            </button>
          </div>
          <p>© {new Date().getFullYear()} {orgName}</p>
        </div>
      </footer>

      {/* Template Preview Modal */}
      {previewTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewTemplate.name}`}
          onClick={() => setPreviewTemplate(null)}
        >
          <div
            className="glass-strong relative w-full max-w-4xl rounded-3xl p-6 fade-slide-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{previewTemplate.name}</h3>
                <p className="text-xs text-slate-500">
                  {previewTemplate.category} · {previewTemplate.orientation === 'portrait' ? 'A4 Portrait' : 'A4 Landscape'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close template preview"
                onClick={() => setPreviewTemplate(null)}
                className="btn-liquid-secondary rounded-xl p-2 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mx-auto max-h-[68vh] overflow-y-auto rounded-2xl bg-slate-100/70 p-4 sm:p-6">
              <div className={previewTemplate.orientation === 'portrait' ? 'mx-auto max-w-sm' : 'mx-auto max-w-2xl'}>
                <CertificateCanvas
                  heading={previewTemplate.heading}
                  recipientName="Ananya Sharma"
                  studentCode="MIT-2026-101"
                  courseName="Full-Stack Web Engineering"
                  eventName="Annual Capstone Showcase"
                  organizationName={orgName}
                  description={previewTemplate.descriptionDefault}
                  completionDate="2026-12-12"
                  issueDate="2026-12-18"
                  certificateCode="CERT-2026-9041"
                  signatoryName={defaultSignatory}
                  designation={defaultDesignation}
                  primaryColor={previewTemplate.primaryColor}
                  accentColor={previewTemplate.accentColor}
                  bgStyle={previewTemplate.bgStyle}
                  orientation={previewTemplate.orientation}
                  customBgPath={previewTemplate.customBgPath}
                  logoPath={organization?.logoPath}
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="btn-liquid-secondary rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewTemplate(null);
                  onGetStarted();
                }}
                className="btn-liquid-primary rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
              >
                Use This Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
