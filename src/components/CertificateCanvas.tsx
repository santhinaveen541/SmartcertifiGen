import { useLayoutEffect, useRef, useState } from 'react';
import type { CertificateOrientation, TemplateBgStyle } from '../types';
import { formatReadableDate, getRecipientFontSizePx, isSafeHttpOrRelativeUrl } from '../utils/certificateLogic';

export interface CertificateCanvasProps {
  heading: string;
  recipientName: string;
  studentCode: string;
  courseName: string;
  eventName?: string;
  organizationName: string;
  description: string;
  completionDate: string;
  issueDate: string;
  certificateCode: string;
  signatoryName: string;
  designation: string;
  primaryColor: string;
  accentColor: string;
  bgStyle: TemplateBgStyle;
  orientation: CertificateOrientation;
  customBgPath?: string | null;
  logoPath?: string | null;
  compact?: boolean;
}

// Logical A4 dimensions (matches PDFKit A4 points 1:1)
const A4_LANDSCAPE = { width: 842, height: 595 };
const A4_PORTRAIT = { width: 595, height: 842 };

function CornerOrnament({ primary, accent, className }: { primary: string; accent: string; className: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`pointer-events-none absolute h-[54px] w-[54px] ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path d="M4 46V4H46" stroke={accent} strokeWidth="2.2" />
      <path d="M12 56V12H56" stroke={primary} strokeWidth="1" />
      <circle cx="20" cy="20" r="3" fill={accent} />
      <path d="M4 22L22 4" stroke={accent} strokeWidth="0.9" strokeOpacity="0.6" />
    </svg>
  );
}

function EmbossedSeal({ primary, accent }: { primary: string; accent: string }) {
  return (
    <div className="relative flex flex-col items-center shrink-0" aria-hidden="true">
      <svg viewBox="0 0 80 86" className="h-[74px] w-[68px]">
        <polygon points="28,48 16,84 29,76 36,84 40,48" fill={primary} opacity="0.88" />
        <polygon points="52,48 64,84 51,76 44,84 40,48" fill={accent} opacity="0.92" />
        <circle cx="40" cy="34" r="28" fill={primary} />
        <circle cx="40" cy="34" r="22" fill={accent} />
        <circle cx="40" cy="34" r="19" fill={primary} />
        <circle cx="40" cy="34" r="15.5" fill="none" stroke="#FFFFFF" strokeWidth="0.9" strokeDasharray="2 2" />
        <text
          x="40"
          y="33"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="7.4"
          fontWeight="700"
          letterSpacing="0.8"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          VERIFIED
        </text>
        <text
          x="40"
          y="41.5"
          textAnchor="middle"
          fill="rgba(255,255,255,0.88)"
          fontSize="5.4"
          fontWeight="600"
          letterSpacing="0.7"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          OFFICIAL
        </text>
      </svg>
    </div>
  );
}

export function CertificateCanvas({
  heading,
  recipientName,
  studentCode,
  courseName,
  eventName,
  organizationName,
  description,
  completionDate,
  issueDate,
  certificateCode,
  signatoryName,
  designation,
  primaryColor,
  accentColor,
  bgStyle,
  orientation,
  customBgPath,
  logoPath,
}: CertificateCanvasProps) {
  const isPortrait = orientation === 'portrait';
  const logical = isPortrait ? A4_PORTRAIT : A4_LANDSCAPE;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.5);

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / logical.width);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [logical.width]);

  const safeCustomBg = isSafeHttpOrRelativeUrl(customBgPath) ? customBgPath : null;
  const safeLogo = isSafeHttpOrRelativeUrl(logoPath) ? logoPath : null;

  const initials = (organizationName || 'CG')
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const nameSizePx = getRecipientFontSizePx(recipientName || 'Recipient Name', orientation);

  const surfaceColor =
    bgStyle === 'achievement'
      ? '#FDFBF7'
      : bgStyle === 'appreciation'
        ? '#FAF8FF'
        : bgStyle === 'workshop'
          ? '#F8FAFF'
          : '#FFFFFF';

  return (
    <div
      ref={wrapperRef}
      className={`relative mx-auto w-full overflow-hidden rounded-lg shadow-[0_18px_42px_-18px_rgba(30,41,59,0.28)] ring-1 ring-slate-900/10 select-none ${
        isPortrait ? 'aspect-[210/297]' : 'aspect-[297/210]'
      }`}
      style={{ backgroundColor: surfaceColor }}
      data-testid="certificate-canvas"
      data-orientation={orientation}
    >
      <div
        style={{
          width: `${logical.width}px`,
          height: `${logical.height}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          backgroundColor: surfaceColor,
        }}
        className="relative overflow-hidden"
      >
        {/* Optional custom uploaded background */}
        {safeCustomBg && (
          <>
            <img
              src={safeCustomBg}
              alt="Certificate background"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-[28px] rounded bg-white/72 backdrop-blur-[1px]" />
          </>
        )}

        {/* Template-specific vector backgrounds */}
        {!safeCustomBg && bgStyle === 'achievement' && (
          <>
            <div
              className="pointer-events-none absolute inset-[20px] border-[2.5px]"
              style={{ borderColor: accentColor }}
            />
            <div
              className="pointer-events-none absolute inset-[29px] border"
              style={{ borderColor: primaryColor, opacity: 0.72 }}
            />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="left-[38px] top-[38px]" />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="right-[38px] top-[38px] rotate-90" />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="bottom-[38px] right-[38px] rotate-180" />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="bottom-[38px] left-[38px] -rotate-90" />
          </>
        )}

        {!safeCustomBg && bgStyle === 'course_completion' && (
          <>
            <svg
              viewBox={`0 0 ${logical.width} ${logical.height}`}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <polygon points={`0,0 ${logical.width * 0.42},0 0,${logical.height * 0.34}`} fill={primaryColor} opacity="0.11" />
              <polygon points={`0,0 ${logical.width * 0.27},0 0,${logical.height * 0.21}`} fill={accentColor} opacity="0.17" />
              <polygon
                points={`${logical.width},${logical.height} ${logical.width * 0.56},${logical.height} ${logical.width},${logical.height * 0.64}`}
                fill={accentColor}
                opacity="0.14"
              />
              <polygon
                points={`${logical.width},${logical.height} ${logical.width * 0.72},${logical.height} ${logical.width},${logical.height * 0.76}`}
                fill={primaryColor}
                opacity="0.12"
              />
            </svg>
            <div className="pointer-events-none absolute inset-[26px] border border-slate-300/90" />
          </>
        )}

        {!safeCustomBg && bgStyle === 'participation' && (
          <>
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-[20px]"
              style={{ backgroundColor: primaryColor, opacity: 0.14 }}
            />
            <div
              className="pointer-events-none absolute inset-y-0 left-[20px] w-[7px]"
              style={{ backgroundColor: accentColor, opacity: 0.35 }}
            />
            <div
              className="pointer-events-none absolute -right-14 -top-14 h-[210px] w-[210px] rounded-full"
              style={{ backgroundColor: primaryColor, opacity: 0.08 }}
            />
            <div
              className="pointer-events-none absolute bottom-[24px] right-[64px] h-[145px] w-[145px] rounded-full"
              style={{ backgroundColor: accentColor, opacity: 0.07 }}
            />
            <div
              className="pointer-events-none absolute inset-y-[26px] left-[42px] right-[26px] border"
              style={{ borderColor: primaryColor, opacity: 0.6 }}
            />
          </>
        )}

        {!safeCustomBg && bgStyle === 'appreciation' && (
          <>
            <div
              className="pointer-events-none absolute inset-[20px] border-[2.5px]"
              style={{ borderColor: primaryColor, opacity: 0.85 }}
            />
            <div
              className="pointer-events-none absolute inset-[29px] border"
              style={{ borderColor: accentColor, opacity: 0.7 }}
            />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="left-[38px] top-[38px]" />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="right-[38px] top-[38px] rotate-90" />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="bottom-[38px] right-[38px] rotate-180" />
            <CornerOrnament primary={primaryColor} accent={accentColor} className="bottom-[38px] left-[38px] -rotate-90" />
          </>
        )}

        {!safeCustomBg && bgStyle === 'internship' && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[18px]" style={{ backgroundColor: primaryColor }} />
            <div className="pointer-events-none absolute inset-x-0 top-[18px] h-[5px]" style={{ backgroundColor: accentColor }} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[14px]" style={{ backgroundColor: primaryColor }} />
            <div className="pointer-events-none absolute inset-x-[30px] bottom-[34px] top-[44px] border border-slate-300" />
          </>
        )}

        {!safeCustomBg && (bgStyle === 'workshop' || bgStyle === 'custom') && (
          <>
            <div
              className="pointer-events-none absolute -bottom-16 -right-16 h-[240px] w-[240px] rounded-full"
              style={{ backgroundColor: accentColor, opacity: 0.12 }}
            />
            <div
              className="pointer-events-none absolute inset-[24px] border-[1.5px]"
              style={{ borderColor: primaryColor, opacity: 0.65 }}
            />
            <div
              className="pointer-events-none absolute inset-[33px] border"
              style={{ borderColor: accentColor, opacity: 0.45 }}
            />
          </>
        )}

        {/* Fixed A4 Inner Content Layer */}
        <div
          className={`relative z-10 flex h-full flex-col items-center justify-between text-center ${
            isPortrait ? 'px-[56px] pb-[60px] pt-[70px]' : 'px-[76px] pb-[44px] pt-[52px]'
          }`}
        >
          {/* Top Brand & Heading */}
          <div className="flex w-full flex-col items-center">
            {safeLogo ? (
              <img
                src={safeLogo}
                alt={`${organizationName} logo`}
                referrerPolicy="no-referrer"
                className="mb-[12px] h-[48px] w-[48px] object-contain"
              />
            ) : (
              <div
                className="mb-[12px] flex h-[42px] w-[42px] items-center justify-center rounded-[10px] text-[15px] font-bold tracking-wider text-white shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                {initials}
              </div>
            )}

            <p className="text-[11px] font-semibold tracking-[0.2em] text-slate-600 uppercase">
              {organizationName || 'Organization Name'}
            </p>

            <h3
              className={`font-serif-cert font-bold leading-tight text-slate-900 ${
                isPortrait ? 'mt-[10px] text-[40px]' : 'mt-[6px] text-[42px]'
              }`}
            >
              {heading || 'Certificate of Achievement'}
            </h3>

            <div className="my-[12px] flex items-center gap-[10px]">
              <span className="h-[1.5px] w-[68px]" style={{ backgroundColor: accentColor }} />
              <span className="h-[6px] w-[6px] rounded-full" style={{ backgroundColor: primaryColor }} />
              <span className="h-[1.5px] w-[68px]" style={{ backgroundColor: accentColor }} />
            </div>
          </div>

          {/* Middle Recipient & Achievement */}
          <div className="flex w-full flex-col items-center">
            <p className="font-serif-cert text-[18px] italic text-slate-500">
              This certificate is proudly presented to
            </p>

            <p
              className="font-serif-cert mt-[6px] max-w-full truncate font-bold leading-[1.08]"
              style={{ color: primaryColor, fontSize: `${nameSizePx + 6}px` }}
            >
              {recipientName || 'Recipient Full Name'}
            </p>

            <div className="my-[12px] h-px w-[400px] max-w-[75%] bg-slate-300" />

            <p className="mx-auto max-w-[82%] text-[14px] leading-[1.55] text-slate-600 line-clamp-3">
              {description || 'For completing all required coursework and demonstrating exceptional mastery.'}
            </p>

            <div className="mt-[18px]">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-400 uppercase">
                Program / Event
              </p>
              <p className="mt-[4px] text-[22px] font-bold leading-tight text-slate-900">
                {courseName || 'Course or Program Title'}
              </p>
              {eventName && (
                <p className="mt-[4px] text-[13px] text-slate-500">{eventName}</p>
              )}
            </div>
          </div>

          {/* Bottom Metadata, Signature & Seal */}
          <div className="flex w-full flex-col items-center">
            <p className="font-mono-data mb-[18px] text-[10.5px] text-slate-500">
              Completed {formatReadableDate(completionDate)} · Issued {formatReadableDate(issueDate)} · ID {certificateCode}
            </p>

            <div className="flex w-full items-end justify-between gap-[24px]">
              <div className="flex flex-1 flex-col items-center">
                <p
                  className="font-serif-cert mb-[4px] text-[24px] italic leading-none whitespace-nowrap"
                  style={{ color: primaryColor }}
                >
                  {signatoryName || 'Authorized Signatory'}
                </p>
                <div className="h-[1px] w-full max-w-[210px] bg-slate-500" />
                <p className="mt-[6px] text-[12px] font-semibold text-slate-900">
                  {signatoryName || 'Signatory Name'}
                </p>
                <p className="text-[10.5px] text-slate-500">
                  {designation || 'Designation'}
                </p>
              </div>

              <EmbossedSeal primary={primaryColor} accent={accentColor} />

              <div className="flex flex-1 flex-col items-center">
                <p className="font-mono-data mb-[8px] text-[12.5px] font-semibold text-slate-900">
                  {certificateCode || 'CERT-2026-0000'}
                </p>
                <div className="h-[1px] w-full max-w-[210px] bg-slate-500" />
                <p className="mt-[6px] text-[12px] font-semibold text-slate-900">
                  ID: {studentCode || 'STUDENT-ID'}
                </p>
                <p className="text-[10.5px] text-slate-500">
                  Digitally Issued & Verified
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
