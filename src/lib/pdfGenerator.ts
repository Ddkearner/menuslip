import { jsPDF } from 'jspdf';
import type { MenuSlipSubmission } from '../types/menuslip';

const NON_LATIN_INDIA_RE = /[^\u0000-\u024F]/;

async function ensureRegionalFonts(): Promise<void> {
  if (typeof document === 'undefined') return;
  if (!document.head.querySelector('link[data-menuslip-devanagari="1"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap';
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
    const pxPerPt = 3.2;
    const fontPx = Math.round(fontSizePt * pxPerPt);
    const weight = opts.bold ? '700' : '400';
    const fontStr = `${weight} ${fontPx}px "Noto Sans Devanagari", "Noto Sans Gujarati", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Bengali", "Noto Sans Kannada", "Nirmala UI", "Kohinoor Devanagari", system-ui, sans-serif`;
    ctx.font = fontStr;
    const measured = Math.ceil(ctx.measureText(clean).width);
    const maxPx = opts.maxWidthMm ? Math.round(opts.maxWidthMm * 9) : measured + 20;
    canvas.width = Math.max(20, Math.min(measured + 16, maxPx + 16));
    canvas.height = Math.round(fontPx * 1.45);
    ctx.font = fontStr;
    ctx.fillStyle = opts.color || '#1E293B';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, 2, canvas.height / 2, canvas.width - 4);
    const dataUrl = canvas.toDataURL('image/png');
    const widthMm = canvas.width / 9;
    const heightMm = canvas.height / 9;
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
  timeoutMs = 3500
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!src) return null;
  if (src.startsWith('data:image/')) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(img.width || 240, 400);
          canvas.height = Math.round(
            ((img.height || 240) / Math.max(img.width || 240, 1)) * canvas.width
          );
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: src, width: img.width, height: img.height });
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.86),
            width: canvas.width,
            height: canvas.height,
          });
        } catch {
          resolve({ dataUrl: src, width: img.width, height: img.height });
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(img.width || 200, 400);
        canvas.height = Math.round(
          ((img.height || 200) / Math.max(img.width || 200, 1)) * canvas.width
        );
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawPageFrame(doc: jsPDF) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.5);
  doc.rect(8, 8, w - 16, h - 16);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.rect(10, 10, w - 20, h - 20);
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

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 20;

  drawPageFrame(doc);

  let y = 16;

  // Top-right phone & code
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  if (submission.displayPhone) {
    doc.text(`Ph: ${submission.displayPhone}`, pageWidth - 14, y, { align: 'right' });
  }
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Code: ${submission.code}`, pageWidth - 14, y + 4.5, { align: 'right' });

  // Top-center Logo
  const logoInfo = submission.brandLogoUrl
    ? await loadImageAsDataUrl(submission.brandLogoUrl)
    : null;

  if (logoInfo) {
    const logoH = 15;
    const ratio = logoInfo.width / Math.max(logoInfo.height, 1);
    const logoW = Math.min(34, logoH * ratio);
    try {
      doc.addImage(logoInfo.dataUrl, 'PNG', (pageWidth - logoW) / 2, y - 2, logoW, logoH);
      y += logoH + 3;
    } catch {
      y += 2;
    }
  } else {
    y += 3;
  }

  // Brand Name & City
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(submission.brandName.toUpperCase(), pageWidth / 2, y + 3, { align: 'center' });
  y += 7.5;

  if (submission.city) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(submission.city, pageWidth / 2, y, { align: 'center' });
    y += 4.5;
  }

  if (submission.headerTagline) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(submission.headerTagline, pageWidth / 2, y, { align: 'center' });
    y += 4.5;
  }

  // Divider
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5;

  // Event Summary Box
  const summaryRows: Array<[string, string]> = [
    ['Occasion', submission.eventType],
    [
      'Date & Meal',
      `${submission.eventDate}${submission.mealSlot ? ` (${submission.mealSlot})` : ''}`,
    ],
    ['Guests', submission.guestsText],
    ...(submission.businessType !== 'tent-decor'
      ? [['Diet Preference', submission.dietLabel] as [string, string]]
      : []),
    ['Package / Mode', submission.packageName],
    ['Estimate', submission.estimateText],
  ];
  if (submission.eventDays && submission.eventDays > 1) {
    summaryRows.push(['Duration', `${submission.eventDays} Days`]);
  }
  if (submission.selectedThemeSwatch) {
    summaryRows.push(['Colour / Theme', submission.selectedThemeSwatch]);
  }
  if (submission.locality) {
    summaryRows.splice(2, 0, ['Venue / Location', submission.locality]);
  }
  for (const cf of submission.customFields ?? []) {
    summaryRows.push([cf.label, cf.value]);
  }

  const boxHeight = Math.ceil(summaryRows.length / 2) * 10 + 5;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, 'FD');

  const colWidth = contentWidth / 2 - 4;
  summaryRows.forEach(([lbl, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cellX = marginX + 4 + col * (colWidth + 4);
    const cellY = y + 6 + row * 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(lbl.toUpperCase(), cellX, cellY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const clippedVal = doc.splitTextToSize(val || '-', colWidth)[0] || '-';
    drawSmartText(doc, clippedVal, cellX, cellY + 4, {
      fontSize: 9.5,
      bold: true,
      color: '#0F172A',
      maxWidthMm: colWidth,
      allowUnicode: hasHindiText,
    });
  });

  y += boxHeight + 7;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm <= bottomLimit) return;
    doc.addPage();
    drawPageFrame(doc);
    y = 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`${submission.brandName} · Menu Code: ${submission.code}`, marginX, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 2.5, pageWidth - marginX, y + 2.5);
    y += 9;
  };

  // Extra Functions (if multi-session)
  if (submission.extraFunctions.length > 0) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Additional Functions', marginX, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    for (const fnLine of submission.extraFunctions) {
      ensureSpace(6);
      doc.text(`• ${fnLine}`, marginX + 2, y);
      y += 5;
    }
    y += 3;
  }

  // Preload optional dish images cleanly (in parallel, safe timeout)
  const dishImagesMap = new Map<string, string>();
  const imageJobs: Array<Promise<void>> = [];
  for (const cat of submission.categories) {
    for (const dish of cat.dishes) {
      if (dish.imageUrl && !dishImagesMap.has(dish.imageUrl)) {
        const url = dish.imageUrl;
        imageJobs.push(
          loadImageAsDataUrl(url, 2500).then((res) => {
            if (res) dishImagesMap.set(url, res.dataUrl);
          })
        );
      }
    }
  }
  for (const fn of submission.functionPlans ?? []) {
    for (const cat of fn.categories) {
      for (const dish of cat.dishes) {
        if (dish.imageUrl && !dishImagesMap.has(dish.imageUrl)) {
          const url = dish.imageUrl;
          imageJobs.push(
            loadImageAsDataUrl(url, 2500).then((res) => {
              if (res) dishImagesMap.set(url, res.dataUrl);
            })
          );
        }
      }
    }
    for (const bItem of fn.bulkItems) {
      if (bItem.imageUrl && !dishImagesMap.has(bItem.imageUrl)) {
        const url = bItem.imageUrl;
        imageJobs.push(
          loadImageAsDataUrl(url, 2500).then((res) => {
            if (res) dishImagesMap.set(url, res.dataUrl);
          })
        );
      }
    }
  }
  for (const bItem of submission.bulkItems) {
    if (bItem.imageUrl && !dishImagesMap.has(bItem.imageUrl)) {
      const url = bItem.imageUrl;
      imageJobs.push(
        loadImageAsDataUrl(url, 2500).then((res) => {
          if (res) dishImagesMap.set(url, res.dataUrl);
        })
      );
    }
  }
  if (imageJobs.length > 0) {
    await Promise.all(imageJobs);
  }

  const renderCategoryList = (cats: MenuSlipSubmission['categories']) => {
    for (const cat of cats) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      drawSmartText(doc, cat.label, marginX, y, {
        fontSize: 12,
        bold: true,
        color: '#0F172A',
        maxWidthMm: contentWidth,
        allowUnicode: hasHindiText,
      });
      const titleWidth = Math.min(contentWidth, Math.max(24, doc.getTextWidth(cat.label)));
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.35);
      doc.line(marginX, y + 1.2, marginX + titleWidth, y + 1.2);
      y += 6.5;

      for (const dish of cat.dishes) {
        const thumbData = dish.imageUrl ? dishImagesMap.get(dish.imageUrl) : undefined;
        const rowHeight = thumbData ? 12 : 5.6;
        ensureSpace(rowHeight + 1);

        let textX = marginX + 3;
        if (thumbData) {
          try {
            doc.addImage(thumbData, 'JPEG', marginX + 2, y - 3.5, 9.5, 9.5);
            textX = marginX + 14;
          } catch {
            // Ignore broken image
          }
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        const dietTag =
          dish.diet === 'non-veg' ? ' [Non-Veg]' : dish.diet === 'egg' ? ' [Egg]' : '';
        drawSmartText(doc, `• ${dish.name}${dietTag}`, textX, y + (thumbData ? 2 : 0), {
          fontSize: 10,
          color: '#1E293B',
          maxWidthMm: contentWidth - (textX - marginX),
          allowUnicode: hasHindiText,
        });
        y += rowHeight;
      }

      y += 3.5;
    }
  };

  if (submission.functionPlans && submission.functionPlans.length > 1) {
    for (const fn of submission.functionPlans) {
      ensureSpace(16);
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(marginX, y - 4, contentWidth, 8, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      const headerLine = `${fn.label}${fn.date ? ` · ${fn.date}` : ''}${fn.mealSlot ? ` (${fn.mealSlot})` : ''} · ${fn.guests} Guests${fn.estimateText ? ` — ${fn.estimateText}` : ''}`;
      drawSmartText(doc, headerLine, marginX + 2.5, y + 1.2, {
        fontSize: 10.5,
        bold: true,
        color: '#0F172A',
        maxWidthMm: contentWidth - 5,
        allowUnicode: hasHindiText,
      });
      y += 9;
      renderCategoryList(fn.categories);
      for (const bItem of fn.bulkItems) {
        ensureSpace(6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 41, 59);
        drawSmartText(doc, `• ${bItem.label} — ${bItem.quantityText}`, marginX + 3, y, {
          fontSize: 9.5,
          color: '#1E293B',
          maxWidthMm: contentWidth - 4,
          allowUnicode: hasHindiText,
        });
        y += 5.5;
      }
      y += 3;
    }
  } else {
    renderCategoryList(submission.categories);
  }

  // Bulk Items (when not already rendered inside functionPlans)
  if (submission.bulkItems.length > 0 && !(submission.functionPlans && submission.functionPlans.length > 1)) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Bulk / Individual Items', marginX, y);
    doc.line(marginX, y + 1.2, marginX + doc.getTextWidth('Bulk / Individual Items'), y + 1.2);
    y += 6.5;

    for (const item of submission.bulkItems) {
      const thumbData = item.imageUrl ? dishImagesMap.get(item.imageUrl) : undefined;
      const rowHeight = thumbData ? 12 : 5.6;
      ensureSpace(rowHeight + 1);
      let textX = marginX + 3;
      if (thumbData) {
        try {
          doc.addImage(thumbData, 'JPEG', marginX + 2, y - 3.5, 9.5, 9.5);
          textX = marginX + 14;
        } catch {
          // Ignore broken image
        }
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      drawSmartText(doc, `• ${item.label} — ${item.quantityText}`, textX, y + (thumbData ? 2 : 0), {
        fontSize: 10,
        color: '#1E293B',
        maxWidthMm: contentWidth - (textX - marginX),
        allowUnicode: hasHindiText,
      });
      y += rowHeight;
    }
    y += 3.5;
  }

  // Add-Ons
  if (submission.addOns.length > 0) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Add-Ons & Live Counters', marginX, y);
    doc.line(marginX, y + 1.2, marginX + doc.getTextWidth('Add-Ons & Live Counters'), y + 1.2);
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    for (const ao of submission.addOns) {
      ensureSpace(6);
      doc.text(`• ${ao}`, marginX + 3, y);
      y += 5.6;
    }
    y += 3.5;
  }

  // Booking Terms (Included vs Extra)
  if (submission.bookingTerms && (submission.bookingTerms.included || submission.bookingTerms.excluded)) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Booking Terms', marginX, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    if (submission.bookingTerms.included) {
      drawSmartText(doc, `Included: ${submission.bookingTerms.included}`, marginX + 2, y, {
        fontSize: 9.5,
        color: '#334155',
        maxWidthMm: contentWidth - 4,
        allowUnicode: hasHindiText,
      });
      y += 5;
    }
    if (submission.bookingTerms.excluded) {
      drawSmartText(doc, `Extra / Excluded: ${submission.bookingTerms.excluded}`, marginX + 2, y, {
        fontSize: 9.5,
        color: '#334155',
        maxWidthMm: contentWidth - 4,
        allowUnicode: hasHindiText,
      });
      y += 5;
    }
    y += 2;
  }

  // Notes / Custom Dish
  if (submission.customDishRequest || submission.notes) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Special Requests & Notes', marginX, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    if (submission.customDishRequest) {
      const lines = doc.splitTextToSize(`Custom Dish: ${submission.customDishRequest}`, contentWidth);
      for (const l of lines) {
        ensureSpace(5);
        doc.text(l, marginX + 2, y);
        y += 4.8;
      }
    }
    if (submission.notes) {
      const lines = doc.splitTextToSize(`Notes: ${submission.notes}`, contentWidth);
      for (const l of lines) {
        ensureSpace(5);
        doc.text(l, marginX + 2, y);
        y += 4.8;
      }
    }
  }

  // Disclaimer & Page Numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    if (submission.disclaimer && p === totalPages) {
      const discLines = doc.splitTextToSize(submission.disclaimer, contentWidth - 20);
      doc.text(discLines[0] || '', marginX, pageHeight - 13);
    }
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 13, { align: 'right' });
  }

  const safeFile = `${submission.slug}-${submission.code}.pdf`.replace(/[^a-z0-9\-_.]/gi, '-');
  doc.save(safeFile);
}
