import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  db,
  PDF_DIR,
  UPLOAD_LOGOS_DIR,
  UPLOAD_TEMPLATES_DIR,
  createSession,
  deleteSessionByToken,
  generateUniqueCertificateCode,
  getCertificateByCode,
  getCertificateById,
  getDashboardStats,
  getOrganization,
  getSessionFromToken,
  hasAnyAdmin,
  hashPassword,
  listCertificatesWithTemplate,
  logActivity,
  mapActivityRow,
  mapAdminRow,
  mapStudentRow,
  mapTemplateRow,
  safeEqualString,
  verifyPassword,
} from './server/db.ts';
import { generateCertificatePdf } from './server/pdfGenerator.ts';
import { safeDisplayFilename, isValidDateString } from './src/utils/certificateLogic.ts';

interface AuthSession {
  adminId: number | null;
  fullName: string;
  email: string;
  role: string;
  token: string;
}

interface AuthedRequest extends Request {
  auth?: AuthSession;
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Security headers (no X-Frame-Options to remain compatible with preview iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function detectImageExtension(buffer: Buffer): '.png' | '.jpg' | '.webp' | null {
  if (buffer.length < 12) return null;
  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return '.png';
  }
  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // WebP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

function saveImageUpload(buffer: Buffer, baseDir: string): string {
  const ext = detectImageExtension(buffer);
  if (!ext) {
    throw new Error('Only PNG, JPEG, or WebP images are allowed.');
  }
  const filename = `${crypto.randomUUID()}${ext}`;
  const target = path.resolve(baseDir, filename);
  if (!target.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid destination path.');
  }
  fs.writeFileSync(target, buffer);
  return filename;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const session = getSessionFromToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = { ...session, token };
  next();
}

// Validation schemas
const setupSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(128),
});

const studentSchema = z.object({
  studentCode: z.string().trim().min(2).max(40),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(120),
  courseName: z.string().trim().min(2).max(120),
  eventName: z.string().trim().max(120).optional().default(''),
  organizationName: z.string().trim().min(2).max(140),
  completionDate: z.string().refine(isValidDateString, 'Invalid completion date'),
});

const certificateSchema = z.object({
  studentId: z.number().int().positive().nullable().optional(),
  studentName: z.string().trim().min(2).max(120),
  studentCode: z.string().trim().min(2).max(40),
  email: z.string().trim().email().max(120),
  courseName: z.string().trim().min(2).max(120),
  eventName: z.string().trim().max(120).optional().default(''),
  organizationName: z.string().trim().min(2).max(140),
  completionDate: z.string().refine(isValidDateString, 'Invalid completion date'),
  issueDate: z.string().refine(isValidDateString, 'Invalid issue date'),
  description: z.string().trim().min(10).max(420),
  signatoryName: z.string().trim().min(2).max(100),
  designation: z.string().trim().min(2).max(100),
  templateId: z.number().int().positive(),
  orientation: z.enum(['landscape', 'portrait']),
});

const orgSchema = z.object({
  name: z.string().trim().min(2).max(140),
  tagline: z.string().trim().max(200).optional().default(''),
  website: z.string().trim().max(160).optional().default(''),
  defaultSignatory: z.string().trim().min(2).max(100),
  defaultDesignation: z.string().trim().min(2).max(100),
});

// ==================== PUBLIC ROUTES ====================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/status', (_req, res) => {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const adminExists = hasAnyAdmin();
  res.json({
    setupRequired: !adminExists && !envPasscodeSet,
    passcodeEnabled: envPasscodeSet,
    hasAdminAccount: adminExists,
  });
});

