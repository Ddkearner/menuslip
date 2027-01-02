import { GState, jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type {
  HeaderCustomButton,
  MenuSlipSubmission,
  PdfSocialHandle,
  PdfSocialPlatform,
} from '../types/menuslip';

const NON_LATIN_INDIA_RE = /[^\u0000-\u024F]/;

function hexToRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex.trim())) return fallback;
  const h = hex.trim().slice(1);
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
  ];
}

async function ensureRegionalFonts(): Promise<void> {
  if (typeof document === 'undefined') return;
  if (!document.head.querySelector('link[data-menuslip-devanagari="1"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap';
    link.setAttribute('data-menuslip-devanagari', '1');
    document.head.appendChild(link);
  }
  try {
    await Promise.race([
      document.fonts?.load('600 16px "Noto Sans Devanagari"'),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    // Fallback cleanly to OS regional fonts
  }
}

function drawSmartText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  opts: {
    fontSize?: number;
    bold?: boolean;
    color?: string;
    align?: 'left' | 'center' | 'right';
    maxWidthMm?: number;
    allowUnicode?: boolean;
  } = {}
): void {
  const clean = (text ?? '').toString();
  if (!clean) return;
  const fontSizePt = opts.fontSize ?? 10;
  const needsCanvasUnicode = Boolean(
    opts.allowUnicode && NON_LATIN_INDIA_RE.test(clean)
  );

  if (!needsCanvasUnicode) {
    doc.text(clean, x, y, opts.align ? { align: opts.align } : undefined);
    return;
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      doc.text(clean, x, y);
      return;
    }
    const pxPerPt = 3.5;
    const fontPx = Math.round(fontSizePt * pxPerPt);
    const weight = opts.bold ? '700' : '400';
    const fontStr = `${weight} ${fontPx}px "Noto Sans Devanagari", "Noto Sans Gujarati", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Bengali", "Noto Sans Kannada", "Nirmala UI", "Kohinoor Devanagari", system-ui, sans-serif`;
    ctx.font = fontStr;
    const measured = Math.ceil(ctx.measureText(clean).width);
    const maxPx = opts.maxWidthMm ? Math.round(opts.maxWidthMm * 9.8) : measured + 20;
    canvas.width = Math.max(20, Math.min(measured + 16, maxPx + 16));
    canvas.height = Math.round(fontPx * 1.45);
    ctx.font = fontStr;
    ctx.fillStyle = opts.color || '#111111';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, 2, canvas.height / 2, canvas.width - 4);
    const dataUrl = canvas.toDataURL('image/png');
    const widthMm = canvas.width / 9.8;
    const heightMm = canvas.height / 9.8;
    let drawX = x;
    if (opts.align === 'center') drawX = x - widthMm / 2;
    else if (opts.align === 'right') drawX = x - widthMm;
    doc.addImage(dataUrl, 'PNG', drawX, y - heightMm * 0.72, widthMm, heightMm);
  } catch {
    doc.text(clean, x, y);
  }
}

async function loadImageAsDataUrl(
  src: string,
  opts: { preservePng?: boolean; maxPx?: number; timeoutMs?: number } = {}
): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG'; width: number; height: number } | null> {
  if (!src) return null;
  const maxPx = opts.maxPx ?? 360;
  const preservePng = Boolean(opts.preservePng);
  const timeoutMs = opts.timeoutMs ?? 3500;

  const rasterize = (img: HTMLImageElement): { dataUrl: string; format: 'PNG' | 'JPEG'; width: number; height: number } | null => {
    try {
      const natW = img.naturalWidth || img.width || 300;
      const natH = img.naturalHeight || img.height || 300;
      const targetW = Math.min(natW, maxPx);
      const targetH = Math.max(1, Math.round((natH / Math.max(natW, 1)) * targetW));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      if (!preservePng) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const format = preservePng ? 'PNG' : 'JPEG';
      const dataUrl = preservePng
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', 0.9);
      return { dataUrl, format, width: targetW, height: targetH };
    } catch {
      return null;
    }
  };

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(rasterize(img));
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function generateQrDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  try {
    return await QRCode.toDataURL(url, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' },
    });
  } catch {
    return null;
  }
}

function cleanSocialHandle(urlOrHandle: string): string {
  const raw = (urlOrHandle || '').trim();
  if (!raw) return '';
  if (!/^https?:\/\//i.test(raw)) return raw;
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./i, '');
    const path = u.pathname.replace(/^\/+|\/+$/g, '');
    if (!path) return host;
    if (/youtube\.com|youtu\.be/i.test(host) || /instagram\.com|facebook\.com|fb\.com/i.test(host)) {
      return path.split('/')[0] || host;
    }
    return `${host}/${path}`.slice(0, 42);
  } catch {
    return raw.slice(0, 42);
  }
}

