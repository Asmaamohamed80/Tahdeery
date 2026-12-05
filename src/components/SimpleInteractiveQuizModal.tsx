import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  RotateCcw,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type { Lang, SimpleQuizQuestion } from '../types';

interface SimpleInteractiveQuizModalProps {
  open: boolean;
  lang: Lang;
  title: string;
  subtitle: string;
  questions: SimpleQuizQuestion[];
  speechLang?: string;
  defaultExamMode?: boolean;
  onClose: () => void;
}

export function SimpleInteractiveQuizModal({
  open,
  lang,
  title,
  subtitle,
  questions,
  speechLang = 'en-GB',
  defaultExamMode = false,
  onClose,
}: SimpleInteractiveQuizModalProps) {
  const [examMode, setExamMode] = useState<boolean>(defaultExamMode);
  const [examSubmitted, setExamSubmitted] = useState<boolean>(false);
  const [reviewFilter, setReviewFilter] = useState<'mistakes' | 'all'>('mistakes');
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});

  if (!open || questions.length === 0) return null;

  const speakPhrase = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = speechLang;
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech failure
    }
  };

  const answeredCount = questions.filter((q) => typeof selectedMap[q.id] === 'number').length;
  const isQuestionRevealed = (q: SimpleQuizQuestion) =>
    examMode ? examSubmitted : Boolean(checkedMap[q.id]);

  const revealedCount = questions.filter((q) => isQuestionRevealed(q)).length;
  const correctCount = questions.filter(
    (q) => isQuestionRevealed(q) && selectedMap[q.id] === q.correctIndex
  ).length;
  const mistakeQuestions = questions.filter(
    (q) => isQuestionRevealed(q) && selectedMap[q.id] !== q.correctIndex
  );
  const pct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  const resetAll = () => {
    setSelectedMap({});
    setCheckedMap({});
    setExamSubmitted(false);
    setReviewFilter('mistakes');
  };

  const handleSubmitExam = () => {
    setExamSubmitted(true);
    setReviewFilter('mistakes');
  };

  const handleSwitchMode = (nextExamMode: boolean) => {
    setExamMode(nextExamMode);
    setSelectedMap({});
    setCheckedMap({});
    setExamSubmitted(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full p-5 sm:p-7 space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto overscroll-contain">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>{subtitle}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch & Live Progress */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchMode(true)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  examMode ? 'bg-sky-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {lang === 'ar' ? 'وضع الامتحان (تصحيح نهائي)' : 'Exam Mode'}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode(false)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  !examMode ? 'bg-sky-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {lang === 'ar' ? 'تدريب فوري (سؤال بسؤال)' : 'Instant Practice'}
              </button>
            </div>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إعادة الامتحان' : 'Reset'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 font-mono-num">
            <span>
              {examMode && !examSubmitted
                ? lang === 'ar'
                  ? `تمت الإجابة على ${answeredCount} من ${questions.length} سؤال`
                  : `Answered ${answeredCount} of ${questions.length}`
                : lang === 'ar'
                ? `الدرجة: ${correctCount} / ${questions.length} (${pct}%) · تم تصحيح ${revealedCount}`
                : `Score: ${correctCount} / ${questions.length} (${pct}%)`}
            </span>
            {examMode && !examSubmitted && answeredCount > 0 && (
              <button
                type="button"
                onClick={handleSubmitExam}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-emerald-700 rounded-lg hover:bg-emerald-600"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'تسليم الامتحان وتصحيح الأخطاء' : 'Submit & Grade Exam'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Final Result + Mistake Correction Summary Card (shown after exam submit) */}
        {examMode && examSubmitted && (
          <div className="bg-gradient-to-br from-slate-900 to-sky-950 text-white rounded-2xl p-5 space-y-4 border border-sky-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-amber-300">
                    {pct >= 85
                      ? lang === 'ar'
                        ? 'ممتاز جداً — إتقان رائع!'
                        : 'Excellent Mastery!'
                      : pct >= 60
                      ? lang === 'ar'
                        ? 'جيد — راجع الأخطاء للوصول للدرجة النهائية'
                        : 'Good Effort — Review Mistakes Below'
                      : lang === 'ar'
                      ? 'يحتاج مراجعة — استعرض الإجابات الصحيحة بالأسفل'
                      : 'Needs Review — Study Corrections Below'}
                  </p>
                  <h4 className="text-xl font-extrabold font-mono-num">
                    {lang === 'ar'
                      ? `نتيجتك: ${correctCount} / ${questions.length} (${pct}%)`
                      : `Your Score: ${correctCount} / ${questions.length} (${pct}%)`}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-mono-num">
                  ✓ {correctCount} {lang === 'ar' ? 'صحيح' : 'Right'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-mono-num">
                  ✕ {mistakeQuestions.length} {lang === 'ar' ? 'أخطاء' : 'Wrong'}
                </span>
              </div>
            </div>

            {mistakeQuestions.length > 0 ? (
              <div className="bg-white/10 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-amber-300">
                    {lang === 'ar'
                      ? `تصحيح الأخطاء والإجابات الصحيحة (${mistakeQuestions.length}):`
                      : `Mistake Review & Correct Answers (${mistakeQuestions.length}):`}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setReviewFilter('mistakes')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded ${
                        reviewFilter === 'mistakes'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      {lang === 'ar' ? 'الأخطاء فقط' : 'Mistakes Only'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewFilter('all')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded ${
                        reviewFilter === 'all'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      {lang === 'ar' ? 'كل الأسئلة' : 'All Questions'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pe-1">
                  {mistakeQuestions.map((mq) => {
                    const qNum = questions.findIndex((x) => x.id === mq.id) + 1;
                    const pickedIdx = selectedMap[mq.id];
                    const pickedText =
                      typeof pickedIdx === 'number'
                        ? mq.options[pickedIdx]
                        : lang === 'ar'
                        ? 'لم تُجب على هذا السؤال'
                        : 'Not answered';

                    return (
                      <div
                        key={`mistake_${mq.id}`}
                        className="bg-slate-950/60 border border-white/15 rounded-xl p-3 text-xs space-y-1"
                      >
                        <p className="font-bold text-white" dir="auto">
                          {qNum}. {mq.prompt}
                        </p>
                        <p className="text-rose-300" dir="auto">
                          ✕ {lang === 'ar' ? 'إجابتك: ' : 'Your answer: '}
                          {pickedText}
                        </p>
                        <p className="text-emerald-300 font-bold" dir="auto">
                          ✓ {lang === 'ar' ? 'الإجابة الصحيحة: ' : 'Correct answer: '}
                          {mq.options[mq.correctIndex]}
                        </p>
                        {mq.explanationAr && (
                          <p className="text-sky-200 leading-relaxed" dir="auto">
                            {mq.explanationAr}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-xl p-3 text-xs font-bold text-emerald-100">
                {lang === 'ar'
                  ? 'ما شاء الله! لا توجد أي أخطاء — كل إجاباتك في هذا الامتحان صحيحة بالكامل!'
                  : 'Perfect score! Every answer in this exam is 100% correct.'}
              </div>
            )}
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-4">
          {questions
            .filter((q) => {
              if (!examMode || !examSubmitted || reviewFilter === 'all') return true;
              return selectedMap[q.id] !== q.correctIndex;
            })
            .map((q) => {
              const idx = questions.findIndex((item) => item.id === q.id);
              const picked = selectedMap[q.id];
              const checked = isQuestionRevealed(q);
              const isCorrect = checked && picked === q.correctIndex;

              return (
                <article
                  key={q.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-sky-900 font-mono-num">
                      {lang === 'ar' ? `سؤال ${idx + 1}` : `Question ${idx + 1}`}
                    </span>
                    {q.audioText && (
                      <button
                        type="button"
                        onClick={() => speakPhrase(q.audioText!)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'استماع للنطق' : 'Listen'}</span>
                      </button>
                    )}
                  </div>

                  <p className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed" dir="auto">
                    {q.prompt}
                  </p>

                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = picked === optIdx;
                      const isRightOpt = q.correctIndex === optIdx;
                      let cls =
                        'border-slate-200 bg-slate-50 text-slate-800 hover:bg-sky-50 hover:border-sky-300';
                      if (checked) {
                        if (isRightOpt) {
                          cls = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold';
                        } else if (isPicked && !isRightOpt) {
                          cls = 'border-rose-400 bg-rose-50 text-rose-900';
                        }
                      } else if (isPicked) {
                        cls = 'border-sky-700 bg-sky-50 text-sky-950 font-bold';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={examMode && examSubmitted}
                          onClick={() => {
                            setSelectedMap((prev) => ({ ...prev, [q.id]: optIdx }));
                            if (!examMode) {
                              setCheckedMap((prev) => ({ ...prev, [q.id]: true }));
                            }
                          }}
                          className={`w-full text-start px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border transition-colors flex items-center justify-between gap-2 ${cls}`}
                        >
                          <span dir="auto">{opt}</span>
                          {checked && isRightOpt && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {checked && isPicked && !isRightOpt && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {checked && (
                    <div
                      className={`p-3 rounded-xl text-xs leading-relaxed ${
                        isCorrect
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border border-amber-200 text-amber-950'
                      }`}
                    >
                      <p className="font-bold" dir="auto">
                        {isCorrect
                          ? lang === 'ar'
                            ? 'إجابة صحيحة! أحسنت'
                            : 'Correct answer!'
                          : lang === 'ar'
                          ? `الإجابة الصحيحة هي: ${q.options[q.correctIndex]}`
                          : `Correct answer: ${q.options[q.correctIndex]}`}
                      </p>
                      {q.explanationAr && (
                        <p className="mt-1" dir="auto">
                          {q.explanationAr}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
        </div>

        {/* Sticky Bottom Submit / Close Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
          {examMode && !examSubmitted ? (
            <button
              type="button"
              onClick={handleSubmitExam}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600"
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'ar'
                  ? `تسليم الامتحان وإظهار النتيجة وتصحيح الأخطاء (${answeredCount}/${questions.length})`
                  : `Submit Exam & Show Corrections (${answeredCount}/${questions.length})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إعادة الامتحان من البداية' : 'Retake Exam'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200"
          >
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
