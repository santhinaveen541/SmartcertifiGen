import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X, AlertCircle } from 'lucide-react';
import type {
  ActivityLog,
  AdminUser,
  AppView,
  AuthStatus,
  CertificateRecord,
  CertificateTemplate,
  DashboardStats,
  Organization,
  Student,
} from './types';
import { api, setAuthToken } from './api';
import { LandingPage } from './components/LandingPage';
import { LoginPage } from './components/LoginPage';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { StudentsView } from './components/StudentsView';
import { TemplatesView } from './components/TemplatesView';
import { GeneratorStudio } from './components/GeneratorStudio';
import { CertificatesView } from './components/CertificatesView';
import { AdminSettingsView } from './components/AdminSettingsView';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    setupRequired: false,
    passcodeEnabled: false,
    hasAdminAccount: true,
  });
  const [user, setUser] = useState<AdminUser | null>(null);
  const [publicTemplates, setPublicTemplates] = useState<CertificateTemplate[]>([]);
  const [organization, setOrganization] = useState<Organization | null>(null);

  // Authenticated workspace state
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Studio prefill
  const [studioStudent, setStudioStudent] = useState<Student | null>(null);
  const [studioTemplate, setStudioTemplate] = useState<CertificateTemplate | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(id);
  }, [toast]);

  // Initial public boot
  const loadPublic = useCallback(async () => {
    try {
      const [statusRes, tplRes, orgRes] = await Promise.all([
        api.getAuthStatus(),
        api.getPublicTemplates(),
        api.getPublicOrg(),
      ]);
      setAuthStatus(statusRes);
      setPublicTemplates(tplRes.templates);
      setOrganization(orgRes.organization);
    } catch {
      // keep defaults smoothly
    }
  }, []);

  useEffect(() => {
    void loadPublic();
  }, [loadPublic]);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    try {
      const [dashRes, stRes, tplRes, certRes, orgRes, logRes] = await Promise.all([
        api.getDashboard(),
        api.getStudents(),
        api.getTemplates(),
        api.getCertificates(),
        api.getOrganization(),
        api.getActivityLogs(),
      ]);
      setStats(dashRes);
      setStudents(stRes.students);
      setTemplates(tplRes.templates);
      setPublicTemplates(tplRes.templates);
      setCertificates(certRes.certificates);
      setOrganization(orgRes.organization);
      setActivityLogs(logRes.logs);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to refresh workspace data.', 'error');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [notify]);

  const handleGetStarted = async () => {
    if (user) {
      setView('dashboard');
      return;
    }
    try {
      const latest = await api.getAuthStatus();
      setAuthStatus(latest);
    } catch {
      // use cached authStatus
    }
    setView('login');
  };

  const handleAuthenticated = async (authedUser: AdminUser) => {
    setUser(authedUser);
    setView('dashboard');
    await loadWorkspace();
    notify(`Welcome, ${authedUser.fullName}.`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // proceed clearing client session regardless
    }
    setAuthToken(null);
    setUser(null);
    setStats(null);
    setView('landing');
    void loadPublic();
  };

  const handleDownloadPdf = async (cert: CertificateRecord) => {
    try {
      await api.downloadCertificatePdf(cert);
      notify(`Downloaded ${cert.certificateCode}.pdf`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PDF download failed.', 'error');
    }
  };

  const handleGenerateForStudent = (student: Student) => {
    setStudioStudent(student);
    setView('generator');
  };

  const handleSelectTemplate = (template: CertificateTemplate) => {
    setStudioTemplate(template);
    setView('generator');
  };

  return (
    <div className="relative min-h-screen">
      {/* Ambient Liquid Glass Refractive Background Field */}
      <div className="liquid-ambient" aria-hidden="true">
        <div className="liquid-orb liquid-orb-1" />
        <div className="liquid-orb liquid-orb-2" />
        <div className="liquid-orb liquid-orb-3" />
      </div>

      {view === 'landing' && (
        <LandingPage
          templates={publicTemplates}
          organization={organization}
          onGetStarted={() => void handleGetStarted()}
        />
      )}

      {view === 'login' && (
        <LoginPage
          authStatus={authStatus}
          onAuthenticated={(u) => void handleAuthenticated(u)}
          onBack={() => setView('landing')}
        />
      )}

      {user && view !== 'landing' && view !== 'login' && (
        <AppShell
          activeView={view}
          user={user}
          orgName={organization?.name || 'Meridian Institute of Technology'}
          onNavigate={setView}
          onLogout={() => void handleLogout()}
        >
          {view === 'dashboard' && (
            <DashboardView
              stats={stats}
              loading={loadingWorkspace}
              onQuickGenerate={() => {
                setStudioStudent(null);
                setView('generator');
              }}
              onViewAllCertificates={() => setView('certificates')}
              onDownloadPdf={(c) => void handleDownloadPdf(c)}
            />
          )}

          {view === 'students' && (
            <StudentsView
              students={students}
              organization={organization}
              onRefresh={loadWorkspace}
              onGenerateForStudent={handleGenerateForStudent}
              onNotify={notify}
            />
          )}

          {view === 'templates' && (
            <TemplatesView
              templates={templates}
              organization={organization}
              onRefresh={loadWorkspace}
              onSelectTemplate={handleSelectTemplate}
              onNotify={notify}
            />
          )}

          {view === 'generator' && (
            <GeneratorStudio
              students={students}
              templates={templates}
              organization={organization}
              initialStudent={studioStudent}
              initialTemplate={studioTemplate}
              onCertificateCreated={async () => {
                await loadWorkspace();
              }}
              onDownloadPdf={(c) => void handleDownloadPdf(c)}
              onNotify={notify}
            />
          )}

          {view === 'certificates' && (
            <CertificatesView
              certificates={certificates}
              templates={templates}
              organization={organization}
              onRefresh={loadWorkspace}
              onDownloadPdf={(c) => void handleDownloadPdf(c)}
              onNotify={notify}
            />
          )}

          {view === 'settings' && (
            <AdminSettingsView
              organization={organization}
              activityLogs={activityLogs}
              onRefresh={loadWorkspace}
              onNotify={notify}
            />
          )}
        </AppShell>
      )}

      {/* Global Toast Notification */}
      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-xl fade-slide-in ${
            toast.tone === 'error'
              ? 'border border-rose-200 bg-rose-50/95 text-rose-800'
              : 'border border-emerald-200 bg-white/90 text-slate-900'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