function resolvePdfSocialHandles(
  explicit: PdfSocialHandle[] | undefined,
  buttons: HeaderCustomButton[] | undefined
): PdfSocialHandle[] {
  if (explicit && explicit.length > 0) {
    return explicit.filter((s) => s.handle?.trim()).slice(0, 4);
  }
  const derived: PdfSocialHandle[] = [];
  for (const btn of buttons ?? []) {
    if (!btn.url?.trim()) continue;
    let platform: PdfSocialPlatform | null = null;
    if (btn.icon === 'instagram') platform = 'instagram';
    else if (btn.icon === 'facebook') platform = 'facebook';
    else if (btn.icon === 'youtube') platform = 'youtube';
    else if (btn.icon === 'globe') platform = 'website';
    if (!platform) continue;
    const handle = cleanSocialHandle(btn.url);
    if (handle) derived.push({ platform, handle });
    if (derived.length >= 4) break;
  }
  return derived;
}

function drawSocialBadge(doc: jsPDF, platform: PdfSocialPlatform, x: number, yCenter: number) {
  const s = 2.5;
  const topY = yCenter - s / 2;
  doc.setLineWidth(0.25);
  if (platform === 'instagram') {
    doc.setDrawColor(140, 35, 95);
    doc.roundedRect(x, topY, s, s, 0.5, 0.5, 'S');
    doc.circle(x + s / 2, yCenter, 0.55, 'S');
  } else if (platform === 'facebook') {
    doc.setFillColor(35, 85, 165);
    doc.roundedRect(x, topY, s, s, 0.4, 0.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.5);
    doc.setTextColor(255, 255, 255);
    doc.text('f', x + s / 2, yCenter + 0.65, { align: 'center' });
  } else if (platform === 'youtube') {
    doc.setFillColor(185, 28, 28);
    doc.roundedRect(x, topY + 0.25, s, s - 0.5, 0.4, 0.4, 'F');
    doc.setFillColor(255, 255, 255);
    doc.triangle(x + 0.9, yCenter - 0.5, x + 0.9, yCenter + 0.5, x + 1.9, yCenter, 'F');
  } else {
    doc.setDrawColor(40, 40, 40);
    doc.circle(x + s / 2, yCenter, s / 2, 'S');
  }
}

function drawVegSeal(doc: jsPDF, cx: number, cy: number) {
  doc.setDrawColor(22, 101, 52);
  doc.setLineWidth(0.45);
  doc.circle(cx, cy, 5.4, 'S');
  doc.setLineWidth(0.2);
  doc.circle(cx, cy, 4.3, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(22, 101, 52);
  doc.text('100%', cx, cy - 0.3, { align: 'center' });
  doc.setFontSize(4.1);
  doc.text('PURE VEG', cx, cy + 2.1, { align: 'center' });
}

function splitBrandTitleForHeader(brandName: string): { main: string; sub: string } {
  const upper = (brandName || '').trim().toUpperCase();
  if (!upper) return { main: '', sub: '' };
  const match = upper.match(
    /^(.+?)\s+(CATERERS|CATERING|HALWAI|CATERERS\s*&\s*HALWAI|TENT\s*HOUSE|DECORATORS|EVENTS)$/i
  );
  if (match && match[1].trim().length >= 3) {
    return { main: match[1].trim(), sub: match[2].trim() };
  }
  const words = upper.split(/\s+/);
  if (words.length >= 2 && upper.length > 13) {
    return { main: words[0], sub: words.slice(1).join(' ') };
  }
  return { main: upper, sub: '' };
}

function drawHugePageWatermark(
  doc: jsPDF,
  brandName: string,
  logoInfo: { dataUrl: string; format: 'PNG' | 'JPEG'; width: number; height: number } | null,
  opts: { scale?: 'md' | 'lg' | 'xl'; opacity?: number; fontFamily: 'helvetica' | 'times'; primaryRgb: [number, number, number] }
) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const opacity = opts.opacity ?? 0.085;
  const targetW = opts.scale === 'md' ? 72 : opts.scale === 'lg' ? 98 : 132;

  try {
    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity }));
    if (logoInfo) {
      let wmW = targetW;
      let wmH = wmW * (logoInfo.height / Math.max(logoInfo.width, 1));
      if (wmH > 145) {
        wmH = 145;
        wmW = wmH * (logoInfo.width / Math.max(logoInfo.height, 1));
      }
      const wmX = (w - wmW) / 2;
      const wmY = Math.max(66, (h + 46 - wmH) / 2);
      doc.addImage(logoInfo.dataUrl, logoInfo.format, wmX, wmY, wmW, wmH);
    } else {
      const { main, sub } = splitBrandTitleForHeader(brandName);
      doc.setFont(opts.fontFamily, 'bold');
      doc.setFontSize(sub ? 44 : 38);
      doc.setTextColor(opts.primaryRgb[0], opts.primaryRgb[1], opts.primaryRgb[2]);
      doc.text(main, w / 2, h / 2 + 8, { align: 'center', maxWidth: 180 });
      if (sub) {
        doc.setFontSize(22);
        doc.text(sub, w / 2, h / 2 + 20, { align: 'center', maxWidth: 180 });
      }
    }
    doc.restoreGraphicsState();
  } catch {
    // Ignore graphics-state fallback
  }
}