app.post('/api/auth/setup', (req, res) => {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  if (hasAnyAdmin() || envPasscodeSet) {
    res.status(403).json({ error: 'Administrator account is already configured.' });
    return;
  }
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup data.' });
    return;
  }
  const { fullName, username, email, password } = parsed.data;
  const passwordHash = hashPassword(password);
  try {
    const info = db.prepare(`
      INSERT INTO admins (username, email, full_name, role, password_hash, avatar_url)
      VALUES (?, ?, ?, 'Administrator', ?, '/src/assets/images/admin_avatar_director_1798701983191.jpg')
    `).run(username.toLowerCase(), email.toLowerCase(), fullName, passwordHash);

    const adminId = Number(info.lastInsertRowid);
    const token = createSession({ id: adminId, fullName, email: email.toLowerCase(), role: 'Administrator' });
    logActivity(fullName, 'ADMIN_CREATED', 'admin', String(adminId), `Claimed initial administrator account (${email.toLowerCase()}).`);

    res.status(201).json({
      token,
      user: {
        id: adminId,
        username: username.toLowerCase(),
        email: email.toLowerCase(),
        fullName,
        role: 'Administrator',
        avatarUrl: '/src/assets/images/admin_avatar_director_1798701983191.jpg',
      },
    });
  } catch {
    res.status(409).json({ error: 'An administrator account already exists.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter your username/email and password.' });
    return;
  }
  const { identifier, password } = parsed.data;
  const idLower = identifier.toLowerCase();

  // Check env passcode override first when configured
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && safeEqualString(password, envPasscode)) {
    const token = createSession({
      id: null,
      fullName: identifier || 'Administrator',
      email: idLower.includes('@') ? idLower : 'admin@organization.local',
      role: 'Administrator',
    });
    logActivity(identifier || 'Administrator', 'LOGIN', 'session', 'env-passcode', 'Signed in via environment passcode.');
    res.json({
      token,
      user: {
        id: 0,
        username: 'admin',
        email: idLower.includes('@') ? idLower : 'admin@organization.local',
        fullName: identifier || 'Administrator',
        role: 'Administrator',
        avatarUrl: '/src/assets/images/admin_avatar_director_1798701983191.jpg',
      },
    });
    return;
  }

  const row = db.prepare(`
    SELECT * FROM admins WHERE LOWER(username) = ? OR LOWER(email) = ? LIMIT 1
  `).get(idLower, idLower) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(password, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid credentials. Please check your username and password.' });
    return;
  }

  const admin = mapAdminRow(row);
  const token = createSession({
    id: admin.id,
    fullName: admin.fullName,
    email: admin.email,
    role: admin.role,
  });
  logActivity(admin.fullName, 'LOGIN', 'session', String(admin.id), 'Administrator signed in.');

  res.json({ token, user: admin });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.auth) {
    deleteSessionByToken(req.auth.token);
    logActivity(req.auth.fullName, 'LOGOUT', 'session', String(req.auth.adminId ?? 0), 'Administrator signed out.');
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const auth = req.auth!;
  res.json({
    user: {
      id: auth.adminId ?? 0,
      fullName: auth.fullName,
      email: auth.email,
      role: auth.role,
      avatarUrl: '/src/assets/images/admin_avatar_director_1798701983191.jpg',
    },
  });
});

app.get('/api/organization/public', (_req, res) => {
  res.json({ organization: getOrganization() });
});

app.get('/api/templates/public', (_req, res) => {
  const rows = db.prepare('SELECT * FROM certificate_templates ORDER BY is_builtin DESC, id ASC').all() as Array<Record<string, unknown>>;
  res.json({ templates: rows.map(mapTemplateRow) });
});

app.get('/api/certificates/verify/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!/^CERT-\d{4}-[A-Z0-9]{4,8}$/.test(code)) {
    res.status(400).json({ error: 'Enter a valid Certificate ID (e.g., CERT-2026-9041).' });
    return;
  }
  const cert = getCertificateByCode(code);
  if (!cert) {
    res.status(404).json({ error: 'No verified credential matched that Certificate ID.' });
    return;
  }
  // Return non-PII verification summary (omits student email)
  res.json({
    verified: true,
    certificate: {
      certificateCode: cert.certificateCode,
      studentName: cert.studentName,
      courseName: cert.courseName,
      eventName: cert.eventName,
      organizationName: cert.organizationName,
      completionDate: cert.completionDate,
      issueDate: cert.issueDate,
      signatoryName: cert.signatoryName,
      designation: cert.designation,
      templateName: cert.templateName,
      orientation: cert.orientation,
      primaryColor: cert.primaryColor,
      accentColor: cert.accentColor,
      bgStyle: cert.bgStyle,
    },
  });
});

