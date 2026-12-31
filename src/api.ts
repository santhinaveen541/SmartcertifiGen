import type {
  ActivityLog,
  AdminUser,
  AuthStatus,
  CertificateRecord,
  CertificateTemplate,
  DashboardStats,
  Organization,
  Student,
  VerifiedCertificateSummary,
} from './types';
import type { CertificateFormValues, StudentFormValues } from './utils/certificateLogic';
import { safeDisplayFilename } from './utils/certificateLogic';

// Token kept strictly in JS memory — never persisted to localStorage or sessionStorage
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export const api = {
  // Public
  getAuthStatus: () => request<AuthStatus>('/api/auth/status'),
  setupAdmin: (payload: { fullName: string; username: string; email: string; password: string }) =>
    request<{ token: string; user: AdminUser }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { identifier: string; password: string }) =>
    request<{ token: string; user: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getPublicOrg: () => request<{ organization: Organization }>('/api/organization/public'),
  getPublicTemplates: () => request<{ templates: CertificateTemplate[] }>('/api/templates/public'),
  verifyCertificate: (code: string) =>
    request<{ verified: boolean; certificate: VerifiedCertificateSummary }>(
      `/api/certificates/verify/${encodeURIComponent(code.trim().toUpperCase())}`,
    ),

  // Dashboard
  getDashboard: () => request<DashboardStats>('/api/dashboard'),

  // Students
  getStudents: (q = '') =>
    request<{ students: Student[] }>(`/api/students${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createStudent: (payload: StudentFormValues) =>
    request<{ student: Student }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStudent: (id: number, payload: StudentFormValues) =>
    request<{ student: Student }>(`/api/students/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteStudent: (id: number) =>
    request<{ ok: boolean }>(`/api/students/${id}`, { method: 'DELETE' }),

  // Templates
  getTemplates: () => request<{ templates: CertificateTemplate[] }>('/api/templates'),
  createTemplate: (formData: FormData) =>
    request<{ template: CertificateTemplate }>('/api/templates', {
      method: 'POST',
      body: formData,
    }),
  uploadTemplateBackground: (id: number, file: File) => {
    const fd = new FormData();
    fd.append('background', file);
    return request<{ template: CertificateTemplate }>(`/api/templates/${id}/background`, {
      method: 'PUT',
      body: fd,
    });
  },
  deleteTemplate: (id: number) =>
    request<{ ok: boolean }>(`/api/templates/${id}`, { method: 'DELETE' }),

  // Certificates
  getCertificates: () => request<{ certificates: CertificateRecord[] }>('/api/certificates'),
  createCertificate: (payload: CertificateFormValues) =>
    request<{ certificate: CertificateRecord }>('/api/certificates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCertificate: (id: number) =>
    request<{ ok: boolean }>(`/api/certificates/${id}`, { method: 'DELETE' }),
  downloadCertificatePdf: async (cert: { id: number; studentName: string; certificateCode: string }) => {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const response = await fetch(`/api/certificates/${cert.id}/pdf`, { headers });
    if (!response.ok) {
      let msg = 'Unable to download PDF certificate.';
      try {
        const body = (await response.json()) as { error?: string };
        if (body.error) msg = body.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeDisplayFilename(cert.studentName, cert.certificateCode);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  // Admin & Org
  getOrganization: () => request<{ organization: Organization }>('/api/admin/organization'),
  updateOrganization: (payload: {
    name: string;
    tagline: string;
    website: string;
    defaultSignatory: string;
    defaultDesignation: string;
  }) =>
    request<{ organization: Organization }>('/api/admin/organization', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  uploadOrgLogo: (file: File) => {
    const fd = new FormData();
    fd.append('logo', file);
    return request<{ organization: Organization }>('/api/admin/organization/logo', {
      method: 'POST',
      body: fd,
    });
  },
  getActivityLogs: () => request<{ logs: ActivityLog[] }>('/api/admin/activity'),
};
