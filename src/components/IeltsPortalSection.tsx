import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  FileBarChart2,
  GraduationCap,
  Headphones,
  KeyRound,
  Lock,
  PenTool,
  Play,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  AcademySettings,
  IeltsAttemptReport,
  IeltsDrillModule,
  IeltsTest,
  Lang,
  PaymentIntent,
} from '../types';
import {
  getRemainingDays,
  isIeltsPassActive,
  isItemUnlocked,
  loadIeltsAttemptHistory,
  saveIeltsAttemptToHistory,
  type UnlockedState,
} from '../utils/analyticsAndUnlock';
import { isIeltsAnswerCorrect } from '../utils/ieltsScoring';
import { IELTS_DRILL_MODULES, IELTS_HERO_IMAGE } from '../data/ieltsCatalog';
import { IeltsExamRunner } from './ielts/IeltsExamRunner';
import { IeltsPerformanceReport } from './ielts/IeltsPerformanceReport';

interface IeltsPortalSectionProps {
  lang: Lang;
  settings: AcademySettings;
  tests: IeltsTest[];
  unlockedState: UnlockedState;
  isAdmin: boolean;
  onRequestPayment: (intent: PaymentIntent) => void;
  onOpenCodeModal: () => void;
  onOpenAdminIelts: () => void;
}

type HubTab = 'exams' | 'drills' | 'reports';

