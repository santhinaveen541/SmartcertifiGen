import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import type { CertificateRecord, CertificateTemplate, Organization } from './types.ts';
import { PDF_DIR, UPLOAD_LOGOS_DIR, UPLOAD_TEMPLATES_DIR } from './db.ts';
import { formatReadableDate } from '../src/utils/certificateLogic.ts';

function resolveConfinedUpload(publicPath: string | null | undefined, baseDir: string): string | null {
  if (!publicPath) return null;
  const fileName = path.basename(publicPath);
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

function drawCornerFiligree(
  doc: PDFKit.PDFDocument,
  w: number,
  h: number,
  m: number,
  primary: string,
  accent: string,
) {
  const len = 34;
  const corners = [
    { x: m, y: m, dx: 1, dy: 1 },
    { x: w - m, y: m, dx: -1, dy: 1 },
    { x: m, y: h - m, dx: 1, dy: -1 },
    { x: w - m, y: h - m, dx: -1, dy: -1 },
  ];
  doc.save();
  for (const c of corners) {
    doc.lineWidth(1.5).strokeColor(accent);
    doc
      .moveTo(c.x, c.y + c.dy * len)
      .lineTo(c.x, c.y)
      .lineTo(c.x + c.dx * len, c.y)
      .stroke();
    doc.lineWidth(0.75).strokeColor(primary);
    doc
      .moveTo(c.x + c.dx * 8, c.y + c.dy * (len + 10))
      .lineTo(c.x + c.dx * 8, c.y + c.dy * 8)
      .lineTo(c.x + c.dx * (len + 10), c.y + c.dy * 8)
      .stroke();
    doc.circle(c.x + c.dx * 16, c.y + c.dy * 16, 2.2).fillColor(accent).fill();
  }
  doc.restore();
}

function drawEmbossedSeal(
  doc: PDFKit.PDFDocument,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  accent: string,
) {
  doc.save();
  // Ribbon tails
  doc.fillColor(primary).opacity(0.85);
  doc.polygon([cx - 10, cy + r - 6], [cx - 18, cy + r + 24], [cx - 6, cy + r + 17], [cx - 1, cy + r + 24], [cx + 2, cy + r - 6]).fill();
  doc.fillColor(accent).opacity(0.9);
  doc.polygon([cx + 10, cy + r - 6], [cx + 18, cy + r + 24], [cx + 6, cy + r + 17], [cx + 1, cy + r + 24], [cx - 2, cy + r - 6]).fill();

  doc.opacity(1);
  // Starburst outer ring
  const spikes = 28;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (Math.PI * i) / spikes;
    const rad = i % 2 === 0 ? r : r - 3.5;
    pts.push([cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad]);
  }
  doc.polygon(...pts).fillColor(primary).fill();

  doc.circle(cx, cy, r - 7).fillColor(accent).fill();
  doc.circle(cx, cy, r - 10).fillColor(primary).fill();
  doc.circle(cx, cy, r - 13).lineWidth(0.75).strokeColor('#FFFFFF').stroke();

  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5);
  doc.text('VERIFIED', cx - 24, cy - 8, { width: 48, align: 'center' });
  doc.font('Helvetica').fontSize(6);
  doc.text('OFFICIAL', cx - 24, cy + 2, { width: 48, align: 'center' });
  doc.restore();
}