export async function generateBrandedMenuPdf(
  submission: MenuSlipSubmission
): Promise<void> {
  const hasHindiText =
    Boolean(submission.enableHindiPdf) ||
    NON_LATIN_INDIA_RE.test(JSON.stringify(submission));
  if (hasHindiText) {
    await ensureRegionalFonts();
  }

  const lh = submission.pdfLetterhead ?? {};
  const fontFamily: 'helvetica' | 'times' =
    lh.fontStyle === 'classic' ? 'times' : 'helvetica';
  const primaryRgb = hexToRgb(lh.brandPrimaryColor, [17, 17, 17]);
  const secondaryRgb = hexToRgb(lh.brandSecondaryColor, [55, 55, 55]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const rightX = pageWidth - marginX;
  const contentWidth = rightX - marginX;
  const bottomLimit = pageHeight - 16;

  const liveMenuUrl =
    lh.qrTargetUrl?.trim() ||
    (typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/${submission.slug}`
      : `https://menuslip.vercel.app/${submission.slug}`);

  const [logoInfo, qrDataUrl] = await Promise.all([
    submission.brandLogoUrl
      ? loadImageAsDataUrl(submission.brandLogoUrl, { preservePng: true, maxPx: 1000 })
      : Promise.resolve(null),
    lh.showQrCode === false ? Promise.resolve(null) : generateQrDataUrl(liveMenuUrl),
  ]);

  // Subtle HUGE Watermark on Page 1 (Zero outer box border!)
  drawHugePageWatermark(doc, submission.brandName, logoInfo, {
    scale: lh.watermarkScale ?? 'xl',
    opacity: lh.watermarkOpacity ?? 0.085,
    fontFamily,
    primaryRgb,
  });

  // ===== REAL WORD/PRINT-STYLE LETTERHEAD HEADER =====
  let topY = 11.5;

  if (lh.topBlessing?.trim()) {
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(70, 70, 70);
    drawSmartText(doc, lh.topBlessing.trim(), pageWidth / 2, 8.5, {
      fontSize: 7.5,
      color: '#464646',
      align: 'center',
      maxWidthMm: contentWidth,
      allowUnicode: hasHindiText,
    });
    topY = 13.5;
  }

  // Contacts split left & right
  const customContacts = (lh.contactLines ?? []).filter((l) => l.trim());
  const leftSplitCount = customContacts.length > 1 ? Math.ceil(customContacts.length / 2) : 0;
  const leftContacts = leftSplitCount > 0 ? customContacts.slice(0, leftSplitCount) : [];
  const rightContacts =
    leftSplitCount > 0
      ? customContacts.slice(leftSplitCount)
      : customContacts.length === 1
        ? customContacts
        : submission.displayPhone
          ? [`Ph: ${submission.displayPhone}`]
          : [];

  // LEFT COLUMN: Contacts + Optional 100% Veg Seal + FSSAI / MSME Licenses
  let leftY = topY;
  for (const line of leftContacts.slice(0, 3)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx < 28) {
      const namePart = line.slice(0, colonIdx).trim();
      const numPart = line.slice(colonIdx + 1).trim();
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(8);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(namePart, marginX, leftY);
      leftY += 3.5;
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(25, 25, 25);
      doc.text(numPart, marginX, leftY);
      leftY += 3.8;
    } else {
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(25, 25, 25);
      doc.text(line.slice(0, 36), marginX, leftY);
      leftY += 3.8;
    }
  }

  const showVegBadge = lh.showVegBadge ?? Boolean(submission.isPureVeg);
  if (showVegBadge) {
    const sealY = Math.max(leftY + 3.5, topY + 5);
    drawVegSeal(doc, marginX + 5.8, sealY);
    leftY = sealY + 7.2;
  }

  const creds = (submission.headerCredentials ?? []).slice(0, 3);
  if (creds.length > 0) {
    let credY = Math.max(leftY + 1, topY + (showVegBadge ? 14 : 2));
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(35, 35, 35);
    for (const c of creds) {
      const label = c.number ? `${c.label.toUpperCase()} - ${c.number}` : c.label;
      doc.text(label.slice(0, 48), marginX, credY);
      credY += 3.4;
    }
    leftY = credY;
  }

  // RIGHT COLUMN: Contact Phones + Scannable Live Menu QR + Social Media Handles
  let rightY = topY;
  for (const line of rightContacts.slice(0, 3)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx < 28) {
      const namePart = line.slice(0, colonIdx).trim();
      const numPart = line.slice(colonIdx + 1).trim();
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(8);
      doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
      doc.text(namePart, rightX, rightY, { align: 'right' });
      rightY += 3.5;
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(25, 25, 25);
      doc.text(numPart, rightX, rightY, { align: 'right' });
      rightY += 3.8;
    } else {
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(8);
      doc.setTextColor(25, 25, 25);
      doc.text(line.slice(0, 36), rightX, rightY, { align: 'right' });
      rightY += 4;
    }
  }

  if (qrDataUrl) {
    const qrSize = 17.5;
    const qrX = rightX - qrSize;
    const qrY = rightY - 1;
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    rightY = qrY + qrSize + 2.5;
    if (lh.qrCaption?.trim()) {
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(6.3);
      doc.setTextColor(80, 80, 80);
      doc.text(lh.qrCaption.trim(), rightX - qrSize / 2, rightY, { align: 'center' });
      rightY += 2.8;
    }
  }

  const socialHandles = resolvePdfSocialHandles(
    lh.socialHandles,
    submission.headerCustomButtons
  );
  if (socialHandles.length > 0) {
    rightY += 0.5;
    for (const sh of socialHandles) {
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(35, 35, 35);
      const handleTxt = sh.handle.slice(0, 28);
      const txtW = doc.getTextWidth(handleTxt);
      const iconX = rightX - txtW - 3.6;
      drawSocialBadge(doc, sh.platform, iconX, rightY - 0.9);
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(35, 35, 35);
      doc.text(handleTxt, rightX, rightY, { align: 'right' });
      rightY += 3.3;
    }
  }

  // CENTER HERO: Crisp Logo + Large Bold Brand Title + Tagline
  const { main: mainTitle, sub: subTitle } = splitBrandTitleForHeader(submission.brandName);
  const centerZoneLeft = marginX + (leftContacts.length > 0 || showVegBadge ? 34 : 0);
  const centerZoneRight = rightX - (qrDataUrl || socialHandles.length > 0 ? 36 : 26);
  const centerZoneMid = (centerZoneLeft + centerZoneRight) / 2;
  const centerAvailW = Math.max(76, centerZoneRight - centerZoneLeft);

  // Measure title font size cleanly so it stays huge and never clips
  let titlePt = mainTitle.length <= 11 ? 23 : mainTitle.length <= 16 ? 19.5 : 16.5;
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(titlePt);
  const logoH = logoInfo ? 17 : 0;
  const logoW = logoInfo
    ? Math.min(24, logoH * (logoInfo.width / Math.max(logoInfo.height, 1)))
    : 0;
  const logoGap = logoInfo ? 3.5 : 0;

  while (titlePt > 13 && doc.getTextWidth(mainTitle) + logoW + logoGap > centerAvailW) {
    titlePt -= 1;
    doc.setFontSize(titlePt);
  }
  const titleW = doc.getTextWidth(mainTitle);
  const lockupW = logoW + logoGap + titleW;
  const lockupStartX = centerZoneMid - lockupW / 2;

  let centerY = topY + 6.5;
  if (logoInfo) {
    try {
      doc.addImage(
        logoInfo.dataUrl,
        logoInfo.format,
        lockupStartX,
        topY - 0.5,
        logoW,
        logoH
      );
    } catch {
      // Ignore logo fallback
    }
  }

  const titleCenterX = logoInfo
    ? lockupStartX + logoW + logoGap + titleW / 2
    : centerZoneMid;

  if (mainTitle) {
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(titlePt);
    doc.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.text(mainTitle, titleCenterX, centerY, { align: 'center' });
    centerY += 5.4;
  }

  if (subTitle) {
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
    doc.text(subTitle, titleCenterX, centerY, { align: 'center' });
    centerY += 4.6;
  }

  if (submission.headerTagline) {
    doc.setFont(fontFamily, 'italic');
    doc.setFontSize(7.8);
    doc.setTextColor(85, 85, 85);
    doc.text(submission.headerTagline, centerZoneMid, centerY, {
      align: 'center',
      maxWidth: centerAvailW,
    });
    centerY += 4;
  }

  // Only show Office Address if explicitly configured; otherwise show city cleanly under title (never fake Office label)
  const explicitOfficeAddr = (lh.officeAddress ?? '').trim();
  if (!explicitOfficeAddr && submission.city?.trim()) {
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(70, 70, 70);
    doc.text(submission.city.trim(), centerZoneMid, centerY, {
      align: 'center',
      maxWidth: centerAvailW,
    });
    centerY += 4;
  }

  // Office Address Line anchored cleanly near bottom of letterhead block (only when set)
  const addressY = Math.max(leftY + 2, centerY + 2, rightY - 2.5, topY + 20);
  let headerBottomY = Math.max(leftY + 1, centerY + 1, rightY, topY + 18);

  if (explicitOfficeAddr) {
    const addrMaxW = socialHandles.length > 0 || qrDataUrl ? contentWidth - 46 : contentWidth;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(25, 25, 25);
    doc.text('Office : ', marginX, addressY);
    const prefixW = doc.getTextWidth('Office : ');
    doc.setFont(fontFamily, 'normal');
    const addrLines = doc.splitTextToSize(explicitOfficeAddr, Math.max(40, addrMaxW - prefixW));
    doc.text(addrLines[0] || explicitOfficeAddr, marginX + prefixW, addressY);
    if (addrLines[1]) {
      doc.text(addrLines[1], marginX + prefixW, addressY + 3.5);
      headerBottomY = Math.max(headerBottomY, addressY + 5);
    } else {
      headerBottomY = Math.max(headerBottomY, addressY + 2);
    }
  } else {
    headerBottomY += 1.5;
  }

  // Single crisp horizontal divider under Letterhead (NO boxy page border!)
  let y = headerBottomY + 1;
  doc.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.setLineWidth(0.65);
  doc.line(marginX, y, rightX, y);
  y += 5;

  // ===== REF NO. & DATE LINE (STATIONERY STYLE — omit Date when empty) =====
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 17, 17);
  doc.text(`Ref. No. : ${submission.code}`, marginX, y);
  if (submission.eventDate && submission.eventDate !== 'To be decided') {
    doc.text(`Date : ${submission.eventDate}`, rightX, y, { align: 'right' });
  }
  y += 3.2;

  // ===== CRISP NEUTRAL PARTY & EVENT DETAILS TABLE (ONLY REAL NON-EMPTY FIELDS) =====
  const customFields = submission.customFields ?? [];
  const partyNameField = customFields.find((f) =>
    /^(customer\s*name|party\s*name|name)$/i.test(f.label.trim())
  );
  const partyPhoneField = customFields.find((f) =>
    /(mobile|phone|whatsapp|contact|mob)/i.test(f.label.trim())
  );
  const otherCustomFields = customFields.filter(
    (f) => f !== partyNameField && f !== partyPhoneField
  );

  const summaryRows: Array<[string, string]> = [];
  if (partyNameField?.value?.trim()) {
    summaryRows.push(['Party Name', partyNameField.value.trim()]);
  }
  if (partyPhoneField?.value?.trim()) {
    summaryRows.push(['Party Mobile', partyPhoneField.value.trim()]);
  }
  if (submission.locality?.trim()) {
    summaryRows.push(['Venue / Address', submission.locality.trim()]);
  }
  if (submission.guestsText?.trim()) {
    summaryRows.push(['Guests', submission.guestsText.trim()]);
  }
  const cleanEventType =
    submission.eventType?.trim() && submission.eventType.trim() !== 'Catering Event'
      ? submission.eventType.trim()
      : '';
  if (cleanEventType) {
    summaryRows.push([
      'Occasion',
      `${cleanEventType}${submission.mealSlot ? ` (${submission.mealSlot})` : ''}`,
    ]);
  } else if (submission.mealSlot) {
    summaryRows.push(['Meal Slot', submission.mealSlot]);
  }
  if (submission.businessType !== 'tent-decor' && submission.dietLabel?.trim()) {
    summaryRows.push(['Diet Preference', submission.dietLabel.trim()]);
  }
  const cleanPkgName =
    submission.packageName?.trim() &&
    submission.packageName.trim() !== 'Custom Package' &&
    submission.packageName.trim() !== 'Bulk / Individual Order'
      ? submission.packageName.trim()
      : '';
  if (cleanPkgName) {
    summaryRows.push(['Package / Plan', cleanPkgName]);
  }
  const cleanEstimate =
    submission.estimateText?.trim() &&
    submission.estimateText.trim() !== 'Rate on Request' &&
    submission.estimateText.trim() !== 'Custom quote'
      ? submission.estimateText.trim()
      : '';
  if (cleanEstimate) {
    summaryRows.push(['Estimate', cleanEstimate]);
  }
  if (submission.eventDays && submission.eventDays > 1) {
    summaryRows.push(['Duration', `${submission.eventDays} Days`]);
  }
  if (submission.selectedThemeSwatch?.trim()) {
    summaryRows.push(['Colour / Theme', submission.selectedThemeSwatch.trim()]);
  }
  for (const cf of otherCustomFields) {
    if (cf.value?.trim()) {
      summaryRows.push([cf.label, cf.value.trim()]);
    }
  }

  if (summaryRows.length > 0) {
    const rowH = 6;
    const totalRows = Math.ceil(summaryRows.length / 2);
    const tableH = totalRows * rowH;
    const halfW = contentWidth / 2;

    doc.setDrawColor(204, 204, 204);
    doc.setLineWidth(0.22);
    doc.rect(marginX, y, contentWidth, tableH);
    if (summaryRows.length > 1) {
      doc.line(marginX + halfW, y, marginX + halfW, y + tableH);
    }
    for (let r = 1; r < totalRows; r++) {
      doc.line(marginX, y + r * rowH, rightX, y + r * rowH);
    }

    summaryRows.forEach(([lbl, val], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellX = marginX + col * halfW + 2.5;
      const cellY = y + row * rowH + 4.1;

      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(75, 75, 75);
      const labelStr = `${lbl}:`;
      doc.text(labelStr, cellX, cellY);
      const labelW = doc.getTextWidth(labelStr) + 2;

      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(17, 17, 17);
      const maxValW = (summaryRows.length === 1 ? contentWidth : halfW) - labelW - 4.5;
      const clippedVal = doc.splitTextToSize(val, maxValW)[0] || val;
      drawSmartText(doc, clippedVal, cellX + labelW, cellY, {
        fontSize: 8.8,
        bold: false,
        color: '#111111',
        maxWidthMm: maxValW,
        allowUnicode: hasHindiText,
      });
    });

    y += tableH + 6;
  } else {
    y += 3;
  }

  const addNewPage = () => {
    doc.addPage();
    drawHugePageWatermark(doc, submission.brandName, logoInfo, {
      scale: lh.watermarkScale ?? 'xl',
      opacity: lh.watermarkOpacity ?? 0.085,
      fontFamily,
      primaryRgb,
    });
    const ny = 13;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(65, 65, 65);
    doc.text(submission.brandName.toUpperCase(), marginX, ny);
    doc.text(`Ref. No. : ${submission.code}`, rightX, ny, { align: 'right' });
    doc.setDrawColor(204, 204, 204);
    doc.setLineWidth(0.25);
    doc.line(marginX, ny + 2, rightX, ny + 2);
    return ny + 7;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm <= bottomLimit) return;
    y = addNewPage();
  };

  // Extra Functions (legacy multi-session)
  if (submission.extraFunctions.length > 0) {
    ensureSpace(14);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(10);
    doc.setTextColor(17, 17, 17);
    doc.text('Additional Functions', marginX, y);
    y += 4.5;
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(40, 40, 40);
    for (const fnLine of submission.extraFunctions) {
      ensureSpace(5);
      doc.text(`• ${fnLine}`, marginX + 2, y);
      y += 4.6;
    }
    y += 3;
  }

  // Preload optional dish/item images in parallel
  const dishImagesMap = new Map<string, string>();
  const imageJobs: Array<Promise<void>> = [];
  const queueImg = (url?: string) => {
    if (!url || dishImagesMap.has(url)) return;
    imageJobs.push(
      loadImageAsDataUrl(url, { preservePng: false, maxPx: 360, timeoutMs: 2500 }).then((res) => {
        if (res) dishImagesMap.set(url, res.dataUrl);
      })
    );
  };
  for (const cat of submission.categories) {
    cat.dishes.forEach((d) => queueImg(d.imageUrl));
  }
  for (const fn of submission.functionPlans ?? []) {
    fn.categories.forEach((c) => c.dishes.forEach((d) => queueImg(d.imageUrl)));
    fn.bulkItems.forEach((b) => queueImg(b.imageUrl));
  }
  submission.bulkItems.forEach((b) => queueImg(b.imageUrl));
  if (imageJobs.length > 0) {
    await Promise.all(imageJobs);
  }

  // ===== 2-COLUMN BALANCED WORD-STYLE CATEGORY GRID (PURE BLACK INK & NEUTRAL GRAY) =====
  const colGap = 8;
  const colW = (contentWidth - colGap) / 2;
  const colX = [marginX, marginX + colW + colGap];

  const renderCategoryGrid = (cats: MenuSlipSubmission['categories']) => {
    if (cats.length === 0) return;
    let colY: [number, number] = [y, y];

    for (const cat of cats) {
      const hasThumb = cat.dishes.some((d) => d.imageUrl && dishImagesMap.has(d.imageUrl));
      const itemH = hasThumb ? 10.5 : 4.6;
      const blockH = 7.2 + cat.dishes.length * itemH + 3.2;

      let targetCol: 0 | 1 = colY[0] <= colY[1] ? 0 : 1;
      if (colY[targetCol] + Math.min(blockH, 24) > bottomLimit) {
        const otherCol: 0 | 1 = targetCol === 0 ? 1 : 0;
        if (colY[otherCol] + Math.min(blockH, 24) <= bottomLimit) {
          targetCol = otherCol;
        } else {
          const nextPageY = addNewPage();
          colY = [nextPageY, nextPageY];
          targetCol = 0;
        }
      }

      const x = colX[targetCol];
      let cy = colY[targetCol];

      // Crisp clean Word-style category heading with subtle neutral tint + sharp dark bottom rule
      doc.setFillColor(245, 245, 245);
      doc.rect(x, cy - 3.6, colW, 5.2, 'F');
      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.3);
      doc.line(x, cy + 1.6, x + colW, cy + 1.6);

      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 17, 17);
      drawSmartText(doc, cat.label, x + 1.5, cy, {
        fontSize: 9.5,
        bold: true,
        color: '#111111',
        maxWidthMm: colW - 3,
        allowUnicode: hasHindiText,
      });
      cy += 5.4;

      for (const dish of cat.dishes) {
        const thumbData = dish.imageUrl ? dishImagesMap.get(dish.imageUrl) : undefined;
        const rowHeight = thumbData ? 10.5 : 4.6;
        if (cy + rowHeight > bottomLimit) {
          const nextPageY = addNewPage();
          colY = [nextPageY, nextPageY];
          cy = nextPageY;
        }

        let textX = x + 1.5;
        if (thumbData) {
          try {
            doc.addImage(thumbData, 'JPEG', x + 1.2, cy - 3.2, 8.2, 8.2);
            textX = x + 11;
          } catch {
            // Ignore broken image
          }
        }

        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9);
        doc.setTextColor(17, 17, 17);
        const dietTag =
          dish.diet === 'non-veg' ? ' [Non-Veg]' : dish.diet === 'egg' ? ' [Egg]' : '';
        const textMaxW = colW - (textX - x) - 1;
        drawSmartText(doc, `• ${dish.name}${dietTag}`, textX, cy + (thumbData ? 1.5 : 0), {
          fontSize: 9,
          color: '#111111',
          maxWidthMm: textMaxW,
          allowUnicode: hasHindiText,
        });
        cy += rowHeight;
      }

      colY[targetCol] = cy + 3;
    }

    y = Math.max(colY[0], colY[1]) + 2;
  };

  if (submission.functionPlans && submission.functionPlans.length > 0) {
    for (const fn of submission.functionPlans) {
      ensureSpace(18);
      // Clean light neutral function banner (NO dark navy slab)
      doc.setFillColor(238, 238, 238);
      doc.setDrawColor(175, 175, 175);
      doc.setLineWidth(0.25);
      doc.rect(marginX, y - 4, contentWidth, 6.4, 'FD');

      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 17, 17);
      const headerLine = `${fn.label.toUpperCase()}${fn.date ? ` · ${fn.date}` : ''}${fn.mealSlot ? ` (${fn.mealSlot})` : ''} · ${fn.guests} Guests${fn.packageName ? ` · ${fn.packageName}` : ''}${fn.estimateText ? ` — ${fn.estimateText}` : ''}`;
      drawSmartText(doc, headerLine, marginX + 2.5, y + 0.3, {
        fontSize: 9.2,
        bold: true,
        color: '#111111',
        maxWidthMm: contentWidth - 5,
        allowUnicode: hasHindiText,
      });
      y += 7.2;
      renderCategoryGrid(fn.categories);
      for (const bItem of fn.bulkItems) {
        ensureSpace(5);
        doc.setFont(fontFamily, 'normal');
        doc.setFontSize(9);
        doc.setTextColor(17, 17, 17);
        drawSmartText(doc, `• ${bItem.label} — ${bItem.quantityText}`, marginX + 2, y, {
          fontSize: 9,
          color: '#111111',
          maxWidthMm: contentWidth - 4,
          allowUnicode: hasHindiText,
        });
        y += 4.8;
      }
      y += 2;
    }
  } else {
    renderCategoryGrid(submission.categories);
  }

  // Bulk Items (when not already rendered inside functionPlans)
  if (
    submission.bulkItems.length > 0 &&
    !(submission.functionPlans && submission.functionPlans.length > 0)
  ) {
    ensureSpace(14);
    doc.setFillColor(245, 245, 245);
    doc.rect(marginX, y - 3.6, contentWidth, 5.4, 'F');
    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.3);
    doc.line(marginX, y + 1.8, rightX, y + 1.8);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(17, 17, 17);
    doc.text('Selected Items & Quantities', marginX + 2, y);
    y += 5.6;

    for (const item of submission.bulkItems) {
      const thumbData = item.imageUrl ? dishImagesMap.get(item.imageUrl) : undefined;
      const rowHeight = thumbData ? 10.5 : 4.8;
      ensureSpace(rowHeight + 1);
      let textX = marginX + 2;
      if (thumbData) {
        try {
          doc.addImage(thumbData, 'JPEG', marginX + 1.5, y - 3.2, 8.2, 8.2);
          textX = marginX + 11.5;
        } catch {
          // Ignore broken image
        }
      }
      doc.setFont(fontFamily, 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(17, 17, 17);
      drawSmartText(
        doc,
        `• ${item.label} — ${item.quantityText}`,
        textX,
        y + (thumbData ? 1.5 : 0),
        {
          fontSize: 9.2,
          color: '#111111',
          maxWidthMm: contentWidth - (textX - marginX),
          allowUnicode: hasHindiText,
        }
      );
      y += rowHeight;
    }
    y += 3;
  }

  // Add-Ons
  if (submission.addOns.length > 0) {
    ensureSpace(12);
    doc.setFillColor(245, 245, 245);
    doc.rect(marginX, y - 3.6, contentWidth, 5.2, 'F');
    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.3);
    doc.line(marginX, y + 1.6, rightX, y + 1.6);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    doc.text('Add-Ons & Live Counters', marginX + 2, y);
    y += 5.5;

    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(17, 17, 17);
    for (const ao of submission.addOns) {
      ensureSpace(5);
      doc.text(`• ${ao}`, marginX + 2, y);
      y += 4.8;
    }
    y += 2.5;
  }

  // Booking Terms
  if (
    submission.bookingTerms &&
    (submission.bookingTerms.included || submission.bookingTerms.excluded)
  ) {
    ensureSpace(12);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    doc.text('Booking Terms', marginX, y);
    y += 4.5;
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(45, 45, 45);
    if (submission.bookingTerms.included) {
      drawSmartText(doc, `Included: ${submission.bookingTerms.included}`, marginX + 2, y, {
        fontSize: 8.8,
        color: '#2D2D2D',
        maxWidthMm: contentWidth - 4,
        allowUnicode: hasHindiText,
      });
      y += 4.5;
    }
    if (submission.bookingTerms.excluded) {
      drawSmartText(
        doc,
        `Extra / Excluded: ${submission.bookingTerms.excluded}`,
        marginX + 2,
        y,
        {
          fontSize: 8.8,
          color: '#2D2D2D',
          maxWidthMm: contentWidth - 4,
          allowUnicode: hasHindiText,
        }
      );
      y += 4.5;
    }
    y += 2;
  }

  // Notes / Custom Dish
  if (submission.customDishRequest || submission.notes) {
    ensureSpace(12);
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    doc.text('Special Requests & Notes', marginX, y);
    y += 4.5;
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(45, 45, 45);
    if (submission.customDishRequest) {
      const lines = doc.splitTextToSize(
        `Custom Dish: ${submission.customDishRequest}`,
        contentWidth
      );
      for (const l of lines) {
        ensureSpace(4.5);
        doc.text(l, marginX + 2, y);
        y += 4.5;
      }
    }
    if (submission.notes) {
      const lines = doc.splitTextToSize(`Notes: ${submission.notes}`, contentWidth);
      for (const l of lines) {
        ensureSpace(4.5);
        doc.text(l, marginX + 2, y);
        y += 4.5;
      }
    }
  }

  // Disclaimer & Page Numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 13.5, rightX, pageHeight - 13.5);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(95, 95, 95);
    if (submission.disclaimer && p === totalPages) {
      const discLines = doc.splitTextToSize(submission.disclaimer, contentWidth - 24);
      doc.text(discLines[0] || '', marginX, pageHeight - 9.2);
    }
    doc.text(`Page ${p} of ${totalPages}`, rightX, pageHeight - 9.2, {
      align: 'right',
    });
  }

  const safeFile = `${submission.slug}-${submission.code}.pdf`.replace(
    /[^a-z0-9\-_.]/gi,
    '-'
  );
  doc.save(safeFile);
}
