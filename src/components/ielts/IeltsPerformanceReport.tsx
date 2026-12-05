import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Download,
  Lightbulb,
  Quote,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import type { IeltsAttemptReport, Lang } from '../../types';
import { getQuestionTypeLabel } from '../../utils/ieltsScoring';
import { downloadIeltsReportPdf } from '../../utils/ieltsReportPdf';

interface IeltsPerformanceReportProps {
  report: IeltsAttemptReport;
  lang: Lang;
  academyName: string;
  logoDataUrl?: string;
  onJumpToDrills: () => void;
  onRetakeTest?: () => void;
  onBackToCatalog: () => void;
}

export function IeltsPerformanceReport({
  report,
  lang,
  academyName,
  logoDataUrl,
  onJumpToDrills,
  onRetakeTest,
  onBackToCatalog,
}: IeltsPerformanceReportProps) {
  const [filterMode, setFilterMode] = useState<'mistakes' | 'all'>('mistakes');
  const [skillFilter, setSkillFilter] = useState<'all' | 'reading' | 'listening'>('all');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const mistakeCount = report.reviewItems.filter((i) => !i.isCorrect).length;
  const totalObjective = report.reviewItems.length;
  const correctTotal = totalObjective - mistakeCount;

  const filteredItems = report.reviewItems.filter((item) => {
    if (filterMode === 'mistakes' && item.isCorrect) return false;
    if (skillFilter !== 'all' && item.sectionSkill !== skillFilter) return false;
    return true;
  });

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadIeltsReportPdf({
        report,
        lang,
        academyName,
        logoDataUrl,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const weakestType = report.skillBreakdown[0];
  const bandCards: Array<{ label: string; band: number | null; detail: string }> = [
    {
      label: lang === 'ar' ? 'القراءة (Reading)' : 'Reading',
      band: report.readingBand,
      detail: `${report.readingCorrect}/${report.readingTotal}`,
    },
    {
      label: lang === 'ar' ? 'الاستماع (Listening)' : 'Listening',
      band: report.listeningBand,
      detail: `${report.listeningCorrect}/${report.listeningTotal}`,
    },
    {
      label: lang === 'ar' ? 'الكتابة (Writing AI)' : 'Writing AI',
      band: report.writingBand,
      detail: report.writingBand !== null ? 'Task 1 & 2' : lang === 'ar' ? 'لم تُقيَّم بعد' : 'Not graded',
    },
    {
      label: lang === 'ar' ? 'التحدث (Speaking AI)' : 'Speaking AI',
      band: report.speakingBand,
      detail: report.speakingBand !== null ? 'Part 1–3' : lang === 'ar' ? 'لم يُقيَّم بعد' : 'Not graded',
    },
  ];

  const studyPlan = lang === 'ar' ? report.studyPlanAr : report.studyPlanEn;

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
        >
          <BackIcon className="w-4 h-4 shrink-0" />
          <span>{lang === 'ar' ? 'العودة لقائمة اختبارات IELTS' : 'Back to IELTS Tests'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onRetakeTest && (
            <button
              type="button"
              onClick={onRetakeTest}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{lang === 'ar' ? 'إعادة نفس الاختبار' : 'Retake Mock Test'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors disabled:opacity-60"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {downloadingPdf
                ? lang === 'ar'
                  ? 'جاري تجهيز التقرير...'
                  : 'Preparing PDF...'
                : lang === 'ar'
                ? 'تحميل تقرير الأداء PDF'
                : 'Download PDF Report'}
            </span>
          </button>
        </div>
      </div>

      {/* Band Score Overview Card */}
      <section className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 border border-slate-800">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-bold tracking-wide text-amber-300 flex items-center gap-2">
              <Award className="w-4 h-4 shrink-0" />
              <span>
                {report.moduleType === 'academic'
                  ? lang === 'ar'
                    ? 'تقرير الأداء التشخيصي · IELTS Academic'
                    : 'Diagnostic Report · IELTS Academic'
                  : lang === 'ar'
                  ? 'تقرير الأداء التشخيصي · IELTS General Training'
                  : 'Diagnostic Report · IELTS General Training'}
              </span>
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">
              {lang === 'ar' ? report.testTitleAr : report.testTitleEn}
            </h2>
            <div className="flex items-baseline gap-4 pt-1">
              <div>
                <span className="block text-[11px] text-slate-400 font-semibold">
                  {lang === 'ar' ? 'المستوى التقديري (Overall Band)' : 'Estimated Overall Band'}
                </span>
                <span className="text-4xl sm:text-5xl font-extrabold text-amber-400 font-mono-num">
                  {report.overallBand > 0 ? report.overallBand.toFixed(1) : '--'}
                </span>
              </div>
              <div className="text-xs text-slate-300 space-y-1 border-s border-slate-700 ps-4">
                <p className="font-mono-num">
                  {lang === 'ar' ? 'الإجابات الصحيحة:' : 'Correct Answers:'}{' '}
                  <strong className="text-emerald-400">
                    {correctTotal} / {totalObjective}
                  </strong>
                </p>
                <p className="font-mono-num">
                  {lang === 'ar' ? 'أخطاء تحتاج مراجعة:' : 'Mistakes to Review:'}{' '}
                  <strong className="text-rose-400">{mistakeCount}</strong>
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {bandCards.map((card) => (
              <div
                key={card.label}
                className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-2"
              >
                <span className="text-xs font-semibold text-slate-300">{card.label}</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white font-mono-num">
                  {card.band !== null ? card.band.toFixed(1) : '--'}
                </span>
                <span className="text-[11px] font-medium text-slate-400 font-mono-num">
                  {card.detail}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Diagnostic Breakdown + Personalized Coaching Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Accuracy by Question Type */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-sky-900 shrink-0" />
              <h3 className="text-base font-extrabold text-slate-900">
                {lang === 'ar' ? 'تحليل الدقة حسب نوع السؤال' : 'Accuracy by Question Type'}
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-mono-num">
              {report.skillBreakdown.length} {lang === 'ar' ? 'أنماط' : 'types'}
            </span>
          </div>

          <div className="space-y-3.5">
            {report.skillBreakdown.map((item) => {
              const barColor =
                item.accuracyPct >= 75
                  ? 'bg-emerald-600'
                  : item.accuracyPct >= 50
                  ? 'bg-amber-500'
                  : 'bg-rose-600';
              return (
                <div key={item.questionType} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800">
                      {getQuestionTypeLabel(item.questionType, lang)}
                    </span>
                    <span className="font-mono-num font-bold text-slate-700 shrink-0">
                      {item.correct}/{item.total} ({item.accuracyPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.max(4, item.accuracyPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {weakestType && weakestType.accuracyPct < 75 && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-600">
                {lang === 'ar'
                  ? `أضعف نقطة حالياً: ${getQuestionTypeLabel(weakestType.questionType, 'ar')}`
                  : `Priority Focus: ${getQuestionTypeLabel(weakestType.questionType, 'en')}`}
              </span>
              <button
                type="button"
                onClick={onJumpToDrills}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 transition-colors"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'ar' ? 'تدرّب عليها الآن' : 'Practice Targeted Drills'}</span>
              </button>
            </div>
          )}
        </section>

        {/* Personalized Action Plan */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
            <h3 className="text-base font-extrabold text-slate-900">
              {lang === 'ar'
                ? 'خطة التوجيه المخصصة لرفع درجتك (+1.0 Band)'
                : 'Personalized Study & Score-Boost Plan'}
            </h3>
          </div>

          <ul className="space-y-3">
            {studyPlan.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-xs sm:text-sm text-slate-700 leading-relaxed"
              >
                <span className="w-6 h-6 rounded-lg bg-sky-900 text-white text-xs font-extrabold flex items-center justify-center shrink-0 font-mono-num">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Wrong-Answer Coaching & Evidence Review */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-slate-900">
              {lang === 'ar'
                ? 'مراجعة الأخطاء وتوجيه الإجابة الصحيحة بالدليل'
                : 'Question-by-Question Mistake Coaching & Evidence'}
            </h3>
            <p className="text-xs text-slate-600">
              {lang === 'ar'
                ? 'لكل سؤال خاطئ نعرض إجابتك مقابل الإجابة الصح مع الجملة الدليل من النص وتوضيح سبب الخطأ.'
                : 'Compare your answer against the accepted key with quoted passage/audio evidence and examiner coaching notes.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setFilterMode('mistakes')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  filterMode === 'mistakes'
                    ? 'bg-white text-rose-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ar' ? `الأخطاء فقط (${mistakeCount})` : `Mistakes (${mistakeCount})`}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  filterMode === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ar' ? `كل الأسئلة (${totalObjective})` : `All (${totalObjective})`}
              </button>
            </div>

            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              {(['all', 'reading', 'listening'] as const).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setSkillFilter(sk)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                    skillFilter === sk
                      ? 'bg-sky-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sk === 'all'
                    ? lang === 'ar'
                      ? 'الكل'
                      : 'All'
                    : sk === 'reading'
                    ? lang === 'ar'
                      ? 'القراءة'
                      : 'Reading'
                    : lang === 'ar'
                    ? 'الاستماع'
                    : 'Listening'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-8 text-center bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-emerald-950">
              {filterMode === 'mistakes'
                ? lang === 'ar'
                  ? 'أداء رائع! لا توجد أخطاء في هذا القسم.'
                  : 'Zero mistakes in this filter!'
                : lang === 'ar'
                ? 'لا توجد أسئلة مطابقة للفلتر الحالي.'
                : 'No items match this filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item, idx) => (
              <article
                key={item.questionId}
                className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
                  item.isCorrect
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-rose-50/35 border-rose-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-mono-num font-extrabold text-slate-900">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-sky-900">
                      {item.sectionSkill === 'reading'
                        ? lang === 'ar'
                          ? 'القراءة'
                          : 'Reading'
                        : lang === 'ar'
                        ? 'الاستماع'
                        : 'Listening'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[260px]">{item.sectionTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getQuestionTypeLabel(item.questionType, lang)}</span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                      item.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {item.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{lang === 'ar' ? 'إجابة صحيحة' : 'Correct'}</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>{lang === 'ar' ? 'إجابة خاطئة — راجع التوجيه' : 'Incorrect'}</span>
                      </>
                    )}
                  </span>
                </div>

                <p dir="ltr" className="text-sm font-bold text-slate-900 leading-relaxed">
                  {item.prompt}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-0.5">
                    <span className="block text-[11px] font-semibold text-slate-500">
                      {lang === 'ar' ? 'إجابتك:' : 'Your Answer:'}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-bold ${item.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}
                    >
                      {item.studentAnswer}
                    </span>
                  </div>
                  <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-0.5">
                    <span className="block text-[11px] font-semibold text-emerald-700">
                      {lang === 'ar' ? 'الإجابة الصحيحة المعتمدة:' : 'Accepted Correct Answer:'}
                    </span>
                    <span dir="ltr" className="font-extrabold text-emerald-800">
                      {item.correctAnswer}
                    </span>
                  </div>
                </div>

                {/* Quoted Passage/Script Evidence */}
                {item.evidenceQuote && (
                  <div
                    dir="ltr"
                    className="bg-white border border-slate-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-slate-700"
                  >
                    <Quote className="w-4 h-4 text-sky-900 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Evidence Quote
                      </span>
                      <p className="italic leading-relaxed text-slate-800">{item.evidenceQuote}</p>
                    </div>
                  </div>
                )}

                {/* Coaching Explanation */}
                <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs leading-relaxed">
                  <p className="text-slate-800 font-medium">
                    <strong className="text-sky-900">
                      {lang === 'ar' ? 'التوجيه والشرح:' : 'Coaching Note:'}
                    </strong>{' '}
                    {lang === 'ar' ? item.explanationAr : item.explanationEn}
                  </p>
                  {item.strategyTipAr && (
                    <p className="text-amber-900 font-semibold flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{item.strategyTipAr}</span>
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
