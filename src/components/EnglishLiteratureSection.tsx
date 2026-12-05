import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  Feather,
  HelpCircle,
  Lock,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { AcademySettings, Lang, LiteratureWork, PaymentIntent } from '../types';
import { t } from '../i18n';
import { downloadTextOrHtmlFile } from '../utils/download';
import { isItemUnlocked, type UnlockedState } from '../utils/analyticsAndUnlock';
import { parseSimpleQuizJson } from '../utils/audioAndQuizHelper';
import { SimpleInteractiveQuizModal } from './SimpleInteractiveQuizModal';

interface EnglishLiteratureSectionProps {
  lang: Lang;
  works: LiteratureWork[];
  settings: AcademySettings;
  unlockedState: UnlockedState;
  isAdmin: boolean;
  onRequestPurchase: (intent: PaymentIntent) => void;
  onOpenAdminLiterature: () => void;
}

interface ParsedGlossaryRow {
  term: string;
  arabic: string;
  meaningEn: string;
}

function parseGlossaryRows(raw: string): ParsedGlossaryRow[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length >= 3) {
        return { term: parts[0], arabic: parts[1], meaningEn: parts.slice(2).join(' · ') };
      }
      if (parts.length === 2) {
        return { term: parts[0], arabic: parts[1], meaningEn: '' };
      }
      return { term: parts[0], arabic: '', meaningEn: '' };
    });
}

