import { PDFDocument, degrees } from 'pdf-lib';

/**
 * Renders a single-line faint watermark (supports full Arabic RTL + English + digits)
 * onto a transparent PNG using Canvas 2D so pdf-lib can embed it cleanly once
 * and stamp it once in the center of every PDF page.
 */
async function renderWatermarkPngBytes(text: string): Promise<{
  pngBytes: Uint8Array;
  aspectRatio: number;
}> {
  const canvas = document.createElement('canvas');
  const width = 1320;
  const height = 160;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D unavailable for PDF watermark.');
  }

  ctx.clearRect(0, 0, width, height);

  const fontStack = '"Cairo", "Segoe UI", "Tahoma", Arial, sans-serif';
  let fontSize = 38;
  const maxTextWidth = width - 72;

  ctx.font = `700 ${fontSize}px ${fontStack}`;
  while (fontSize > 20 && ctx.measureText(text).width > maxTextWidth) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px ${fontStack}`;
  }

  // Faint slate-navy transparency baked into PNG alpha channel (comfortable to read through)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.13)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render watermark PNG'))),
      'image/png'
    );
  });

  const buf = await blob.arrayBuffer();
  return {
    pngBytes: new Uint8Array(buf),
    aspectRatio: width / height,
  };
}

/**
 * Stamps a single faint diagonal watermark in the center of each page of a PDF buffer.
 */
export async function stampWatermarkOnPdfBytes(
  pdfBytes: ArrayBuffer | Uint8Array,
  watermarkText: string
): Promise<Uint8Array> {
  const cleanText = watermarkText.trim();
  if (!cleanText) {
    return pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);
  }

  const { pngBytes, aspectRatio } = await renderWatermarkPngBytes(cleanText);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const wmImage = await pdfDoc.embedPng(pngBytes);

  const angleDeg = -26;
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const pages = pdfDoc.getPages();
  for (const page of pages) {
    const { width: pageW, height: pageH } = page.getSize();
    const drawW = Math.min(pageW * 0.84, Math.max(240, pageW * 0.74));
    const drawH = drawW / aspectRatio;

    // Offset bottom-left anchor so the rotated image's center sits exactly at (pageW/2, pageH/2)
    const dx = (drawW / 2) * cosA - (drawH / 2) * sinA;
    const dy = (drawW / 2) * sinA + (drawH / 2) * cosA;

    page.drawImage(wmImage, {
      x: pageW / 2 - dx,
      y: pageH / 2 - dy,
      width: drawW,
      height: drawH,
      rotate: degrees(angleDeg),
    });
  }

  return pdfDoc.save();
}

export function isPdfMagicBytes(bytes: ArrayBuffer | Uint8Array): boolean {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (view.length < 5) return false;
  // "%PDF-"
  return (
    view[0] === 0x25 &&
    view[1] === 0x50 &&
    view[2] === 0x44 &&
    view[3] === 0x46 &&
    view[4] === 0x2d
  );
}