export function IeltsPortalSection({
  lang,
  settings,
  tests,
  unlockedState,
  isAdmin,
  onRequestPayment,
  onOpenCodeModal,
  onOpenAdminIelts,
}: IeltsPortalSectionProps) {
  const [hubTab, setHubTab] = useState<HubTab>('exams');
  const [moduleFilter, setModuleFilter] = useState<'all' | 'academic' | 'general'>('all');
  const [activeTest, setActiveTest] = useState<IeltsTest | null>(null);
  const [selectedReport, setSelectedReport] = useState<IeltsAttemptReport | null>(null);
  const [attemptHistory, setAttemptHistory] = useState<IeltsAttemptReport[]>(() =>
    loadIeltsAttemptHistory<IeltsAttemptReport>()
  );

  // Interactive Drill Lab state
  const [activeDrill, setActiveDrill] = useState<IeltsDrillModule>(IELTS_DRILL_MODULES[0]);
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [drillChecked, setDrillChecked] = useState<Record<string, boolean>>({});

  const passActive = isIeltsPassActive(unlockedState);
  const passDaysLeft = getRemainingDays(unlockedState.ieltsAllExpiresAtMs);
  const singlePrice = settings.ieltsMockPriceEgp ?? 60;
  const monthlyPrice = settings.ieltsMonthlyPriceEgp ?? 175;
  const quarterlyPrice = settings.ieltsQuarterlyPriceEgp ?? 320;

  const filteredTests = useMemo(() => {
    const sorted = [...tests].sort((a, b) => (a.testNumber || 0) - (b.testNumber || 0));
    if (moduleFilter === 'all') return sorted;
    return sorted.filter((item) => item.moduleType === moduleFilter);
  }, [tests, moduleFilter]);

  const handleAttemptSaved = (report: IeltsAttemptReport) => {
    const next = saveIeltsAttemptToHistory(report);
    setAttemptHistory(next);
  };

  const speakDrillAudio = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  };

  const academyName = lang === 'ar' ? settings.academyNameAr : settings.academyNameEn;

  // Focused Exam Workspace
  if (activeTest) {
    return (
      <section id="ielts-hub" className="py-8 sm:py-12 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <IeltsExamRunner
            test={activeTest}
            lang={lang}
            unlockedState={unlockedState}
            academyName={academyName}
            logoDataUrl={settings.logoDataUrl}
            onJumpToDrills={() => {
              setActiveTest(null);
              setSelectedReport(null);
              setHubTab('drills');
            }}
            onAttemptSaved={handleAttemptSaved}
            onExit={() => setActiveTest(null)}
          />
        </div>
      </section>
    );
  }

  // Focused Report View
  if (selectedReport) {
    return (
      <section id="ielts-hub" className="py-8 sm:py-12 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <IeltsPerformanceReport
            report={selectedReport}
            lang={lang}
            academyName={academyName}
            logoDataUrl={settings.logoDataUrl}
            onJumpToDrills={() => {
              setSelectedReport(null);
              setHubTab('drills');
            }}
            onBackToCatalog={() => setSelectedReport(null)}
          />
        </div>
      </section>
    );
  }

  return (
    <div id="ielts-hub" className="bg-slate-50">
      {/* Editorial Hero Section */}
      <section className="py-8 sm:py-12 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold tracking-wide text-sky-900 flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'مركز محاكاة وتدريب IELTS · Academic & General'
                      : 'IELTS Simulation & Coaching Center · Academic & General'}
                  </span>
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdminIelts}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'توليد وإدارة اختبارات IELTS' : 'Manage IELTS Tests'}</span>
                  </button>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-tight text-balance">
                {lang === 'ar'
                  ? 'اختبارات محاكاة حقيقية + تدريبات ذكية + تقرير أداء يصحح أخطاءك بالدليل'
                  : 'Authentic Mock Exams, Targeted Skill Drills & Evidence-Based Coaching'}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {lang === 'ar'
                  ? `${tests.length} اختبارات محاكاة أصلية كاملة (أكاديمي وعام) مع ${IELTS_DRILL_MODULES.length} وحدات تدريب مركّزة على التريكات، ومصحح ذكي للكتابة والتحدث، وتقرير أداء PDF يوضح لك الإجابة الصحيحة والدليل لكل خطأ.`
                  : `${tests.length} original full mock tests (Academic & General), ${IELTS_DRILL_MODULES.length} precision skill drills, AI Writing & Speaking examiners, and downloadable PDF diagnostic reports.`}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {passActive ? (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? `باقة IELTS الشاملة مفعّلة${passDaysLeft !== null ? ` (${passDaysLeft} يوم متبقي)` : ''}`
                        : `IELTS All-Access Pass Active${passDaysLeft !== null ? ` (${passDaysLeft}d left)` : ''}`}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestPayment({
                        itemType: 'ielts',
                        itemTitle:
                          lang === 'ar'
                            ? `باقة IELTS الشاملة لمدة 30 يوماً (${tests.length} اختبارات + تقارير)`
                            : `IELTS 30-Day All-Access Pass (${tests.length} Mock Exams)`,
                        amountEgp: monthlyPrice,
                        targetType: 'ielts_all',
                        targetId: 'all_ielts',
                        durationDays: 30,
                        extraNote: '30-Day IELTS Pass — Unlocks all Academic & General tests + 6 AI Writing/Speaking gradings/day.',
                      })
                    }
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-xl shadow-[0_3px_0_0_#0c4a6e] hover:bg-sky-800 active:translate-y-px transition-all"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? `افتح كل اختبارات IELTS لمدة شهر · ${monthlyPrice} ج.م`
                        : `Unlock All IELTS Tests (30d) · ${monthlyPrice} EGP`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenCodeModal}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  <KeyRound className="w-4 h-4 text-sky-900 shrink-0" />
                  <span>{lang === 'ar' ? 'تفعيل بكود' : 'Redeem Code'}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0">
              <figure className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
                <div className="aspect-[16/10] bg-slate-200 overflow-hidden">
                  <img
                    src={IELTS_HERO_IMAGE}
                    alt={
                      lang === 'ar'
                        ? 'طلاب يتدربون على اختبارات IELTS الأكاديمية والعامة'
                        : 'Students preparing for Academic and General IELTS mock exams'
                    }
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">
                    {lang === 'ar' ? 'اختبار أول مجاني + تقارير PDF فورية' : '1st Full Exam Free + Instant PDF Reports'}
                  </span>
                  <span className="font-mono-num font-bold text-sky-900">Band 0.0 – 9.0</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <section className="py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Pricing Comparison Strip when not yet VIP */}
          {!passActive && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-500">
                    {lang === 'ar' ? 'اختبار فردي واحد' : 'Single Mock Exam'}
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 font-mono-num">
                    {singlePrice} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {lang === 'ar'
                      ? 'افتح أي اختبار محاكاة مدفوع بمفرده (قراءة + استماع + تقرير الأداء + مصحح AI).'
                      : 'Unlock any paid mock exam individually with full report & coaching.'}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-sky-900">
                  {lang === 'ar' ? 'اختار الاختبار من القائمة بالأسفل' : 'Pick any test card below'}
                </span>
              </div>

              <div className="bg-sky-950 text-white border border-sky-900 rounded-2xl p-5 flex flex-col justify-between gap-3 shadow-sm">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-amber-300">
                    {lang === 'ar' ? 'الأكثر توفيراً · اشتراك 30 يوماً' : 'Best Value · 30-Day Pass'}
                  </p>
                  <p className="text-2xl font-extrabold font-mono-num">
                    {monthlyPrice} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                  <p className="text-xs text-sky-100 leading-relaxed">
                    {lang === 'ar'
                      ? `يفتح كل الـ ${tests.length} اختبارات (أكاديمي وعام) + 6 تقييمات AI للكتابة والتحدث يومياً.`
                      : `Unlocks all ${tests.length} tests + 6 daily AI Writing & Speaking evaluations.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onRequestPayment({
                      itemType: 'ielts',
                      itemTitle:
                        lang === 'ar'
                          ? `باقة IELTS الشاملة (30 يوم) — كل الاختبارات`
                          : `IELTS 30-Day All-Access Pass`,
                      amountEgp: monthlyPrice,
                      targetType: 'ielts_all',
                      targetId: 'all_ielts',
                      durationDays: 30,
                    })
                  }
                  className="min-h-[44px] w-full px-4 py-2 text-xs font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors"
                >
                  {lang === 'ar' ? 'اشترك 30 يوم بفودافون كاش' : 'Unlock 30-Day Pass'}
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-emerald-700">
                    {lang === 'ar' ? 'باقة المعسكر المكثف · 90 يوماً' : 'Intensive Prep · 90-Day Pass'}
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 font-mono-num">
                    {quarterlyPrice} {lang === 'ar' ? 'ج.م' : 'EGP'}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {lang === 'ar'
                      ? 'مثالية لمن يحضّر للامتحان الرسمي خلال 3 أشهر — شاملة كل الاختبارات الجديدة المضافة.'
                      : 'Ideal for 3-month exam prep — includes every newly added Academic & General exam.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onRequestPayment({
                      itemType: 'ielts',
                      itemTitle:
                        lang === 'ar'
                          ? `باقة IELTS المكثفة (90 يوم) — كل الاختبارات`
                          : `IELTS 90-Day Intensive Pass`,
                      amountEgp: quarterlyPrice,
                      targetType: 'ielts_all',
                      targetId: 'all_ielts',
                      durationDays: 90,
                    })
                  }
                  className="min-h-[44px] w-full px-4 py-2 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-600 rounded-xl transition-colors"
                >
                  {lang === 'ar' ? 'اشترك 90 يوم بفودافون كاش' : 'Unlock 90-Day Pass'}
                </button>
              </div>
            </div>
          )}

          {/* 3 Clean Portal Mode Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHubTab('exams')}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-extrabold rounded-xl border transition-colors ${
                  hubTab === 'exams'
                    ? 'bg-sky-900 text-white border-sky-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `اختبارات المحاكاة (${tests.length})`
                    : `Full Mock Exams (${tests.length})`}
                </span>
              </button>

              <button
                type="button"
                id="ielts-drills"
                onClick={() => setHubTab('drills')}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-extrabold rounded-xl border transition-colors ${
                  hubTab === 'drills'
                    ? 'bg-sky-900 text-white border-sky-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `التدريبات المركّزة (${IELTS_DRILL_MODULES.length})`
                    : `Skill Drills (${IELTS_DRILL_MODULES.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setHubTab('reports')}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-extrabold rounded-xl border transition-colors ${
                  hubTab === 'reports'
                    ? 'bg-sky-900 text-white border-sky-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <FileBarChart2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? `سجل تقارير الأداء (${attemptHistory.length})`
                    : `Performance Reports (${attemptHistory.length})`}
                </span>
              </button>
            </div>

            {hubTab === 'exams' && (
              <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl">
                {(
                  [
                    ['all', lang === 'ar' ? 'الكل' : 'All Modules'],
                    ['academic', 'Academic'],
                    ['general', 'General Training'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setModuleFilter(k)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                      moduleFilter === k
                        ? 'bg-sky-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* TAB 1: FULL MOCK EXAMS */}
          {hubTab === 'exams' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTests.map((test) => {
                const unlocked =
                  !test.isPaid ||
                  test.priceEgp <= 0 ||
                  isItemUnlocked(unlockedState, test.id, 'ielts_test');
                const readingQs = test.readingSections.reduce((s, x) => s + x.questions.length, 0);
                const listeningQs = test.listeningParts.reduce((s, x) => s + x.questions.length, 0);

                return (
                  <article
                    key={test.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-extrabold text-sky-900 font-mono-num">
                          #{test.testNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-700">
                          {test.moduleType === 'academic' ? 'Academic' : 'General Training'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            !test.isPaid || test.priceEgp <= 0
                              ? 'font-bold text-emerald-700'
                              : unlocked
                              ? 'font-bold text-emerald-700'
                              : 'font-bold text-amber-700 font-mono-num'
                          }
                        >
                          {!test.isPaid || test.priceEgp <= 0
                            ? lang === 'ar'
                              ? 'مجاني بالكامل'
                              : 'Free Starter'
                            : unlocked
                            ? lang === 'ar'
                              ? 'مفعّل'
                              : 'Unlocked'
                            : `${test.priceEgp || singlePrice} ${lang === 'ar' ? 'ج.م' : 'EGP'}`}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
                        {lang === 'ar' ? test.titleAr : test.titleEn}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {lang === 'ar' ? test.summaryAr : test.summaryEn}
                      </p>

                      <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500 font-mono-num">
                        <span>{readingQs} Reading Qs</span>
                        <span aria-hidden="true">·</span>
                        <span>{listeningQs} Listening Qs</span>
                        <span aria-hidden="true">·</span>
                        <span>{test.writingTasks.length} Writing</span>
                        <span aria-hidden="true">·</span>
                        <span>{test.speakingParts.length} Speaking</span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTest(test);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 transition-colors"
                        >
                          <Play className="w-4 h-4 shrink-0" />
                          <span>
                            {!test.isPaid || test.priceEgp <= 0
                              ? lang === 'ar'
                                ? 'ابدأ الاختبار المجاني الآن'
                                : 'Start Free Mock Exam'
                              : lang === 'ar'
                              ? 'ابدأ الاختبار + تقرير الأداء'
                              : 'Start Mock Exam'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestPayment({
                              itemType: 'ielts',
                              itemTitle: lang === 'ar' ? test.titleAr : test.titleEn,
                              amountEgp: test.priceEgp || singlePrice,
                              targetType: 'ielts_test',
                              targetId: test.id,
                              extraNote: `Single IELTS Mock Exam (${test.moduleType})`,
                            })
                          }
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors"
                        >
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? `ادفع وافتح الاختبار · ${test.priceEgp || singlePrice} ج.م`
                              : `Unlock Test · ${test.priceEgp || singlePrice} EGP`}
                          </span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* TAB 2: TARGETED SKILL DRILLS (ZERO-API INTERACTIVE COACHING) */}
          {hubTab === 'drills' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Drill Selector Sidebar */}
              <div className="lg:col-span-4 space-y-2.5">
                {IELTS_DRILL_MODULES.map((mod) => {
                  const selected = activeDrill.id === mod.id;
                  const SkillIcon =
                    mod.skill === 'reading'
                      ? BookOpen
                      : mod.skill === 'listening'
                      ? Headphones
                      : PenTool;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => setActiveDrill(mod)}
                      className={`w-full text-start p-4 rounded-2xl border transition-colors space-y-1.5 ${
                        selected
                          ? 'bg-sky-900 text-white border-sky-900'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-bold ${
                            selected ? 'text-amber-300' : 'text-sky-900'
                          }`}
                        >
                          <SkillIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'ar' ? mod.focusTagAr : mod.focusTagEn}</span>
                        </span>
                        <span className="font-mono-num text-[11px] opacity-80">
                          {mod.items.length} Qs
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold leading-snug">
                        {lang === 'ar' ? mod.titleAr : mod.titleEn}
                      </h3>
                      <p
                        className={`text-xs leading-relaxed ${
                          selected ? 'text-sky-100' : 'text-slate-600'
                        }`}
                      >
                        {lang === 'ar' ? mod.subtitleAr : mod.subtitleEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Drill Lab */}
              <div className="lg:col-span-8 space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-emerald-700">
                      {lang === 'ar' ? 'تدريب مجاني بدون استهلاك API · توجيه فوري' : 'Free Interactive Coaching Drill'}
                    </p>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {lang === 'ar' ? activeDrill.titleAr : activeDrill.titleEn}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-slate-600 font-mono-num">
                    {activeDrill.items.length} {lang === 'ar' ? 'تمارين دقيقة' : 'Targeted Exercises'}
                  </span>
                </div>

                {activeDrill.items.map((item, idx) => {
                  const q = item.question;
                  const studentAns = drillAnswers[item.id] || '';
                  const isChecked = Boolean(drillChecked[item.id]);
                  const ok = isChecked && isIeltsAnswerCorrect(studentAns, q.acceptedAnswers);
                  const tfChoices =
                    q.questionType === 'tfng'
                      ? ['TRUE', 'FALSE', 'NOT GIVEN']
                      : q.questionType === 'ynng'
                      ? ['YES', 'NO', 'NOT GIVEN']
                      : null;

                  return (
                    <article
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-sky-900 font-mono-num">
                          Drill #{idx + 1}
                        </span>
                        {item.isListeningAudio && (
                          <button
                            type="button"
                            onClick={() => speakDrillAudio(item.miniPassageOrScript)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-xl hover:bg-slate-800"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'استمع للجملة الصوتية' : 'Play Audio Clip'}</span>
                          </button>
                        )}
                      </div>

                      {(!item.isListeningAudio || isChecked) && (
                        <div
                          dir="ltr"
                          className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs sm:text-sm text-slate-800 leading-relaxed"
                        >
                          {item.miniPassageOrScript}
                        </div>
                      )}

                      <p dir="ltr" className="text-sm font-extrabold text-slate-900">
                        {q.prompt}
                      </p>

                      {tfChoices ? (
                        <div dir="ltr" className="grid grid-cols-3 gap-2">
                          {tfChoices.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setDrillAnswers((prev) => ({ ...prev, [item.id]: opt }));
                                setDrillChecked((prev) => ({ ...prev, [item.id]: true }));
                              }}
                              className={`min-h-[42px] px-3 py-2 text-xs font-extrabold rounded-xl border transition-colors ${
                                studentAns === opt
                                  ? 'bg-sky-900 text-white border-sky-900'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : q.options && q.options.length > 0 ? (
                        <div dir="ltr" className="space-y-2">
                          {q.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setDrillAnswers((prev) => ({ ...prev, [item.id]: opt }));
                                setDrillChecked((prev) => ({ ...prev, [item.id]: true }));
                              }}
                              className={`w-full min-h-[42px] text-left px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors ${
                                studentAns === opt
                                  ? 'bg-sky-50 text-sky-950 border-sky-900 ring-1 ring-sky-900'
                                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div dir="ltr" className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={studentAns}
                            onChange={(e) =>
                              setDrillAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder={q.wordLimitHint || 'Type exact answer...'}
                            className="flex-1 min-h-[44px] px-3.5 py-2 text-sm font-semibold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDrillChecked((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="min-h-[44px] px-5 py-2 text-xs font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800 shrink-0"
                          >
                            {lang === 'ar' ? 'تحقق من الإجابة' : 'Check Answer'}
                          </button>
                        </div>
                      )}

                      {isChecked && (
                        <div
                          className={`rounded-xl border p-4 space-y-2 text-xs leading-relaxed ${
                            ok
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                              : 'bg-rose-50 border-rose-200 text-rose-950'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
                            <span className="inline-flex items-center gap-1.5">
                              {ok ? (
                                <>
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <span>{lang === 'ar' ? 'إجابة صحيحة!' : 'Correct!'}</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                  <span>
                                    {lang === 'ar'
                                      ? `الصحيح هو: ${q.acceptedAnswers[0]}`
                                      : `Correct Answer: ${q.acceptedAnswers[0]}`}
                                  </span>
                                </>
                              )}
                            </span>
                          </div>
                          <p dir="ltr" className="italic bg-white/80 border border-slate-200 rounded-lg p-2.5 text-slate-800">
                            Evidence: &ldquo;{q.evidenceQuote}&rdquo;
                          </p>
                          <p>{lang === 'ar' ? q.explanationAr : q.explanationEn}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SAVED PERFORMANCE REPORTS */}
          {hubTab === 'reports' && (
            <div className="space-y-4">
              {attemptHistory.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <Award className="w-10 h-10 text-sky-900 mx-auto" />
                  <h3 className="text-base font-extrabold text-slate-900">
                    {lang === 'ar' ? 'لا توجد تقارير محفوظة بعد' : 'No Saved Performance Reports Yet'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                    {lang === 'ar'
                      ? 'ابدأ بالاختبار الأول المجاني واضغط «إنهاء وعرض التقرير» ليظهر هنا تحليل درجتك (Band Score) وخطة تحسينك وأخطائك.'
                      : 'Complete the free starter mock exam to generate your diagnostic Band Score report and mistake coaching.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setHubTab('exams')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800"
                  >
                    <Play className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'عرض اختبارات المحاكاة' : 'Browse Mock Exams'}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {attemptHistory.map((rep) => (
                    <article
                      key={rep.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-bold text-sky-900">
                            {rep.moduleType === 'academic' ? 'Academic' : 'General Training'}
                          </span>
                          <span className="font-mono-num">
                            {new Date(rep.completedAtIso).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900">
                          {lang === 'ar' ? rep.testTitleAr : rep.testTitleEn}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num text-slate-700">
                          <span className="font-extrabold text-amber-700">
                            Overall {rep.overallBand.toFixed(1)}
                          </span>
                          <span>R: {rep.readingBand?.toFixed(1) ?? '--'}</span>
                          <span>L: {rep.listeningBand?.toFixed(1) ?? '--'}</span>
                          <span>W: {rep.writingBand?.toFixed(1) ?? '--'}</span>
                          <span>S: {rep.speakingBand?.toFixed(1) ?? '--'}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedReport(rep)}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-extrabold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 transition-colors"
                      >
                        <FileBarChart2 className="w-4 h-4 shrink-0" />
                        <span>
                          {lang === 'ar'
                            ? 'فتح التقرير الكامل ومراجعة الأخطاء + PDF'
                            : 'Open Full Coaching Report & PDF'}
                        </span>
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