export function EnglishLiteratureSection({
  lang,
  works,
  settings,
  unlockedState,
  isAdmin,
  onRequestPurchase,
  onOpenAdminLiterature,
}: EnglishLiteratureSectionProps) {
  const labels = t(lang);
  const [genreFilter, setGenreFilter] = useState<'all' | 'drama' | 'novel' | 'poetry'>('all');
  const [previewWork, setPreviewWork] = useState<LiteratureWork | null>(null);
  const [quizWork, setQuizWork] = useState<LiteratureWork | null>(null);

  const filteredWorks = useMemo(() => {
    if (genreFilter === 'all') return works;
    return works.filter((w) => w.genre === genreFilter);
  }, [works, genreFilter]);

  const paidWorks = useMemo(
    () => works.filter((w) => w.isPaid && w.priceEgp > 0),
    [works]
  );

  const bundleUnlocked = isItemUnlocked(unlockedState, 'all_literature', 'literature');
  const bundlePrice = settings.literatureBundlePriceEgp ?? 160;
  const bundleEnabled = settings.literatureBundleEnabled !== false && paidWorks.length >= 2 && bundlePrice > 0;

  const triggerPdfDownload = (work: LiteratureWork) => {
    downloadTextOrHtmlFile({
      fileName: work.fileName || `${work.id}.pdf`,
      title: lang === 'ar' ? work.titleAr : work.titleEn,
      subtitle: `${work.authorName} · ${work.levelLabel}`,
      bodyText: `${work.arabicIntro}\n\n--- Glossary ---\n${work.glossarySample}\n\n${work.contentText}`,
      fileDataUrl: work.fileDataUrl,
      externalUrl: work.externalUrl,
      brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
      logoDataUrl: settings.logoDataUrl,
      analyticsSection: 'literature',
      analyticsItemId: work.id,
      analyticsLang: lang,
    });
  };

  const genreLabel = (g: LiteratureWork['genre']) => {
    if (g === 'drama') return lang === 'ar' ? 'مسرح ودراما' : 'Drama & Plays';
    if (g === 'novel') return lang === 'ar' ? 'روايات مبسطة' : 'Simplified Novels';
    return lang === 'ar' ? 'شعر وأدب' : 'Poetry & Prose';
  };

  return (
    <section
      id="english-literature"
      className="py-16 sm:py-20 bg-slate-50 border-t border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-800 uppercase">
              <Feather className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'الأدب الإنجليزي والدراما المبسطة · روايات ومسرحيات شكسبير'
                  : 'Simplified English Literature · Shakespeare Drama & Classics'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {lang === 'ar'
                ? 'مسرحيات شكسبير والروايات المبسطة PDF (مقدمة عربي + قاموس + امتحانات سابقة)'
                : 'Simplified Shakespeare & English Literature PDFs (Arabic Intro + Glossary + Past Exams)'}
            </h2>
            <p className="text-slate-600 text-base leading-relaxed">
              {lang === 'ar'
                ? 'تبسيط احترافي لأعمال الأدب الإنجليزي لطلاب الجامعات والمدارس: كل ملف PDF يحتوي على مقدمة عربية شاملة، قاموس مفردات بعد كل فصل، واختبارات من امتحانات سابقة مع إمكانية التدريب التفاعلي أونلاين.'
                : 'Student-friendly editions featuring clear Arabic introductions, chapter-by-chapter glossaries, real PDF downloads, and interactive past-exam quizzes.'}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminLiterature}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{lang === 'ar' ? 'رفع وإدارة ملفات الأدب PDF' : 'Manage Literature PDFs'}</span>
            </button>
          )}
        </div>

        {/* All Literature Bundle Offer */}
        {bundleEnabled && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-amber-900">
                {lang === 'ar'
                  ? 'عرض باقة الأدب الإنجليزي والدراما الكاملة'
                  : 'Complete Simplified Literature Bundle Offer'}
              </p>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {lang === 'ar'
                  ? `احصل على كل مسرحيات وروايات الأدب المبسطة PDF معاً (${works.length} أعمال)`
                  : `Unlock All Simplified Plays & Novels Together (${works.length} Works)`}
              </h3>
              <p className="text-xs text-slate-600">
                {lang === 'ar'
                  ? 'يشمل تحميل ملفات الـ PDF الأصلية + القواميس + اختبارات الامتحانات السابقة.'
                  : 'Includes full PDF downloads, chapter glossaries, and past-exam practice quizzes.'}
              </p>
            </div>

            {bundleUnlocked ? (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 rounded-xl shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'باقة الأدب مفعّلة بالكامل' : 'Literature Bundle Unlocked'}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onRequestPurchase({
                    itemType: 'literature',
                    itemTitle:
                      lang === 'ar'
                        ? `باقة الأدب الإنجليزي المبسطة الكاملة (${works.length} أعمال)`
                        : `Complete English Literature Bundle (${works.length} works)`,
                    amountEgp: bundlePrice,
                    targetType: 'literature',
                    targetId: 'all_literature',
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap shrink-0"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? `شراء الباقة كاملة · ${bundlePrice} ${labels.egp}`
                    : `Unlock All Works · ${bundlePrice} ${labels.egp}`}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Genre Filters */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', ar: 'كل الأعمال الأدبية', en: 'All Works' },
              { id: 'drama', ar: 'مسرحيات شكسبير والدراما', en: 'Drama & Plays' },
              { id: 'novel', ar: 'الروايات المبسطة', en: 'Simplified Novels' },
              { id: 'poetry', ar: 'الشعر والنثر', en: 'Poetry & Prose' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setGenreFilter(f.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                genreFilter === f.id
                  ? 'bg-sky-900 text-white border-sky-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {lang === 'ar' ? f.ar : f.en}
            </button>
          ))}
        </div>

        {/* Works Grid */}
        {filteredWorks.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
            {lang === 'ar'
              ? 'لا توجد أعمال مضافة في هذا التصنيف بعد — يمكنك إضافتها من لوحة التحكم.'
              : 'No works in this category yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredWorks.map((work) => {
              const unlocked = isItemUnlocked(unlockedState, work.id, 'literature');
              const canDownload = !work.isPaid || work.priceEgp <= 0 || unlocked;
              const quizQuestions = parseSimpleQuizJson(work.quizJson);

              return (
                <article
                  key={work.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-slate-100 overflow-hidden relative border-b border-slate-200">
                      {work.coverUrl ? (
                        <img
                          src={work.coverUrl}
                          alt={lang === 'ar' ? work.titleAr : work.titleEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-900 text-amber-200">
                          <BookOpen className="w-10 h-10" />
                        </div>
                      )}
                      <span
                        className={`absolute top-3 start-3 px-2.5 py-1 text-[11px] font-bold rounded-lg ${
                          canDownload
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-900/90 text-amber-300 font-mono-num'
                        }`}
                      >
                        {!work.isPaid || work.priceEgp <= 0
                          ? lang === 'ar'
                            ? 'نموذج مجاني PDF'
                            : 'Free PDF'
                          : unlocked
                          ? lang === 'ar'
                            ? 'مفعّل'
                            : 'Unlocked'
                          : `${work.priceEgp} ${labels.egp}`}
                      </span>
                    </div>

                    <div className="p-5 space-y-3">
                      <p className="text-xs font-semibold text-amber-800">
                        {work.authorName} · {genreLabel(work.genre)} · {work.levelLabel}
                      </p>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                        {lang === 'ar' ? work.titleAr : work.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                        {work.arabicIntro}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-slate-700">
                        <span className="px-2 py-1 rounded-md bg-slate-100 border border-slate-200">
                          {lang === 'ar' ? 'مقدمة عربي + قاموس' : 'Arabic Intro + Glossary'}
                        </span>
                        {quizQuestions.length > 0 && (
                          <span className="px-2 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-mono-num">
                            {lang === 'ar'
                              ? `كويز امتحانات (${quizQuestions.length} أسئلة)`
                              : `Past-Exam Quiz (${quizQuestions.length} Qs)`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewWork(work)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'معاينة المقدمة والقاموس' : 'Preview Intro & Glossary'}</span>
                      </button>

                      {quizQuestions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setQuizWork(work)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300 rounded-xl hover:bg-amber-200"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'اختبر نفسك' : 'Exam Quiz'}</span>
                        </button>
                      )}
                    </div>

                    {canDownload ? (
                      <button
                        type="button"
                        onClick={() => triggerPdfDownload(work)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>
                          {!work.isPaid || work.priceEgp <= 0
                            ? lang === 'ar'
                              ? 'تحميل النسخة PDF مجاناً'
                              : 'Download Free PDF'
                            : lang === 'ar'
                            ? 'مفعّل — تحميل ملف PDF الكامل'
                            : 'Unlocked — Download Full PDF'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestPurchase({
                            itemType: 'literature',
                            itemTitle: lang === 'ar' ? work.titleAr : work.titleEn,
                            amountEgp: work.priceEgp,
                            targetType: 'literature',
                            targetId: work.id,
                            onUnlockedDownload: () => triggerPdfDownload(work),
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'ar'
                            ? `شراء وفتح ملف PDF الكامل · ${work.priceEgp} ${labels.egp}`
                            : `Unlock Full PDF · ${work.priceEgp} ${labels.egp}`}
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Arabic Intro + Sample Glossary + Excerpt Preview Modal */}
      {previewWork && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full p-5 sm:p-7 space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-amber-800">
                  {previewWork.authorName} · {previewWork.levelLabel}
                </p>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {lang === 'ar' ? previewWork.titleAr : previewWork.titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewWork(null)}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Arabic Intro */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-1.5">
              <h4 className="text-xs font-extrabold text-amber-950">
                {lang === 'ar' ? 'المقدمة العربية وتمهيد العمل' : 'Arabic Introduction'}
              </h4>
              <p className="text-sm text-slate-800 leading-relaxed" dir="rtl">
                {previewWork.arabicIntro}
              </p>
            </div>

            {/* Simplified Excerpt */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
              <h4 className="text-xs font-extrabold text-slate-900">
                {lang === 'ar' ? 'مقتطف من النص الإنجليزي المبسط' : 'Simplified English Excerpt'}
              </h4>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line" dir="ltr">
                {previewWork.previewExcerpt}
              </p>
            </div>

            {/* Chapter Glossary Sample */}
            {previewWork.glossarySample.trim() && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-sky-900">
                  {lang === 'ar' ? 'نموذج من قاموس المفردات المصاحب للفصل' : 'Sample Chapter Glossary'}
                </h4>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {parseGlossaryRows(previewWork.glossarySample).map((row, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                    >
                      <span className="font-extrabold text-slate-900" dir="ltr">
                        {row.term}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {row.arabic && <span className="font-bold text-sky-900">{row.arabic}</span>}
                        {row.meaningEn && (
                          <span className="text-slate-500" dir="ltr">
                            · {row.meaningEn}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewWork(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200"
              >
                {labels.closeBtn}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {parseSimpleQuizJson(previewWork.quizJson).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = previewWork;
                      setPreviewWork(null);
                      setQuizWork(chosen);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-amber-950 bg-amber-200 rounded-xl hover:bg-amber-300"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'ابدأ كويز الامتحانات السابقة' : 'Start Past-Exam Quiz'}</span>
                  </button>
                )}

                {!previewWork.isPaid ||
                previewWork.priceEgp <= 0 ||
                isItemUnlocked(unlockedState, previewWork.id, 'literature') ? (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = previewWork;
                      setPreviewWork(null);
                      triggerPdfDownload(chosen);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تحميل الـ PDF الكامل' : 'Download Full PDF'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = previewWork;
                      setPreviewWork(null);
                      onRequestPurchase({
                        itemType: 'literature',
                        itemTitle: lang === 'ar' ? chosen.titleAr : chosen.titleEn,
                        amountEgp: chosen.priceEgp,
                        targetType: 'literature',
                        targetId: chosen.id,
                        onUnlockedDownload: () => triggerPdfDownload(chosen),
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-900 rounded-xl hover:bg-sky-800"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ar'
                        ? `شراء الـ PDF الكامل · ${chosenOrPrice(previewWork, labels.egp)}`
                        : `Unlock Full PDF · ${previewWork.priceEgp} ${labels.egp}`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Past-Exam Interactive Quiz Modal */}
      {quizWork && (
        <SimpleInteractiveQuizModal
          key={quizWork.id}
          open={Boolean(quizWork)}
          lang={lang}
          title={lang === 'ar' ? quizWork.titleAr : quizWork.titleEn}
          subtitle={
            lang === 'ar'
              ? 'امتحان تفاعلي بالنتيجة النهائية وتصحيح الأخطاء والإجابة الصحيحة'
              : 'Interactive Literature Exam · Instant Grade & Mistake Correction'
          }
          questions={parseSimpleQuizJson(quizWork.quizJson)}
          speechLang="en-GB"
          defaultExamMode={true}
          onClose={() => setQuizWork(null)}
        />
      )}
    </section>
  );
}

function chosenOrPrice(work: LiteratureWork, egp: string): string {
  return `${work.priceEgp} ${egp}`;
}
