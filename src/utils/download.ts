import { PDFDocument } from 'pdf-lib';
import { formatPdfWatermarkLine, trackAnalyticsEvent } from './analyticsAndUnlock';
import { isPdfMagicBytes, stampWatermarkOnPdfBytes } from './pdfWatermark';
import { emitDownloadProgress, ensureStudentWatermarkIdentity } from './watermarkPrompt';
import type { Lang } from '../types';

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return null;

  const filePathMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
  if (filePathMatch?.[1]) return filePathMatch[1];

  const queryIdMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([a-zA-Z0-9_-]{10,80})/
  );
  if (queryIdMatch?.[1]) return queryIdMatch[1];

  return null;
}

export function normalizeExternalDownloadUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) return trimmed;

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `https://drive.google.com/uc?export=download&id=${driveId}`;
  }
  return trimmed;
}

function hasArabicText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
}

function loadOptionalImage(src?: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const match = dataUrl.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.+)$/i);
    if (!match) return null;
    const mime = match[1] || 'application/octet-stream';
    const b64 = match[2];
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function ensurePdfFileName(rawName: string, fallbackTitle: string): string {
  const base = (rawName || fallbackTitle || 'Document')
    .trim()
    .replace(/\.(html?|txt|md)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_');
  if (!base) return 'Document.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

function wrapParagraphToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushLongToken = (token: string) => {
    let chunk = '';
    for (const ch of token) {
      const next = chunk + ch;
      if (ctx.measureText(next).width > maxWidth && chunk) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    if (chunk) {
      current = chunk;
    }
  };

  for (const word of words) {
    if (!word) continue;
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      if (ctx.measureText(word).width > maxWidth) {
        pushLongToken(word);
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

async function generateMultiPageA4PdfBlob(options: {
  title: string;
  subtitle?: string;
  bodyText: string;
  brandHeader: string;
  logoDataUrl?: string;
  watermarkText?: string;
}): Promise<Blob> {
  const pageWidthPx = 1240;
  const pageHeightPx = 1754;
  const marginX = 88;
  const contentWidth = pageWidthPx - marginX * 2;
  const topHeaderHeight = 124;
  const footerHeight = 76;
  const fontStack = '"Cairo", "Segoe UI", "Tahoma", Arial, sans-serif';

  const logoImg = await loadOptionalImage(
    options.logoDataUrl && options.logoDataUrl.startsWith('data:image/')
      ? options.logoDataUrl
      : undefined
  );

  // Measure & paginate all lines before drawing so we know totalPages
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = pageWidthPx;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Canvas 2D unavailable');

  mCtx.font = `bold 34px ${fontStack}`;
  const titleLines = wrapParagraphToLines(mCtx, options.title || 'Document', contentWidth - 48);

  mCtx.font = `600 22px ${fontStack}`;
  const subLines = options.subtitle
    ? wrapParagraphToLines(mCtx, options.subtitle, contentWidth - 48)
    : [];

  const titleBlockHeight =
    titleLines.length * 46 + (subLines.length > 0 ? subLines.length * 32 + 12 : 0) + 38;

  mCtx.font = `24px ${fontStack}`;
  const rawParagraphs = (options.bodyText || '').split('\n');
  const wrappedBodyLines: Array<{ text: string; rtl: boolean }> = [];
  for (const para of rawParagraphs) {
    const trimmed = para.trimEnd();
    if (!trimmed) {
      wrappedBodyLines.push({ text: '', rtl: false });
      continue;
    }
    const rtl = hasArabicText(trimmed);
    const wrapped = wrapParagraphToLines(mCtx, trimmed, contentWidth - 64);
    wrapped.forEach((line) => wrappedBodyLines.push({ text: line, rtl }));
  }

  const lineHeight = 38;
  const firstPageBodyTop = topHeaderHeight + 34 + titleBlockHeight + 28;
  const nextPageBodyTop = topHeaderHeight + 48;
  const bodyBottomLimit = pageHeightPx - footerHeight - 36;

  const pages: Array<Array<{ text: string; rtl: boolean }>> = [];
  let cursor = 0;

  while (cursor < wrappedBodyLines.length || pages.length === 0) {
    const isFirst = pages.length === 0;
    const availHeight = bodyBottomLimit - (isFirst ? firstPageBodyTop : nextPageBodyTop);
    const maxLinesOnPage = Math.max(8, Math.floor(availHeight / lineHeight));
    const slice = wrappedBodyLines.slice(cursor, cursor + maxLinesOnPage);
    pages.push(slice);
    cursor += slice.length;
    if (cursor >= wrappedBodyLines.length) break;
  }

  const pdfDoc = await PDFDocument.create();
  const totalPages = pages.length;

  for (let pIdx = 0; pIdx < totalPages; pIdx += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidthPx;
    canvas.height = pageHeightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    // Page background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);

    // Subtle top accent bar
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, pageWidthPx, 10);

    // Header brand + logo
    const brandText = options.brandHeader || 'LinguaCraft English Academy';
    let brandX = marginX;
    if (logoImg) {
      const targetH = 54;
      const targetW = Math.min(160, Math.round((logoImg.width / Math.max(1, logoImg.height)) * targetH));
      ctx.drawImage(logoImg, marginX, 40, targetW, targetH);
      brandX += targetW + 16;
    }

    ctx.fillStyle = '#0c4a6e';
    ctx.font = `bold 24px ${fontStack}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(brandText, brandX, 68);

    // Page counter
    ctx.fillStyle = '#64748b';
    ctx.font = `600 20px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${pIdx + 1} / ${totalPages}`, pageWidthPx - marginX, 68);

    // Divider line
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(marginX, topHeaderHeight);
    ctx.lineTo(pageWidthPx - marginX, topHeaderHeight);
    ctx.stroke();

    let y = topHeaderHeight + 44;

    if (pIdx === 0) {
      const titleIsRtl = hasArabicText(options.title);
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 34px ${fontStack}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = titleIsRtl ? 'right' : 'left';
      if ('direction' in ctx) {
        (ctx as CanvasRenderingContext2D & { direction: string }).direction = titleIsRtl ? 'rtl' : 'ltr';
      }
      const titleX = titleIsRtl ? pageWidthPx - marginX : marginX;
      titleLines.forEach((line) => {
        ctx.fillText(line, titleX, y);
        y += 46;
      });

      if (subLines.length > 0) {
        const subIsRtl = hasArabicText(options.subtitle || '');
        ctx.fillStyle = '#475569';
        ctx.font = `600 22px ${fontStack}`;
        ctx.textAlign = subIsRtl ? 'right' : 'left';
        if ('direction' in ctx) {
          (ctx as CanvasRenderingContext2D & { direction: string }).direction = subIsRtl ? 'rtl' : 'ltr';
        }
        const subX = subIsRtl ? pageWidthPx - marginX : marginX;
        y += 4;
        subLines.forEach((line) => {
          ctx.fillText(line, subX, y);
          y += 32;
        });
      }
      y += 22;
    } else {
      y = nextPageBodyTop - 16;
    }

    // Body card container
    const cardTop = y;
    const cardHeight = pageHeightPx - footerHeight - 20 - cardTop;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(marginX, cardTop, contentWidth, cardHeight);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(marginX, cardTop, contentWidth, cardHeight);

    // Body text lines
    let textY = cardTop + 28;
    ctx.fillStyle = '#0f172a';
    ctx.font = `24px ${fontStack}`;
    ctx.textBaseline = 'top';

    const pageLines = pages[pIdx];
    for (const line of pageLines) {
      if (line.text) {
        ctx.textAlign = line.rtl ? 'right' : 'left';
        if ('direction' in ctx) {
          (ctx as CanvasRenderingContext2D & { direction: string }).direction = line.rtl
            ? 'rtl'
            : 'ltr';
        }
        const textX = line.rtl ? pageWidthPx - marginX - 32 : marginX + 32;
        ctx.fillText(line.text, textX, textY);
      }
      textY += lineHeight;
    }

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = `18px ${fontStack}`;
    ctx.textAlign = 'center';
    if ('direction' in ctx) {
      (ctx as CanvasRenderingContext2D & { direction: string }).direction = 'ltr';
    }
    ctx.fillText(
      `${brandText} · Educational PDF Resource`,
      pageWidthPx / 2,
      pageHeightPx - 44
    );

    // Optional single faint centered watermark per page (comfortable & readable)
    if (options.watermarkText && options.watermarkText.trim()) {
      const wmText = options.watermarkText.trim();
      ctx.save();
      ctx.translate(pageWidthPx / 2, pageHeightPx / 2);
      ctx.rotate((-26 * Math.PI) / 180);
      let wmFontSize = 36;
      ctx.font = `700 ${wmFontSize}px ${fontStack}`;
      const maxWmWidth = pageWidthPx * 0.78;
      while (wmFontSize > 20 && ctx.measureText(wmText).width > maxWmWidth) {
        wmFontSize -= 2;
        ctx.font = `700 ${wmFontSize}px ${fontStack}`;
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.11)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wmText, 0, 0);
      ctx.restore();
    }

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const jpegBytes = await fetch(jpegDataUrl).then((r) => r.arrayBuffer());
    const embeddedImg = await pdfDoc.embedJpg(jpegBytes);
    const pdfPage = pdfDoc.addPage([595.28, 841.89]); // Standard A4 in points
    pdfPage.drawImage(embeddedImg, {
      x: 0,
      y: 0,
      width: 595.28,
      height: 841.89,
    });
  }

  const pdfBytes = await pdfDoc.save();
  const arrayCopy = new Uint8Array(pdfBytes.byteLength);
  arrayCopy.set(pdfBytes);
  return new Blob([arrayCopy], { type: 'application/pdf' });
}

export async function downloadTextOrHtmlFile(options: {
  fileName: string;
  title: string;
  subtitle?: string;
  bodyText: string;
  fileDataUrl?: string;
  externalUrl?: string;
  brandHeader?: string;
  logoDataUrl?: string;
  watermarkMode?: 'student' | 'none';
  analyticsSection?: string;
  analyticsItemId?: string;
  analyticsLang?: Lang;
}): Promise<void> {
  const {
    fileName,
    title,
    subtitle,
    bodyText,
    fileDataUrl,
    externalUrl,
    brandHeader,
    logoDataUrl,
    watermarkMode = 'student',
    analyticsSection = 'downloads',
    analyticsItemId,
    analyticsLang = 'ar',
  } = options;

  const resolvedBrand = (brandHeader || 'LinguaCraft English Academy').trim();
  const trimmedExt = (externalUrl || '').trim();
  const driveId = trimmedExt.startsWith('https://') ? extractGoogleDriveFileId(trimmedExt) : null;
  const isPdfDataUrl = Boolean(fileDataUrl && fileDataUrl.startsWith('data:application/pdf'));
  const isGeneratedA4Pdf = !trimmedExt && !(fileDataUrl && fileDataUrl.startsWith('data:'));
  const isPdfDownload = Boolean(driveId) || isPdfDataUrl || isGeneratedA4Pdf;

  let watermarkText = '';
  if (watermarkMode !== 'none' && isPdfDownload) {
    const identity = await ensureStudentWatermarkIdentity({
      lang: analyticsLang,
      itemTitle: title || fileName || 'PDF',
      brandHeader: resolvedBrand,
    });
    if (!identity) {
      // User closed/cancelled the personalization modal
      return;
    }
    watermarkText = formatPdfWatermarkLine(resolvedBrand, identity);
  }

  void trackAnalyticsEvent({
    eventType: 'file_download',
    section: analyticsSection,
    itemTitle: title || fileName || 'Document',
    itemId: analyticsItemId,
    lang: analyticsLang,
  });

  const triggerDownload = (href: string, name: string, revokeAfter = false) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revokeAfter) {
      setTimeout(() => URL.revokeObjectURL(href), 2000);
    }
  };

  if (trimmedExt.startsWith('https://')) {
    if (driveId) {
      const targetName = ensurePdfFileName(fileName, title);
      const proxyUrl = `/api/download-drive?id=${encodeURIComponent(driveId)}&name=${encodeURIComponent(targetName)}`;

      if (watermarkText) {
        emitDownloadProgress(
          true,
          analyticsLang === 'ar'
            ? 'جاري إضافة علامتك المائية وتجهيز ملف الـ PDF...'
            : 'Personalizing your PDF copy with watermark...'
        );
        try {
          const resp = await fetch(proxyUrl);
          const ct = (resp.headers.get('content-type') || '').toLowerCase();
          if (resp.ok && (ct.includes('pdf') || ct.includes('octet-stream'))) {
            const arr = await resp.arrayBuffer();
            if (isPdfMagicBytes(arr)) {
              try {
                const stamped = await stampWatermarkOnPdfBytes(arr, watermarkText);
                const copy = new Uint8Array(stamped.byteLength);
                copy.set(stamped);
                const stampedBlob = new Blob([copy], { type: 'application/pdf' });
                triggerDownload(URL.createObjectURL(stampedBlob), targetName, true);
                return;
              } catch {
                // If an encrypted PDF resists modification, still deliver the original file
                const rawBlob = new Blob([arr], { type: 'application/pdf' });
                triggerDownload(URL.createObjectURL(rawBlob), targetName, true);
                return;
              }
            }
          }
        } catch {
          // Fall back to direct proxy download if CORS redirect or network retry needed
        } finally {
          emitDownloadProgress(false);
        }
      }

      triggerDownload(proxyUrl, targetName);
      return;
    }

    const link = document.createElement('a');
    link.href = normalizeExternalDownloadUrl(trimmedExt);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  if (fileDataUrl && fileDataUrl.startsWith('data:')) {
    // If it's an image file and a site logo is configured, prepend a crisp top brand strip
    // above the image so the original prep/worksheet/story/activity artwork is never covered.
    if (fileDataUrl.startsWith('data:image/') && logoDataUrl) {
      const sheetImg = new Image();
      sheetImg.onload = () => {
        const headerHeight = Math.max(56, Math.round(sheetImg.width * 0.065));
        const canvas = document.createElement('canvas');
        canvas.width = sheetImg.width;
        canvas.height = sheetImg.height + headerHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          triggerDownload(fileDataUrl, fileName || 'document');
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, headerHeight);
        ctx.drawImage(sheetImg, 0, headerHeight);

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, headerHeight - 1);
        ctx.lineTo(canvas.width, headerHeight - 1);
        ctx.stroke();

        const logoImg = new Image();
        logoImg.onload = () => {
          const pad = Math.round(headerHeight * 0.16);
          const maxLogoH = headerHeight - pad * 2;
          const scale = maxLogoH / Math.max(1, logoImg.height);
          const drawW = Math.min(maxLogoH * 2.6, Math.round(logoImg.width * scale));
          const drawH = Math.round(logoImg.height * (drawW / Math.max(1, logoImg.width)));
          const drawY = Math.round((headerHeight - drawH) / 2);
          ctx.drawImage(logoImg, pad * 1.5, drawY, drawW, drawH);

          ctx.fillStyle = '#0c4a6e';
          ctx.font = `bold ${Math.max(14, Math.round(headerHeight * 0.34))}px "Segoe UI", Arial, sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.fillText(
            resolvedBrand,
            pad * 2.5 + drawW,
            headerHeight / 2
          );

          const outName = fileName
            ? fileName.replace(/\.[^.]+$/, '.png')
            : 'branded-sheet.png';
          triggerDownload(canvas.toDataURL('image/png'), outName);
        };
        logoImg.onerror = () => triggerDownload(fileDataUrl, fileName || 'document');
        logoImg.src = logoDataUrl;
      };
      sheetImg.onerror = () => triggerDownload(fileDataUrl, fileName || 'document');
      sheetImg.src = fileDataUrl;
      return;
    }

    // Convert base64 data URI (especially PDFs) to Blob URL and stamp faint watermark if enabled
    const isPdf = fileDataUrl.startsWith('data:application/pdf');
    const resolvedName = isPdf
      ? ensurePdfFileName(fileName, title)
      : fileName || 'document';
    const blob = dataUrlToBlob(fileDataUrl);
    if (blob) {
      if (isPdf && watermarkText) {
        emitDownloadProgress(
          true,
          analyticsLang === 'ar'
            ? 'جاري إضافة علامتك المائية وتجهيز ملف الـ PDF...'
            : 'Personalizing your PDF copy...'
        );
        try {
          const arr = await blob.arrayBuffer();
          if (isPdfMagicBytes(arr)) {
            const stamped = await stampWatermarkOnPdfBytes(arr, watermarkText);
            const copy = new Uint8Array(stamped.byteLength);
            copy.set(stamped);
            const stampedBlob = new Blob([copy], { type: 'application/pdf' });
            triggerDownload(URL.createObjectURL(stampedBlob), resolvedName, true);
            return;
          }
        } catch {
          // Graceful fallback to original PDF blob
        } finally {
          emitDownloadProgress(false);
        }
      }
      triggerDownload(URL.createObjectURL(blob), resolvedName, true);
    } else {
      triggerDownload(fileDataUrl, resolvedName);
    }
    return;
  }

  // No attached binary file or external link -> Generate a real, printable multi-page A4 PDF!
  const pdfFileName = ensurePdfFileName(fileName, title);
  try {
    const pdfBlob = await generateMultiPageA4PdfBlob({
      title: title || 'Document',
      subtitle,
      bodyText: bodyText || '',
      brandHeader: resolvedBrand,
      logoDataUrl,
      watermarkText,
    });
    triggerDownload(URL.createObjectURL(pdfBlob), pdfFileName, true);
    return;
  } catch {
    // Safe fallback if canvas PDF fails unexpectedly
    const safeTitle = escapeHtml(title);
    const safeSub = subtitle ? escapeHtml(subtitle) : '';
    const safeBrand = escapeHtml(brandHeader || 'LinguaCraft English Academy');
    const safeBody = escapeHtml(bodyText).replace(/\n/g, '<br/>');
    const safeLogo =
      logoDataUrl && logoDataUrl.startsWith('data:image/')
        ? `<img src="${logoDataUrl}" alt="${safeBrand}" class="brand-logo" />`
        : '';

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 36px auto; max-width: 840px; color: #0f172a; line-height: 1.65; }
  .header { border-bottom: 2px solid #0c4a6e; padding-bottom: 12px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .brand-wrap { display: flex; align-items: center; gap: 12px; }
  .brand-logo { height: 40px; width: auto; max-width: 120px; object-fit: contain; border-radius: 6px; }
  .brand { font-size: 14px; font-weight: 700; color: #0c4a6e; letter-spacing: 0.03em; }
  h1 { font-size: 22px; margin: 0 0 6px; color: #0f172a; }
  .sub { font-size: 13px; color: #475569; margin: 0 0 20px; }
  .content { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 24px; font-size: 15px; }
</style>
</head>
<body>
  <div class="header">
    <div class="brand-wrap">
      ${safeLogo}
      <span class="brand">${safeBrand}</span>
    </div>
    <span style="font-size:12px;color:#64748b;">English Language Resource</span>
  </div>
  <h1>${safeTitle}</h1>
  ${safeSub ? `<p class="sub">${safeSub}</p>` : ''}
  <div class="content">${safeBody}</div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerDownload(
      URL.createObjectURL(blob),
      fileName.endsWith('.html') ? fileName : `${fileName.replace(/\.[^.]+$/, '')}.html`,
      true
    );
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
