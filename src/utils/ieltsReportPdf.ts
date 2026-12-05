import { PDFDocument } from 'pdf-lib';
import type { IeltsAttemptReport, Lang } from '../types';
import { getQuestionTypeLabel } from '../utils/ieltsScoring';
import { trackAnalyticsEvent } from './analyticsAndUnlock';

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

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return [''];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!word) continue;
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export async function downloadIeltsReportPdf(params: {
  report: IeltsAttemptReport;
  lang: Lang;
  academyName: string;
  logoDataUrl?: string;
}): Promise<void> {
  const { report, lang, academyName, logoDataUrl } = params;
  const pageWidthPx = 1240;
  const pageHeightPx = 1754;
  const marginX = 88;
  const contentWidth = pageWidthPx - marginX * 2;
  const topHeaderHeight = 120;
  const footerHeight = 76;
  const fontStack = '"Cairo", "Segoe UI", "Tahoma", Arial, sans-serif';

  const logoImg = await loadOptionalImage(
    logoDataUrl && logoDataUrl.startsWith('data:image/') ? logoDataUrl : undefined
  );

  const linesBuilder: Array<{ text: string; kind: 'h1' | 'h2' | 'body' | 'mistake' | 'ok' }> = [];

  linesBuilder.push({
    text:
      lang === 'ar'
        ? `تقرير أداء محاكاة أيلتس — ${report.testTitleAr}`
        : `IELTS Mock Performance Report — ${report.testTitleEn}`,
    kind: 'h1',
  });
  linesBuilder.push({
    text:
      lang === 'ar'
        ? `الدرجة الكلية التقديرية (Overall Band): ${report.overallBand > 0 ? report.overallBand.toFixed(1) : 'قيد الاستكمال'}  |  النوع: ${report.moduleType === 'academic' ? 'أكاديمي (Academic)' : 'عام (General Training)'}`
        : `Estimated Overall Band: ${report.overallBand > 0 ? report.overallBand.toFixed(1) : 'In Progress'}  |  Module: ${report.moduleType === 'academic' ? 'Academic' : 'General Training'}`,
    kind: 'h2',
  });

  const subScores = [
    `Reading: ${report.readingBand !== null ? report.readingBand.toFixed(1) : '--'} (${report.readingCorrect}/${report.readingTotal})`,
    `Listening: ${report.listeningBand !== null ? report.listeningBand.toFixed(1) : '--'} (${report.listeningCorrect}/${report.listeningTotal})`,
    `Writing AI: ${report.writingBand !== null ? report.writingBand.toFixed(1) : '--'}`,
    `Speaking AI: ${report.speakingBand !== null ? report.speakingBand.toFixed(1) : '--'}`,
  ].join('   ·   ');
  linesBuilder.push({ text: subScores, kind: 'body' });

  linesBuilder.push({
    text: lang === 'ar' ? 'تحليل المهارات حسب نوع السؤال:' : 'Accuracy Breakdown by Question Type:',
    kind: 'h2',
  });
  for (const s of report.skillBreakdown) {
    linesBuilder.push({
      text: `• ${getQuestionTypeLabel(s.questionType, lang)}: ${s.correct}/${s.total} (${s.accuracyPct}%)`,
      kind: s.accuracyPct >= 75 ? 'ok' : 'mistake',
    });
  }

  linesBuilder.push({
    text: lang === 'ar' ? 'خطة التوجيه والتحسين الموصى بها:' : 'Personalized Coaching Action Plan:',
    kind: 'h2',
  });
  const plans = lang === 'ar' ? report.studyPlanAr : report.studyPlanEn;
  plans.forEach((p, idx) => {
    linesBuilder.push({ text: `${idx + 1}. ${p}`, kind: 'body' });
  });

  const mistakes = report.reviewItems.filter((item) => !item.isCorrect);
  linesBuilder.push({
    text:
      mistakes.length > 0
        ? lang === 'ar'
          ? `مراجعة الأخطاء وتوجيه الإجابة الصحيحة (${mistakes.length} أخطاء):`
          : `Mistake-by-Mistake Coaching (${mistakes.length} Incorrect):`
        : lang === 'ar'
        ? 'ممتاز! لم ترتكب أي أخطاء في أسئلة القراءة والاستماع.'
        : 'Outstanding! Zero mistakes across Reading & Listening.',
    kind: 'h2',
  });

  mistakes.forEach((m, idx) => {
    linesBuilder.push({
      text: `[${idx + 1}] (${m.sectionSkill.toUpperCase()} · ${m.sectionTitle}) ${m.prompt}`,
      kind: 'h2',
    });
    linesBuilder.push({
      text:
        lang === 'ar'
          ? `إجابتك: ${m.studentAnswer}   |   الإجابة الصحيحة: ${m.correctAnswer}`
          : `Your answer: ${m.studentAnswer}   |   Correct answer: ${m.correctAnswer}`,
      kind: 'mistake',
    });
    linesBuilder.push({
      text:
        lang === 'ar'
          ? `الدليل من النص/المقطع: "${m.evidenceQuote}"`
          : `Evidence Quote: "${m.evidenceQuote}"`,
      kind: 'ok',
    });
    linesBuilder.push({
      text:
        lang === 'ar'
          ? `التوجيه: ${m.explanationAr}`
          : `Coaching Note: ${m.explanationEn}`,
      kind: 'body',
    });
  });

  // Measure and paginate
  const mCanvas = document.createElement('canvas');
  mCanvas.width = pageWidthPx;
  mCanvas.height = 100;
  const mCtx = mCanvas.getContext('2d');
  if (!mCtx) return;

  const expanded: Array<{ text: string; kind: 'h1' | 'h2' | 'body' | 'mistake' | 'ok'; rtl: boolean }> = [];
  for (const item of linesBuilder) {
    mCtx.font =
      item.kind === 'h1'
        ? `bold 32px ${fontStack}`
        : item.kind === 'h2'
        ? `bold 24px ${fontStack}`
        : `21px ${fontStack}`;
    const wrapped = wrapLines(mCtx, item.text, contentWidth - 40);
    const rtl = hasArabicText(item.text);
    wrapped.forEach((line) => expanded.push({ text: line, kind: item.kind, rtl }));
  }

  const lineStep = 38;
  const bodyTop = topHeaderHeight + 36;
  const bodyBottom = pageHeightPx - footerHeight - 36;
  const maxPerPage = Math.max(12, Math.floor((bodyBottom - bodyTop) / lineStep));

  const pages: typeof expanded[] = [];
  for (let i = 0; i < expanded.length; i += maxPerPage) {
    pages.push(expanded.slice(i, i + maxPerPage));
  }
  if (pages.length === 0) pages.push([]);

  const pdfDoc = await PDFDocument.create();
  for (let p = 0; p < pages.length; p += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = pageWidthPx;
    canvas.height = pageHeightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);

    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, pageWidthPx, 10);

    let brandX = marginX;
    if (logoImg) {
      const targetH = 50;
      const targetW = Math.min(150, Math.round((logoImg.width / Math.max(1, logoImg.height)) * targetH));
      ctx.drawImage(logoImg, marginX, 38, targetW, targetH);
      brandX += targetW + 16;
    }

    ctx.fillStyle = '#0c4a6e';
    ctx.font = `bold 23px ${fontStack}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(academyName || 'LinguaCraft English Academy · IELTS Hub', brandX, 64);

    ctx.fillStyle = '#64748b';
    ctx.font = `600 19px ${fontStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${p + 1} / ${pages.length}`, pageWidthPx - marginX, 64);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, topHeaderHeight);
    ctx.lineTo(pageWidthPx - marginX, topHeaderHeight);
    ctx.stroke();

    let y = bodyTop;
    for (const row of pages[p]) {
      ctx.font =
        row.kind === 'h1'
          ? `bold 30px ${fontStack}`
          : row.kind === 'h2'
          ? `bold 23px ${fontStack}`
          : `21px ${fontStack}`;
      ctx.fillStyle =
        row.kind === 'h1'
          ? '#0f172a'
          : row.kind === 'h2'
          ? '#0c4a6e'
          : row.kind === 'mistake'
          ? '#be123c'
          : row.kind === 'ok'
          ? '#047857'
          : '#334155';

      ctx.textBaseline = 'top';
      ctx.textAlign = row.rtl ? 'right' : 'left';
      if ('direction' in ctx) {
        (ctx as CanvasRenderingContext2D & { direction: string }).direction = row.rtl ? 'rtl' : 'ltr';
      }
      ctx.fillText(row.text, row.rtl ? pageWidthPx - marginX : marginX, y);
      y += row.kind === 'h1' ? 46 : lineStep;
    }

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, pageHeightPx - footerHeight);
    ctx.lineTo(pageWidthPx - marginX, pageHeightPx - footerHeight);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `17px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `IELTS Diagnostic Report · ${new Date(report.completedAtIso).toLocaleDateString()}`,
      pageWidthPx / 2,
      pageHeightPx - footerHeight + 24
    );

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.9);
    const bytes = Uint8Array.from(atob(jpgUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const jpgEmbed = await pdfDoc.embedJpg(bytes);
    const pdfPage = pdfDoc.addPage([595.28, 841.89]);
    pdfPage.drawImage(jpgEmbed, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `IELTS_Report_${report.testId}_${report.overallBand.toFixed(1)}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);

  void trackAnalyticsEvent({
    eventType: 'file_download',
    section: 'ielts',
    itemTitle: `PDF Report · ${report.testTitleEn}`,
    itemId: report.testId,
    lang,
  });
}
