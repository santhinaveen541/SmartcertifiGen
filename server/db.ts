import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminUser,
  ActivityLog,
  CertificateOrientation,
  CertificateRecord,
  CertificateTemplate,
  DashboardStats,
  Organization,
  Student,
  TemplateBgStyle,
} from './types.ts';
import { computeMonthlySeries, computeTemplateBreakdown } from '../src/utils/certificateLogic.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const PDF_DIR = path.resolve(process.cwd(), 'generated_certificates');
export const UPLOAD_TEMPLATES_DIR = path.resolve(process.cwd(), 'uploads', 'templates');
export const UPLOAD_LOGOS_DIR = path.resolve(process.cwd(), 'uploads', 'logos');

for (const dir of [DATA_DIR, PDF_DIR, UPLOAD_TEMPLATES_DIR, UPLOAD_LOGOS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'certiglass.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function safeEqualString(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Administrator',
      password_hash TEXT NOT NULL,
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      admin_id INTEGER,
      admin_name TEXT NOT NULL,
      admin_email TEXT NOT NULL,
      admin_role TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      default_signatory TEXT NOT NULL,
      default_designation TEXT NOT NULL,
      logo_path TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      course_name TEXT NOT NULL,
      event_name TEXT NOT NULL DEFAULT '',
      organization_name TEXT NOT NULL,
      completion_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS certificate_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      heading TEXT NOT NULL,
      description_default TEXT NOT NULL,
      orientation TEXT NOT NULL CHECK (orientation IN ('landscape', 'portrait')),
      primary_color TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      bg_style TEXT NOT NULL,
      custom_bg_path TEXT,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      certificate_code TEXT NOT NULL UNIQUE,
      student_id INTEGER,
      student_name TEXT NOT NULL,
      student_code TEXT NOT NULL,
      email TEXT NOT NULL,
      course_name TEXT NOT NULL,
      event_name TEXT NOT NULL DEFAULT '',
      organization_name TEXT NOT NULL,
      completion_date TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      description TEXT NOT NULL,
      signatory_name TEXT NOT NULL,
      designation TEXT NOT NULL,
      template_id INTEGER NOT NULL,
      orientation TEXT NOT NULL CHECK (orientation IN ('landscape', 'portrait')),
      pdf_filename TEXT NOT NULL,
      issued_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL,
      FOREIGN KEY (template_id) REFERENCES certificate_templates(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_certificates_issue_date ON certificates(issue_date);
    CREATE INDEX IF NOT EXISTS idx_certificates_course ON certificates(course_name);
    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
  `);
}

function seedDatabase(): void {
  const orgCount = (db.prepare('SELECT COUNT(*) AS cnt FROM organizations').get() as { cnt: number }).cnt;
  if (orgCount === 0) {
    db.prepare(`
      INSERT INTO organizations (name, tagline, website, default_signatory, default_designation, logo_path)
      VALUES (?, ?, ?, ?, ?, NULL)
    `).run(
      'Meridian Institute of Technology',
      'Advancing Applied Design, Engineering & Leadership',
      'https://meridian.edu',
      'Dr. Elena Vance',
      'Director of Academic Programs',
    );
  }

  const tplCount = (db.prepare('SELECT COUNT(*) AS cnt FROM certificate_templates').get() as { cnt: number }).cnt;
  if (tplCount === 0) {
    const insertTpl = db.prepare(`
      INSERT INTO certificate_templates (
        slug, name, category, heading, description_default, orientation, primary_color, accent_color, bg_style, custom_bg_path, is_builtin
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1)
    `);
    const builtins: Array<[string, string, string, string, string, CertificateOrientation, string, string, TemplateBgStyle]> = [
      [
        'achievement',
        'Achievement Certificate',
        'Achievement',
        'Certificate of Achievement',
        'In recognition of exceptional academic distinction, exemplary problem solving, and sustained excellence across all capstone evaluations.',
        'landscape',
        '#4F46E5',
        '#B48A3E',
        'achievement',
      ],
      [
        'course_completion',
        'Course Completion Certificate',
        'Course',
        'Certificate of Completion',
        'For successfully fulfilling every curriculum module, studio critique, and final practical assessment required for program graduation.',
        'landscape',
        '#6366F1',
        '#8B5CF6',
        'course_completion',
      ],
      [
        'participation',
        'Participation Certificate',
        'Event',
        'Certificate of Participation',
        'In grateful acknowledgment of active engagement, collaborative teamwork, and thoughtful contribution throughout the official symposium.',
        'landscape',
        '#0EA5E9',
        '#6366F1',
        'participation',
      ],
      [
        'appreciation',
        'Appreciation Certificate',
        'Honor',
        'Certificate of Appreciation',
        'With sincere gratitude for dedicated mentorship, generosity of expertise, and meaningful leadership in strengthening our academic community.',
        'portrait',
        '#7C3AED',
        '#EC4899',
        'appreciation',
      ],
      [
        'internship',
        'Internship Certificate',
        'Career',
        'Internship Completion',
        'This certifies satisfactory completion of the structured engineering fellowship, demonstrating professionalism, reliability, and measurable project impact.',
        'landscape',
        '#1E293B',
        '#6366F1',
        'internship',
      ],
      [
        'workshop',
        'Workshop Certificate',
        'Workshop',
        'Certificate of Attendance',
        'For completing the intensive hands-on technical workshop, mastering core methodologies, and presenting a validated practical prototype.',
        'landscape',
        '#6D28D9',
        '#38BDF8',
        'workshop',
      ],
    ];
    for (const row of builtins) {
      insertTpl.run(...row);
    }
  }

  const studentCount = (db.prepare('SELECT COUNT(*) AS cnt FROM students').get() as { cnt: number }).cnt;
  if (studentCount === 0) {
    const insertStudent = db.prepare(`
      INSERT INTO students (student_code, full_name, email, course_name, event_name, organization_name, completion_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleStudents: Array<[string, string, string, string, string, string, string]> = [
      ['MIT-2026-101', 'Ananya Sharma', 'ananya.sharma@meridian.edu', 'Full-Stack Web Engineering', 'Annual Capstone Showcase', 'Meridian Institute of Technology', '2026-12-12'],
      ['MIT-2026-102', 'Marcus Chen', 'marcus.chen@meridian.edu', 'UI/UX Design Systems', 'Winter Design Forum', 'Meridian Institute of Technology', '2026-12-04'],
      ['MIT-2026-103', 'Priya Nair', 'priya.nair@meridian.edu', 'Applied Machine Learning', 'Research Symposium 2026', 'Meridian Institute of Technology', '2026-11-21'],
      ['MIT-2026-104', 'Liam O’Connor', 'liam.oconnor@meridian.edu', 'Cloud Architecture', 'Distributed Systems Lab', 'Meridian Institute of Technology', '2026-11-08'],
      ['MIT-2026-105', 'Sofia Alvarez', 'sofia.alvarez@meridian.edu', 'Product Management', 'Executive Leadership Track', 'Meridian Institute of Technology', '2026-10-19'],
      ['MIT-2026-106', 'Noah Takahashi', 'noah.takahashi@meridian.edu', 'Data Engineering', 'Autumn Analytics Cohort', 'Meridian Institute of Technology', '2026-10-03'],
      ['MIT-2026-107', 'Hannah Kim', 'hannah.kim@meridian.edu', 'Cybersecurity Foundations', 'Blue Team Workshop', 'Meridian Institute of Technology', '2026-09-22'],
      ['MIT-2026-108', 'Daniel Okafor', 'daniel.okafor@meridian.edu', 'Full-Stack Web Engineering', 'Summer Engineering Fellowship', 'Meridian Institute of Technology', '2026-08-29'],
      ['MIT-2026-109', 'Claire Dubois', 'claire.dubois@meridian.edu', 'UI/UX Design Systems', 'Accessibility Clinic', 'Meridian Institute of Technology', '2026-08-11'],
      ['MIT-2026-110', 'Rohan Kulkarni', 'rohan.kulkarni@meridian.edu', 'Applied Machine Learning', 'National AI Hackathon', 'Meridian Institute of Technology', '2026-07-17'],
    ];
    for (const s of sampleStudents) {
      insertStudent.run(...s);
    }
  }

  const certCount = (db.prepare('SELECT COUNT(*) AS cnt FROM certificates').get() as { cnt: number }).cnt;
  if (certCount === 0) {
    const templates = db.prepare('SELECT id, slug, description_default, orientation FROM certificate_templates').all() as Array<{
      id: number;
      slug: string;
      description_default: string;
      orientation: CertificateOrientation;
    }>;
    const tplBySlug = new Map(templates.map((t) => [t.slug, t]));
    const students = db.prepare('SELECT * FROM students ORDER BY id ASC').all() as Array<Record<string, unknown>>;

    const insertCert = db.prepare(`
      INSERT INTO certificates (
        certificate_code, student_id, student_name, student_code, email, course_name, event_name,
        organization_name, completion_date, issue_date, description, signatory_name, designation,
        template_id, orientation, pdf_filename, issued_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedPlan: Array<{ idx: number; code: string; slug: string; issueDate: string; orientation?: CertificateOrientation }> = [
      { idx: 0, code: 'CERT-2026-9041', slug: 'achievement', issueDate: '2026-12-18' },
      { idx: 1, code: 'CERT-2026-9038', slug: 'course_completion', issueDate: '2026-12-10' },
      { idx: 2, code: 'CERT-2026-9034', slug: 'achievement', issueDate: '2026-12-03' },
      { idx: 3, code: 'CERT-2026-9029', slug: 'workshop', issueDate: '2026-11-26' },
      { idx: 4, code: 'CERT-2026-9025', slug: 'appreciation', issueDate: '2026-11-15', orientation: 'portrait' },
      { idx: 5, code: 'CERT-2026-9019', slug: 'course_completion', issueDate: '2026-11-04' },
      { idx: 6, code: 'CERT-2026-9014', slug: 'workshop', issueDate: '2026-10-24' },
      { idx: 7, code: 'CERT-2026-9011', slug: 'internship', issueDate: '2026-10-12' },
      { idx: 8, code: 'CERT-2026-9007', slug: 'participation', issueDate: '2026-09-28' },
      { idx: 9, code: 'CERT-2026-9004', slug: 'achievement', issueDate: '2026-09-14' },
      { idx: 0, code: 'CERT-2026-8998', slug: 'workshop', issueDate: '2026-08-27' },
      { idx: 1, code: 'CERT-2026-8992', slug: 'participation', issueDate: '2026-08-14' },
      { idx: 3, code: 'CERT-2026-8985', slug: 'internship', issueDate: '2026-07-29' },
      { idx: 4, code: 'CERT-2026-8979', slug: 'appreciation', issueDate: '2026-07-12', orientation: 'portrait' },
    ];

    for (const item of seedPlan) {
      const s = students[item.idx];
      const tpl = tplBySlug.get(item.slug);
      if (!s || !tpl) continue;
      insertCert.run(
        item.code,
        Number(s.id),
        String(s.full_name),
        String(s.student_code),
        String(s.email),
        String(s.course_name),
        String(s.event_name),
        String(s.organization_name),
        String(s.completion_date) <= item.issueDate ? String(s.completion_date) : item.issueDate,
        item.issueDate,
        tpl.description_default,
        'Dr. Elena Vance',
        'Director of Academic Programs',
        tpl.id,
        item.orientation ?? tpl.orientation,
        `${item.code}.pdf`,
        'Dr. Elena Vance',
      );
    }

    db.prepare(`
      INSERT INTO activity_logs (actor, action, entity_type, entity_id, details)
      VALUES (?, ?, ?, ?, ?)
    `).run('System', 'SEED_INITIALIZED', 'workspace', 'meridian', 'Initialized Meridian Institute workspace with 6 templates, 10 students, and 14 verified credentials.');
  }
}

initSchema();
seedDatabase();

// Mappers
export function mapAdminRow(row: Record<string, unknown>): AdminUser {
  return {
    id: Number(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name),
    role: String(row.role),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapOrgRow(row: Record<string, unknown>): Organization {
  return {
    id: Number(row.id),
    name: String(row.name),
    tagline: String(row.tagline),
    website: String(row.website),
    defaultSignatory: String(row.default_signatory),
    defaultDesignation: String(row.default_designation),
    logoPath: row.logo_path ? String(row.logo_path) : null,
    updatedAt: String(row.updated_at),
  };
}

export function mapStudentRow(row: Record<string, unknown>): Student {
  return {
    id: Number(row.id),
    studentCode: String(row.student_code),
    fullName: String(row.full_name),
    email: String(row.email),
    courseName: String(row.course_name),
    eventName: String(row.event_name),
    organizationName: String(row.organization_name),
    completionDate: String(row.completion_date),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapTemplateRow(row: Record<string, unknown>): CertificateTemplate {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    heading: String(row.heading),
    descriptionDefault: String(row.description_default),
    orientation: row.orientation === 'portrait' ? 'portrait' : 'landscape',
    primaryColor: String(row.primary_color),
    accentColor: String(row.accent_color),
    bgStyle: String(row.bg_style) as TemplateBgStyle,
    customBgPath: row.custom_bg_path ? String(row.custom_bg_path) : null,
    isBuiltin: Boolean(row.is_builtin),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapCertificateRow(row: Record<string, unknown>): CertificateRecord {
  return {
    id: Number(row.id),
    certificateCode: String(row.certificate_code),
    studentId: row.student_id === null || row.student_id === undefined ? null : Number(row.student_id),
    studentName: String(row.student_name),
    studentCode: String(row.student_code),
    email: String(row.email),
    courseName: String(row.course_name),
    eventName: String(row.event_name),
    organizationName: String(row.organization_name),
    completionDate: String(row.completion_date),
    issueDate: String(row.issue_date),
    description: String(row.description),
    signatoryName: String(row.signatory_name),
    designation: String(row.designation),
    templateId: Number(row.template_id),
    templateName: String(row.template_name),
    templateSlug: String(row.template_slug),
    primaryColor: String(row.primary_color),
    accentColor: String(row.accent_color),
    bgStyle: String(row.bg_style) as TemplateBgStyle,
    customBgPath: row.custom_bg_path ? String(row.custom_bg_path) : null,
    orientation: row.orientation === 'portrait' ? 'portrait' : 'landscape',
    pdfFilename: String(row.pdf_filename),
    issuedBy: String(row.issued_by),
    createdAt: String(row.created_at),
  };
}

export function mapActivityRow(row: Record<string, unknown>): ActivityLog {
  return {
    id: Number(row.id),
    actor: String(row.actor),
    action: String(row.action),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    details: String(row.details),
    createdAt: String(row.created_at),
  };
}

export function logActivity(
  actor: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
): void {
  db.prepare(`
    INSERT INTO activity_logs (actor, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?)
  `).run(actor, action, entityType, entityId, details);
}

export function getOrganization(): Organization {
  const row = db.prepare('SELECT * FROM organizations ORDER BY id ASC LIMIT 1').get() as Record<string, unknown>;
  return mapOrgRow(row);
}

export function listCertificatesWithTemplate(): CertificateRecord[] {
  const rows = db.prepare(`
    SELECT c.*,
           t.name AS template_name,
           t.slug AS template_slug,
           t.primary_color,
           t.accent_color,
           t.bg_style,
           t.custom_bg_path
    FROM certificates c
    JOIN certificate_templates t ON t.id = c.template_id
    ORDER BY c.issue_date DESC, c.id DESC
  `).all() as Array<Record<string, unknown>>;
  return rows.map(mapCertificateRow);
}

export function getCertificateById(id: number): CertificateRecord | null {
  const row = db.prepare(`
    SELECT c.*,
           t.name AS template_name,
           t.slug AS template_slug,
           t.primary_color,
           t.accent_color,
           t.bg_style,
           t.custom_bg_path
    FROM certificates c
    JOIN certificate_templates t ON t.id = c.template_id
    WHERE c.id = ?
  `).get(id) as Record<string, unknown> | undefined;
  return row ? mapCertificateRow(row) : null;
}

export function getCertificateByCode(code: string): CertificateRecord | null {
  const row = db.prepare(`
    SELECT c.*,
           t.name AS template_name,
           t.slug AS template_slug,
           t.primary_color,
           t.accent_color,
           t.bg_style,
           t.custom_bg_path
    FROM certificates c
    JOIN certificate_templates t ON t.id = c.template_id
    WHERE UPPER(c.certificate_code) = UPPER(?)
  `).get(code) as Record<string, unknown> | undefined;
  return row ? mapCertificateRow(row) : null;
}

export function getDashboardStats(): DashboardStats {
  const certs = listCertificatesWithTemplate();
  const totalStudents = (db.prepare('SELECT COUNT(*) AS cnt FROM students').get() as { cnt: number }).cnt;
  const totalTemplates = (db.prepare('SELECT COUNT(*) AS cnt FROM certificate_templates').get() as { cnt: number }).cnt;
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const certificatesThisMonth = certs.filter((c) => c.issueDate.startsWith(currentMonthKey)).length;

  const monthlySeries = computeMonthlySeries(
    certs.map((c) => c.issueDate),
    6,
    new Date(),
  );
  const templateBreakdown = computeTemplateBreakdown(
    certs.map((c) => ({ templateName: c.templateName, primaryColor: c.primaryColor })),
  );
  const recentActivity = (
    db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12').all() as Array<Record<string, unknown>>
  ).map(mapActivityRow);

  return {
    totalCertificates: certs.length,
    totalStudents,
    totalTemplates,
    certificatesThisMonth,
    monthlySeries,
    templateBreakdown,
    recentCertificates: certs.slice(0, 6),
    recentActivity,
  };
}

export function generateUniqueCertificateCode(): string {
  const year = new Date().getUTCFullYear();
  for (let i = 0; i < 20; i++) {
    const num = crypto.randomInt(1000, 9999);
    const code = `CERT-${year}-${num}`;
    const exists = db.prepare('SELECT 1 FROM certificates WHERE certificate_code = ?').get(code);
    if (!exists) return code;
  }
  const hex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CERT-${year}-${hex}`;
}

export function createSession(admin: { id: number | null; fullName: string; email: string; role: string }): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  // Clean up expired sessions opportunistically
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  db.prepare(`
    INSERT INTO sessions (token_hash, admin_id, admin_name, admin_email, admin_role, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(tokenHash, admin.id, admin.fullName, admin.email, admin.role, expiresAt);
  return rawToken;
}

export function getSessionFromToken(rawToken: string): {
  adminId: number | null;
  fullName: string;
  email: string;
  role: string;
} | null {
  if (!rawToken || rawToken.length < 32) return null;
  const tokenHash = hashSessionToken(rawToken);
  const row = db.prepare(`
    SELECT admin_id, admin_name, admin_email, admin_role, expires_at
    FROM sessions
    WHERE token_hash = ?
  `).get(tokenHash) as Record<string, unknown> | undefined;
  if (!row) return null;
  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    adminId: row.admin_id === null ? null : Number(row.admin_id),
    fullName: String(row.admin_name),
    email: String(row.admin_email),
    role: String(row.admin_role),
  };
}

export function deleteSessionByToken(rawToken: string): void {
  if (!rawToken) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(rawToken));
}

export function hasAnyAdmin(): boolean {
  return (db.prepare('SELECT COUNT(*) AS cnt FROM admins').get() as { cnt: number }).cnt > 0;
}
