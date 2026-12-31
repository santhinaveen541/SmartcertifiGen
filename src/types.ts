export type CertificateOrientation = 'landscape' | 'portrait';

export type TemplateBgStyle =
  | 'achievement'
  | 'course_completion'
  | 'participation'
  | 'appreciation'
  | 'internship'
  | 'workshop'
  | 'custom';

export type AppView =
  | 'landing'
  | 'login'
  | 'dashboard'
  | 'students'
  | 'templates'
  | 'generator'
  | 'certificates'
  | 'settings';

export interface AuthStatus {
  setupRequired: boolean;
  passcodeEnabled: boolean;
  hasAdminAccount: boolean;
}

export interface AdminUser {
  id: number;
  username?: string;
  email: string;
  fullName: string;
  role: string;
  avatarUrl: string | null;
}

export interface Organization {
  id: number;
  name: string;
  tagline: string;
  website: string;
  defaultSignatory: string;
  defaultDesignation: string;
  logoPath: string | null;
  updatedAt: string;
}

export interface Student {
  id: number;
  studentCode: string;
  fullName: string;
  email: string;
  courseName: string;
  eventName: string;
  organizationName: string;
  completionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateTemplate {
  id: number;
  slug: string;
  name: string;
  category: string;
  heading: string;
  descriptionDefault: string;
  orientation: CertificateOrientation;
  primaryColor: string;
  accentColor: string;
  bgStyle: TemplateBgStyle;
  customBgPath: string | null;
  isBuiltin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateRecord {
  id: number;
  certificateCode: string;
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
  templateName: string;
  templateSlug: string;
  primaryColor: string;
  accentColor: string;
  bgStyle: TemplateBgStyle;
  customBgPath: string | null;
  orientation: CertificateOrientation;
  pdfFilename: string;
  issuedBy: string;
  createdAt: string;
}

export interface VerifiedCertificateSummary {
  certificateCode: string;
  studentName: string;
  courseName: string;
  eventName: string;
  organizationName: string;
  completionDate: string;
  issueDate: string;
  signatoryName: string;
  designation: string;
  templateName: string;
  orientation: CertificateOrientation;
  primaryColor: string;
  accentColor: string;
  bgStyle: TemplateBgStyle;
}

export interface ActivityLog {
  id: number;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface DashboardStats {
  totalCertificates: number;
  totalStudents: number;
  totalTemplates: number;
  certificatesThisMonth: number;
  monthlySeries: { label: string; key: string; count: number }[];
  templateBreakdown: { name: string; color: string; count: number }[];
  recentCertificates: CertificateRecord[];
  recentActivity: ActivityLog[];
}