// Safe uploaded asset serving (confined to uploads directories)
app.get('/api/uploads/templates/:filename', (req, res) => {
  const filename = path.basename(String(req.params.filename || ''));
  const resolved = path.resolve(UPLOAD_TEMPLATES_DIR, filename);
  if (!resolved.startsWith(UPLOAD_TEMPLATES_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Template asset not found.' });
    return;
  }
  res.sendFile(resolved);
});

app.get('/api/uploads/logos/:filename', (req, res) => {
  const filename = path.basename(String(req.params.filename || ''));
  const resolved = path.resolve(UPLOAD_LOGOS_DIR, filename);
  if (!resolved.startsWith(UPLOAD_LOGOS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Logo not found.' });
    return;
  }
  res.sendFile(resolved);
});

// ==================== PROTECTED ADMIN ROUTES ====================

app.get('/api/dashboard', requireAuth, (_req, res) => {
  res.json(getDashboardStats());
});

// Students CRUD
app.get('/api/students', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const rows = q
    ? (db.prepare(`
        SELECT * FROM students
        WHERE LOWER(full_name) LIKE ? OR LOWER(student_code) LIKE ? OR LOWER(email) LIKE ? OR LOWER(course_name) LIKE ?
        ORDER BY id DESC
      `).all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`) as Array<Record<string, unknown>>)
    : (db.prepare('SELECT * FROM students ORDER BY id DESC').all() as Array<Record<string, unknown>>);
  res.json({ students: rows.map(mapStudentRow) });
});

app.post('/api/students', requireAuth, (req: AuthedRequest, res) => {
  const parsed = studentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid student record.' });
    return;
  }
  const s = parsed.data;
  try {
    const info = db.prepare(`
      INSERT INTO students (student_code, full_name, email, course_name, event_name, organization_name, completion_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(s.studentCode, s.fullName, s.email.toLowerCase(), s.courseName, s.eventName, s.organizationName, s.completionDate);
    const created = db.prepare('SELECT * FROM students WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    logActivity(req.auth!.fullName, 'STUDENT_CREATED', 'student', s.studentCode, `Added student ${s.fullName} (${s.courseName}).`);
    res.status(201).json({ student: mapStudentRow(created) });
  } catch (err) {
    const msg = err instanceof Error && err.message.includes('UNIQUE') ? 'A student with that Student ID already exists.' : 'Could not save student record.';
    res.status(409).json({ error: msg });
  }
});

app.put('/api/students/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid student ID.' });
    return;
  }
  const parsed = studentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid student record.' });
    return;
  }
  const s = parsed.data;
  try {
    const info = db.prepare(`
      UPDATE students
      SET student_code = ?, full_name = ?, email = ?, course_name = ?, event_name = ?,
          organization_name = ?, completion_date = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(s.studentCode, s.fullName, s.email.toLowerCase(), s.courseName, s.eventName, s.organizationName, s.completionDate, id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }
    const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as Record<string, unknown>;
    logActivity(req.auth!.fullName, 'STUDENT_UPDATED', 'student', s.studentCode, `Updated student record for ${s.fullName}.`);
    res.json({ student: mapStudentRow(updated) });
  } catch {
    res.status(409).json({ error: 'Student ID is already used by another record.' });
  }
});

app.delete('/api/students/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid student ID.' });
    return;
  }
  const existing = db.prepare('SELECT student_code, full_name FROM students WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Student record not found.' });
    return;
  }
  db.prepare('DELETE FROM students WHERE id = ?').run(id);
  logActivity(req.auth!.fullName, 'STUDENT_DELETED', 'student', String(existing.student_code), `Deleted student ${String(existing.full_name)}.`);
  res.json({ ok: true });
});

// Templates CRUD + Custom Background Upload
app.get('/api/templates', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM certificate_templates ORDER BY is_builtin DESC, id ASC').all() as Array<Record<string, unknown>>;
  res.json({ templates: rows.map(mapTemplateRow) });
});

app.post('/api/templates', requireAuth, upload.single('background'), (req: AuthedRequest, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const category = String(req.body.category || 'Custom').trim();
    const heading = String(req.body.heading || 'Certificate of Achievement').trim();
    const descriptionDefault = String(req.body.descriptionDefault || 'For completing all program requirements with distinction.').trim();
    const orientation = req.body.orientation === 'portrait' ? 'portrait' : 'landscape';
    const primaryColor = /^#[0-9A-Fa-f]{6}$/.test(String(req.body.primaryColor || '')) ? String(req.body.primaryColor) : '#4F46E5';
    const accentColor = /^#[0-9A-Fa-f]{6}$/.test(String(req.body.accentColor || '')) ? String(req.body.accentColor) : '#8B5CF6';

    if (name.length < 2) {
      res.status(400).json({ error: 'Template name must be at least 2 characters.' });
      return;
    }

    let customBgPath: string | null = null;
    if (req.file) {
      const savedName = saveImageUpload(req.file.buffer, UPLOAD_TEMPLATES_DIR);
      customBgPath = `/api/uploads/templates/${savedName}`;
    }

    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'custom';
    const slug = `${slugBase}-${crypto.randomBytes(2).toString('hex')}`;

    const info = db.prepare(`
      INSERT INTO certificate_templates (
        slug, name, category, heading, description_default, orientation, primary_color, accent_color, bg_style, custom_bg_path, is_builtin
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'custom', ?, 0)
    `).run(slug, name, category, heading, descriptionDefault, orientation, primaryColor, accentColor, customBgPath);

    const created = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    logActivity(req.auth!.fullName, 'TEMPLATE_CREATED', 'template', slug, `Created custom template "${name}".`);
    res.status(201).json({ template: mapTemplateRow(created) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create template.' });
  }
});

app.put('/api/templates/:id/background', requireAuth, upload.single('background'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid template ID.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'Select a PNG, JPEG, or WebP background image.' });
    return;
  }
  try {
    const savedName = saveImageUpload(req.file.buffer, UPLOAD_TEMPLATES_DIR);
    const publicPath = `/api/uploads/templates/${savedName}`;
    const info = db.prepare("UPDATE certificate_templates SET custom_bg_path = ?, updated_at = datetime('now') WHERE id = ?").run(publicPath, id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    const updated = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(id) as Record<string, unknown>;
    logActivity(req.auth!.fullName, 'TEMPLATE_BG_UPDATED', 'template', String(id), 'Uploaded custom certificate background image.');
    res.json({ template: mapTemplateRow(updated) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

app.delete('/api/templates/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid template ID.' });
    return;
  }
  const tplRow = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!tplRow) {
    res.status(404).json({ error: 'Template not found.' });
    return;
  }
  if (Boolean(tplRow.is_builtin)) {
    res.status(400).json({ error: 'Built-in templates cannot be deleted.' });
    return;
  }
  const inUse = (db.prepare('SELECT COUNT(*) AS cnt FROM certificates WHERE template_id = ?').get(id) as { cnt: number }).cnt;
  if (inUse > 0) {
    res.status(409).json({ error: `Cannot delete template while ${inUse} issued certificate(s) reference it.` });
    return;
  }
  db.prepare('DELETE FROM certificate_templates WHERE id = ?').run(id);
  logActivity(req.auth!.fullName, 'TEMPLATE_DELETED', 'template', String(tplRow.slug), `Deleted custom template "${String(tplRow.name)}".`);
  res.json({ ok: true });
});

// Certificates CRUD & PDF Generation
app.get('/api/certificates', requireAuth, (_req, res) => {
  res.json({ certificates: listCertificatesWithTemplate() });
});

app.post('/api/certificates', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = certificateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid certificate details.' });
    return;
  }
  const data = parsed.data;
  if (data.issueDate < data.completionDate) {
    res.status(400).json({ error: 'Issue date cannot precede completion date.' });
    return;
  }

  const tplRow = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(data.templateId) as Record<string, unknown> | undefined;
  if (!tplRow) {
    res.status(404).json({ error: 'Selected certificate template does not exist.' });
    return;
  }
  const template = mapTemplateRow(tplRow);
  const org = getOrganization();
  const certCode = generateUniqueCertificateCode();
  const pdfFilename = `${certCode}.pdf`;

  const info = db.prepare(`
    INSERT INTO certificates (
      certificate_code, student_id, student_name, student_code, email, course_name, event_name,
      organization_name, completion_date, issue_date, description, signatory_name, designation,
      template_id, orientation, pdf_filename, issued_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    certCode,
    data.studentId ?? null,
    data.studentName,
    data.studentCode,
    data.email.toLowerCase(),
    data.courseName,
    data.eventName,
    data.organizationName,
    data.completionDate,
    data.issueDate,
    data.description,
    data.signatoryName,
    data.designation,
    data.templateId,
    data.orientation,
    pdfFilename,
    req.auth!.fullName,
  );

  const created = getCertificateById(Number(info.lastInsertRowid))!;
  try {
    await generateCertificatePdf(created, template, org);
  } catch (err) {
    // Clean up DB record if PDF generation failed
    db.prepare('DELETE FROM certificates WHERE id = ?').run(created.id);
    res.status(500).json({ error: err instanceof Error ? err.message : 'PDF generation failed.' });
    return;
  }

  logActivity(
    req.auth!.fullName,
    'CERTIFICATE_ISSUED',
    'certificate',
    certCode,
    `Issued ${template.name} to ${created.studentName} (${created.courseName}).`,
  );

  res.status(201).json({ certificate: created });
});