export async function generateCertificatePdf(
  cert: CertificateRecord,
  template: CertificateTemplate,
  org: Organization,
): Promise<string> {
  const safeName = path.basename(cert.pdfFilename);
  const outPath = path.resolve(PDF_DIR, safeName);
  if (!outPath.startsWith(PDF_DIR + path.sep)) {
    throw new Error('Invalid PDF output path');
  }

  const isPortrait = cert.orientation === 'portrait';
  const doc = new PDFDocument({
    size: 'A4',
    layout: isPortrait ? 'portrait' : 'landscape',
    margin: 0,
    info: {
      Title: `${template.heading} - ${cert.studentName}`,
      Author: cert.organizationName,
      Subject: `${cert.courseName} (${cert.certificateCode})`,
      Creator: 'CertiGlass',
    },
  });

  const stream = fs.createWriteStream(outPath);
  doc.pipe(stream);

  const w = doc.page.width;
  const h = doc.page.height;
  const primary = template.primaryColor || '#4F46E5';
  const accent = template.accentColor || '#8B5CF6';

  // Background canvas
  doc.rect(0, 0, w, h).fill('#FFFFFF');

  // Optional custom uploaded background image
  const customBgFile = resolveConfinedUpload(template.customBgPath, UPLOAD_TEMPLATES_DIR);
  if (customBgFile) {
    try {
      doc.image(customBgFile, 0, 0, { width: w, height: h });
      // Subtle translucent white veil so dynamic text stays crisp and readable
      doc.save().rect(28, 28, w - 56, h - 56).fillColor('#FFFFFF').opacity(0.68).fill().restore();
    } catch {
      // Fallback cleanly to vector styling if image cannot be decoded
    }
  } else {
    // Style-specific vector backgrounds
    if (template.bgStyle === 'achievement') {
      doc.save().rect(0, 0, w, h).fill('#FDFBF7').restore();
      doc.save().rect(22, 22, w - 44, h - 44).lineWidth(1.8).strokeColor(accent).stroke().restore();
      doc.save().rect(30, 30, w - 60, h - 60).lineWidth(0.7).strokeColor(primary).stroke().restore();
      drawCornerFiligree(doc, w, h, 38, primary, accent);
    } else if (template.bgStyle === 'course_completion') {
      doc.save();
      doc.fillColor('#EEF2FF').opacity(0.95).polygon([0, 0], [w * 0.42, 0], [0, h * 0.34]).fill();
      doc.fillColor(primary).opacity(0.14).polygon([0, 0], [w * 0.28, 0], [0, h * 0.22]).fill();
      doc.fillColor(accent).opacity(0.14).polygon([w, h], [w * 0.58, h], [w, h * 0.64]).fill();
      doc.fillColor(primary).opacity(0.08).polygon([w, h], [w * 0.72, h], [w, h * 0.76]).fill();
      doc.restore();
      doc.save().rect(26, 26, w - 52, h - 52).lineWidth(1).strokeColor('#CBD5E1').stroke().restore();
    } else if (template.bgStyle === 'participation') {
      doc.save();
      doc.fillColor(primary).opacity(0.07).rect(0, 0, 18, h).fill();
      doc.fillColor(accent).opacity(0.12).rect(18, 0, 6, h).fill();
      doc.fillColor(primary).opacity(0.06).circle(w - 40, 40, 120).fill();
      doc.fillColor(accent).opacity(0.05).circle(w - 110, h - 20, 95).fill();
      doc.restore();
      doc.save().rect(40, 26, w - 66, h - 52).lineWidth(1).strokeColor(primary).stroke().restore();
    } else if (template.bgStyle === 'appreciation') {
      doc.save().rect(0, 0, w, h).fill('#FAF8FF').restore();
      doc.save().rect(20, 20, w - 40, h - 40).lineWidth(2).strokeColor(primary).stroke().restore();
      doc.save().rect(29, 29, w - 58, h - 58).lineWidth(0.8).strokeColor(accent).stroke().restore();
      drawCornerFiligree(doc, w, h, 36, primary, accent);
    } else if (template.bgStyle === 'internship') {
      doc.save();
      doc.rect(0, 0, w, 16).fill(primary);
      doc.rect(0, 16, w, 4).fill(accent);
      doc.rect(0, h - 12, w, 12).fill(primary);
      doc.restore();
      doc.save().rect(32, 40, w - 64, h - 72).lineWidth(0.9).strokeColor('#CBD5E1').stroke().restore();
    } else {
      // workshop & fallback
      doc.save().rect(0, 0, w, h).fill('#F8FAFF').restore();
      doc.save().rect(26, 26, w - 52, h - 52).lineWidth(1.1).strokeColor(primary).stroke().restore();
      doc.save().rect(34, 34, w - 68, h - 68).lineWidth(0.6).strokeColor(accent).stroke().restore();
      doc.save().fillColor(accent).opacity(0.1).circle(w - 60, h - 60, 130).fill().restore();
    }
  }

  // Content geometry
  const padX = isPortrait ? 64 : 84;
  const contentW = w - padX * 2;
  let y = isPortrait ? 86 : 64;

  // Organization Logo (optional)
  const logoFile = resolveConfinedUpload(org.logoPath, UPLOAD_LOGOS_DIR);
  if (logoFile) {
    try {
      doc.image(logoFile, w / 2 - 22, y, { fit: [44, 44], align: 'center', valign: 'center' });
      y += 52;
    } catch {
      // skip broken logo safely
    }
  } else {
    // Crisp monogram emblem
    doc.save();
    doc.roundedRect(w / 2 - 18, y, 36, 36, 9).fillColor(primary).fill();
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16);
    const initials = (cert.organizationName || 'C')
      .split(/\s+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase();
    doc.text(initials || 'CG', w / 2 - 18, y + 11, { width: 36, align: 'center' });
    doc.restore();
    y += 48;
  }

  // Organization name
  doc.fillColor('#475569').font('Helvetica-Bold').fontSize(10.5);
  doc.text(cert.organizationName.toUpperCase(), padX, y, {
    width: contentW,
    align: 'center',
    characterSpacing: 2.2,
  });
  y += 22;

  // Certificate heading
  doc.fillColor('#0F172A').font('Times-Bold').fontSize(isPortrait ? 30 : 34);
  doc.text(template.heading || 'Certificate of Achievement', padX, y, { width: contentW, align: 'center' });
  y += isPortrait ? 44 : 42;

  // Subtle decorative divider
  doc.save();
  doc.moveTo(w / 2 - 64, y).lineTo(w / 2 + 64, y).lineWidth(1.5).strokeColor(accent).stroke();
  doc.circle(w / 2, y, 3).fillColor(primary).fill();
  doc.restore();
  y += isPortrait ? 28 : 20;

  // Pre-name label
  doc.fillColor('#64748B').font('Times-Italic').fontSize(13.5);
  doc.text('This certificate is proudly presented to', padX, y, { width: contentW, align: 'center' });
  y += isPortrait ? 28 : 22;

  // Dynamic font-sized recipient name (prevents overflow)
  const nameLen = cert.studentName.trim().length;
  let nameFontSize = isPortrait ? 34 : 40;
  if (nameLen > 34) nameFontSize = isPortrait ? 22 : 26;
  else if (nameLen > 26) nameFontSize = isPortrait ? 26 : 31;
  else if (nameLen > 20) nameFontSize = isPortrait ? 30 : 35;

  doc.fillColor(primary).font('Times-Bold').fontSize(nameFontSize);
  doc.text(cert.studentName, padX, y, { width: contentW, align: 'center', lineBreak: false });
  y += nameFontSize + 10;

  // Underline under recipient name
  doc.save();
  const lineHalf = Math.min(contentW * 0.38, Math.max(120, cert.studentName.length * 9));
  doc.moveTo(w / 2 - lineHalf, y).lineTo(w / 2 + lineHalf, y).lineWidth(0.9).strokeColor('#CBD5E1').stroke();
  doc.restore();
  y += isPortrait ? 28 : 20;

  // Description body
  doc.fillColor('#334155').font('Helvetica').fontSize(isPortrait ? 11.5 : 11);
  doc.text(cert.description, padX + 24, y, {
    width: contentW - 48,
    align: 'center',
    lineGap: 4,
  });
  y += isPortrait ? 78 : 56;

  // Course / Event spotlight
  doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(8.5);
  doc.text('PROGRAM / EVENT', padX, y, { width: contentW, align: 'center', characterSpacing: 1.6 });
  y += 14;

  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(isPortrait ? 16 : 17);
  doc.text(cert.courseName, padX, y, { width: contentW, align: 'center' });
  y += 22;

  if (cert.eventName) {
    doc.fillColor('#475569').font('Helvetica').fontSize(10.5);
    doc.text(cert.eventName, padX, y, { width: contentW, align: 'center' });
    y += 18;
  }

  // Dates row
  const datesText = `Completed ${formatReadableDate(cert.completionDate)}   ·   Issued ${formatReadableDate(cert.issueDate)}   ·   ID ${cert.certificateCode}`;
  doc.fillColor('#64748B').font('Courier').fontSize(8.5);
  doc.text(datesText, padX, isPortrait ? h - 220 : h - 165, { width: contentW, align: 'center' });

  // Bottom signature & seal band
  const bandY = isPortrait ? h - 150 : h - 118;
  const colW = isPortrait ? 150 : 190;

  // Left: Authorized Signature
  const leftX = padX + 10;
  doc.fillColor(primary).font('Times-Italic').fontSize(18);
  doc.text(cert.signatoryName, leftX, bandY - 26, { width: colW, align: 'center' });
  doc.moveTo(leftX, bandY).lineTo(leftX + colW, bandY).lineWidth(0.9).strokeColor('#475569').stroke();
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5);
  doc.text(cert.signatoryName, leftX, bandY + 6, { width: colW, align: 'center' });
  doc.fillColor('#64748B').font('Helvetica').fontSize(8.5);
  doc.text(cert.designation, leftX, bandY + 19, { width: colW, align: 'center' });

  // Center: Embossed Seal
  drawEmbossedSeal(doc, w / 2, bandY - 6, isPortrait ? 26 : 29, primary, accent);

  // Right: Verification / Student ID
  const rightX = w - padX - colW - 10;
  doc.fillColor('#0F172A').font('Courier-Bold').fontSize(10.5);
  doc.text(cert.certificateCode, rightX, bandY - 18, { width: colW, align: 'center' });
  doc.moveTo(rightX, bandY).lineTo(rightX + colW, bandY).lineWidth(0.9).strokeColor('#475569').stroke();
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5);
  doc.text(`Student ID: ${cert.studentCode}`, rightX, bandY + 6, { width: colW, align: 'center' });
  doc.fillColor('#64748B').font('Helvetica').fontSize(8.5);
  doc.text('Digitally Issued & Verified', rightX, bandY + 19, { width: colW, align: 'center' });

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on('finish', () => resolve());
    stream.on('error', (err) => reject(err));
  });

  return outPath;
}
