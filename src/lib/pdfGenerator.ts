import { GState, jsPDF } from 'jspdf';
import type { MenuSlipSubmission } from '../types/menuslip';

const NON_LATIN_INDIA_RE = /[^\u0000-\u024F]/;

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

function drawLetterheadFrameAndWatermark(
  doc: jsPDF,
  brandName: string,
  logoInfo: { dataUrl: string; width: number; height: number } | null
) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  // Subtle center letterhead watermark
  try {
    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity: 0.055 }));
    if (logoInfo) {
      const wmW = 68;
      const wmH = wmW * (logoInfo.height / Math.max(logoInfo.width, 1));
      doc.addImage(
        logoInfo.dataUrl,
        'PNG',
        (w - wmW) / 2,
        (h - wmH) / 2,
        wmW,
        wmH
      );
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(28);
      doc.setTextColor(15, 23, 42);
      doc.text(brandName.toUpperCase(), w / 2, h / 2, {
        align: 'center',
        angle: 28,
      });
    }
    doc.restoreGraphicsState();
  } catch {
    // Ignore graphics-state fallback
  }

  // Crisp classic A4 double border
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.55);
  doc.rect(7.5, 7.5, w - 15, h - 15);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.2);
  doc.rect(9.2, 9.2, w - 18.4, h - 18.4);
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
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 17;

  const logoInfo = submission.brandLogoUrl
    ? await loadImageAsDataUrl(submission.brandLogoUrl)
    : null;

  drawLetterheadFrameAndWatermark(doc, submission.brandName, logoInfo);

  // ===== CLASSIC A4 LETTERHEAD HEADER =====
  let topY = 15;
  const rightX = pageWidth - marginX;

  // Left: Logo (if available) + Credentials (FSSAI / MSME)
  let leftBottomY = topY;
  if (logoInfo) {
    const logoH = 14;
    const ratio = logoInfo.width / Math.max(logoInfo.height, 1);
    const logoW = Math.min(28, logoH * ratio);
    try {
      doc.addImage(logoInfo.dataUrl, 'PNG', marginX, topY - 2, logoW, logoH);
      leftBottomY = topY + logoH + 1;
    } catch {
      leftBottomY = topY;
    }
  }

  const creds = (submission.headerCredentials ?? []).slice(0, 3);
  if (creds.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    let cy = leftBottomY + 2;
    for (const c of creds) {
      const line = c.number ? `${c.label}: ${c.number}` : c.label;
      doc.text(line.slice(0, 42), marginX, cy);
      cy += 3.4;
    }
    leftBottomY = cy;
  }

  // Right: Ref No / Code, Date, Phone
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Ref. No.: ${submission.code}`, rightX, topY, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  let rightBottomY = topY + 4;
  if (submission.eventDate && submission.eventDate !== 'To be decided') {
    doc.text(`Event Date: ${submission.eventDate}`, rightX, rightBottomY, {
      align: 'right',
    });
    rightBottomY += 4;
  }
  if (submission.displayPhone) {
    doc.text(`Ph: ${submission.displayPhone}`, rightX, rightBottomY, {
      align: 'right',
    });
    rightBottomY += 4;
  }

  // Center: Brand Name, City, Tagline
  let centerY = topY + 3.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18.5);
  doc.setTextColor(15, 23, 42);
  const centerMaxW = contentWidth - 70;
  doc.text(submission.brandName.toUpperCase(), pageWidth / 2, centerY, {
    align: 'center',
    maxWidth: centerMaxW,
  });
  centerY += 6;

  if (submission.city) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(submission.city, pageWidth / 2, centerY, {
      align: 'center',
      maxWidth: centerMaxW,
    });
    centerY += 4.2;
  }

  if (submission.headerTagline) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.3);
    doc.setTextColor(100, 116, 139);
    doc.text(submission.headerTagline, pageWidth / 2, centerY, {
      align: 'center',
      maxWidth: centerMaxW,
    });
    centerY += 4;
  }

  let y = Math.max(leftBottomY, rightBottomY, centerY) + 1.5;

  // Classic double letterhead rule
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, rightX, y);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.2);
  doc.line(marginX, y + 1.1, rightX, y + 1.1);
  y += 5;

  // ===== PARTY & EVENT DETAILS TABLE (CRISP WORD-STYLE GRID) =====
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
  if (partyNameField?.value) {
    summaryRows.push(['Party Name', partyNameField.value]);
  }
  if (partyPhoneField?.value) {
    summaryRows.push(['Party Mobile', partyPhoneField.value]);
  }
  summaryRows.push(['Occasion', submission.eventType]);
  summaryRows.push([
    'Date & Meal',
    `${submission.eventDate}${submission.mealSlot ? ` (${submission.mealSlot})` : ''}`,
  ]);
  if (submission.locality) {
    summaryRows.push(['Venue / Address', submission.locality]);
  }
  summaryRows.push(['Guests', submission.guestsText]);
  if (submission.businessType !== 'tent-decor') {
    summaryRows.push(['Diet Preference', submission.dietLabel]);
  }
  summaryRows.push(['Package / Plan', submission.packageName]);
  summaryRows.push(['Estimate', submission.estimateText]);
  if (submission.eventDays && submission.eventDays > 1) {
    summaryRows.push(['Duration', `${submission.eventDays} Days`]);
  }
  if (submission.selectedThemeSwatch) {
    summaryRows.push(['Colour / Theme', submission.selectedThemeSwatch]);
  }
  for (const cf of otherCustomFields) {
    summaryRows.push([cf.label, cf.value]);
  }

  const rowH = 6.2;
  const totalRows = Math.ceil(summaryRows.length / 2);
  const tableH = totalRows * rowH;
  const halfW = contentWidth / 2;

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(marginX, y, contentWidth, tableH);
  doc.line(marginX + halfW, y, marginX + halfW, y + tableH);

  for (let r = 1; r < totalRows; r++) {
    doc.line(marginX, y + r * rowH, rightX, y + r * rowH);
  }

  summaryRows.forEach(([lbl, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cellX = marginX + col * halfW + 2.5;
    const cellY = y + row * rowH + 4.3;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(71, 85, 105);
    const labelStr = `${lbl}:`;
    doc.text(labelStr, cellX, cellY);
    const labelW = doc.getTextWidth(labelStr) + 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    const maxValW = halfW - labelW - 5;
    const clippedVal = doc.splitTextToSize(val || '-', maxValW)[0] || '-';
    drawSmartText(doc, clippedVal, cellX + labelW, cellY, {
      fontSize: 8.8,
      bold: false,
      color: '#0F172A',
      maxWidthMm: maxValW,
      allowUnicode: hasHindiText,
    });
  });

  y += tableH + 6;

  const addNewPage = () => {
    doc.addPage();
    drawLetterheadFrameAndWatermark(doc, submission.brandName, logoInfo);
    let ny = 15;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(submission.brandName.toUpperCase(), marginX, ny);
    doc.text(`Ref. No.: ${submission.code}`, rightX, ny, { align: 'right' });
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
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
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Additional Functions', marginX, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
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
      loadImageAsDataUrl(url, 2500).then((res) => {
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

  // ===== 2-COLUMN BALANCED WORD-STYLE CATEGORY GRID =====
  const colGap = 7;
  const colW = (contentWidth - colGap) / 2;
  const colX = [marginX, marginX + colW + colGap];

  const renderCategoryGrid = (cats: MenuSlipSubmission['categories']) => {
    if (cats.length === 0) return;
    let colY: [number, number] = [y, y];

    for (const cat of cats) {
      const hasThumb = cat.dishes.some((d) => d.imageUrl && dishImagesMap.has(d.imageUrl));
      const itemH = hasThumb ? 10.5 : 4.6;
      const blockH = 7.5 + cat.dishes.length * itemH + 3.5;

      // Pick shorter column; if neither fits on current page, move to next page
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

      // Crisp Word-style shaded category header bar
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.2);
      doc.rect(x, cy - 3.6, colW, 5.4, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      drawSmartText(doc, cat.label, x + 2, cy, {
        fontSize: 9.5,
        bold: true,
        color: '#0F172A',
        maxWidthMm: colW - 4,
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

        let textX = x + 2;
        if (thumbData) {
          try {
            doc.addImage(thumbData, 'JPEG', x + 1.5, cy - 3.2, 8.2, 8.2);
            textX = x + 11.5;
          } catch {
            // Ignore broken image
          }
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(30, 41, 59);
        const dietTag =
          dish.diet === 'non-veg' ? ' [Non-Veg]' : dish.diet === 'egg' ? ' [Egg]' : '';
        const textMaxW = colW - (textX - x) - 1.5;
        drawSmartText(doc, `• ${dish.name}${dietTag}`, textX, cy + (thumbData ? 1.5 : 0), {
          fontSize: 9,
          color: '#1E293B',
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
      doc.setFillColor(30, 41, 59);
      doc.rect(marginX, y - 4, contentWidth, 6.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      const headerLine = `${fn.label.toUpperCase()}${fn.date ? ` · ${fn.date}` : ''}${fn.mealSlot ? ` (${fn.mealSlot})` : ''} · ${fn.guests} Guests${fn.packageName ? ` · ${fn.packageName}` : ''}${fn.estimateText ? ` — ${fn.estimateText}` : ''}`;
      drawSmartText(doc, headerLine, marginX + 2.5, y + 0.4, {
        fontSize: 9.2,
        bold: true,
        color: '#FFFFFF',
        maxWidthMm: contentWidth - 5,
        allowUnicode: hasHindiText,
      });
      y += 7.5;
      renderCategoryGrid(fn.categories);
      for (const bItem of fn.bulkItems) {
        ensureSpace(5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(30, 41, 59);
        drawSmartText(doc, `• ${bItem.label} — ${bItem.quantityText}`, marginX + 2, y, {
          fontSize: 9,
          color: '#1E293B',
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
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y - 3.6, contentWidth, 5.6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Selected Items & Quantities', marginX + 2, y);
    y += 5.5;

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
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(30, 41, 59);
      drawSmartText(
        doc,
        `• ${item.label} — ${item.quantityText}`,
        textX,
        y + (thumbData ? 1.5 : 0),
        {
          fontSize: 9.2,
          color: '#1E293B',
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
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y - 3.6, contentWidth, 5.4, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Add-Ons & Live Counters', marginX + 2, y);
    y += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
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
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Booking Terms', marginX, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    if (submission.bookingTerms.included) {
      drawSmartText(doc, `Included: ${submission.bookingTerms.included}`, marginX + 2, y, {
        fontSize: 8.8,
        color: '#334155',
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
          color: '#334155',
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
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Special Requests & Notes', marginX, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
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
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    if (submission.disclaimer && p === totalPages) {
      const discLines = doc.splitTextToSize(submission.disclaimer, contentWidth - 22);
      doc.text(discLines[0] || '', marginX, pageHeight - 11.5);
    }
    doc.text(`Page ${p} of ${totalPages}`, rightX, pageHeight - 11.5, {
      align: 'right',
    });
  }

  const safeFile = `${submission.slug}-${submission.code}.pdf`.replace(
    /[^a-z0-9\-_.]/gi,
    '-'
  );
  doc.save(safeFile);
}