app.get('/api/certificates/:id/pdf', requireAuth, async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid certificate ID.' });
    return;
  }
  const cert = getCertificateById(id);
  if (!cert) {
    res.status(404).json({ error: 'Certificate not found.' });
    return;
  }
  const safeName = path.basename(cert.pdfFilename);
  const filePath = path.resolve(PDF_DIR, safeName);
  if (!filePath.startsWith(PDF_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid PDF reference.' });
    return;
  }
  if (!fs.existsSync(filePath)) {
    const tplRow = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(cert.templateId) as Record<string, unknown>;
    const template = mapTemplateRow(tplRow);
    await generateCertificatePdf(cert, template, getOrganization());
  }

  const downloadName = safeDisplayFilename(cert.studentName, cert.certificateCode);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
  fs.createReadStream(filePath).pipe(res);
});

app.delete('/api/certificates/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid certificate ID.' });
    return;
  }
  const cert = getCertificateById(id);
  if (!cert) {
    res.status(404).json({ error: 'Certificate not found.' });
    return;
  }
  db.prepare('DELETE FROM certificates WHERE id = ?').run(id);
  const safeName = path.basename(cert.pdfFilename);
  const filePath = path.resolve(PDF_DIR, safeName);
  if (filePath.startsWith(PDF_DIR + path.sep) && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  logActivity(req.auth!.fullName, 'CERTIFICATE_DELETED', 'certificate', cert.certificateCode, `Revoked certificate for ${cert.studentName}.`);
  res.json({ ok: true });
});

// Admin Organization & Activity Logs
app.get('/api/admin/organization', requireAuth, (_req, res) => {
  res.json({ organization: getOrganization() });
});

app.put('/api/admin/organization', requireAuth, (req: AuthedRequest, res) => {
  const parsed = orgSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid organization details.' });
    return;
  }
  const d = parsed.data;
  if (d.website && !/^https?:\/\//i.test(d.website)) {
    res.status(400).json({ error: 'Website URL must start with http:// or https://.' });
    return;
  }
  db.prepare(`
    UPDATE organizations
    SET name = ?, tagline = ?, website = ?, default_signatory = ?, default_designation = ?, updated_at = datetime('now')
    WHERE id = (SELECT id FROM organizations ORDER BY id ASC LIMIT 1)
  `).run(d.name, d.tagline, d.website, d.defaultSignatory, d.defaultDesignation);

  logActivity(req.auth!.fullName, 'ORG_UPDATED', 'organization', 'primary', `Updated organization profile to "${d.name}".`);
  res.json({ organization: getOrganization() });
});

app.post('/api/admin/organization/logo', requireAuth, upload.single('logo'), (req: AuthedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Select a PNG, JPEG, or WebP logo file.' });
    return;
  }
  try {
    const savedName = saveImageUpload(req.file.buffer, UPLOAD_LOGOS_DIR);
    const logoPath = `/api/uploads/logos/${savedName}`;
    db.prepare(`
      UPDATE organizations SET logo_path = ?, updated_at = datetime('now')
      WHERE id = (SELECT id FROM organizations ORDER BY id ASC LIMIT 1)
    `).run(logoPath);
    logActivity(req.auth!.fullName, 'ORG_LOGO_UPDATED', 'organization', 'primary', 'Uploaded new organization logo.');
    res.json({ organization: getOrganization() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Logo upload failed.' });
  }
});

app.get('/api/admin/activity', requireAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 100').all() as Array<Record<string, unknown>>;
  res.json({ logs: rows.map(mapActivityRow) });
});

// ==================== VITE / STATIC SERVING ====================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CertiGlass server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
