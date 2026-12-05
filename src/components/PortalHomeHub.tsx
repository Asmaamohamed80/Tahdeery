import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Gamepad2,
  GraduationCap,
  KeyRound,
  Languages,
  Layers,
  Users,
} from 'lucide-react';
import type { AcademySettings, Lang, VisitorRole } from '../types';
import type { AppView } from './Header';
import type { UnlockedState } from '../utils/analyticsAndUnlock';
import { getRemainingDays } from '../utils/analyticsAndUnlock';
import {
  CLASSROOM_PHONICS_IMAGE,
  HERO_BANNER_IMAGE,
  HUB_KIDS_IMAGE,
  HUB_TEACHER_IMAGE,
  STORY_COVER_1,
} from '../data/starterCatalog';
import { IELTS_HERO_IMAGE } from '../data/ieltsCatalog';

interface PortalHomeHubProps {
  lang: Lang;
  settings: AcademySettings;
  visitorRole: VisitorRole;
  onSelectRole: (role: VisitorRole) => void;
  unlockedState: UnlockedState;
  onOpenCodeModal: () => void;
  onNavigateView: (view: AppView) => void;
  onNavigateSection: (sectionId: string) => void;
  counts: {
    grades: number;
    resources: number;
    packs: number;
    papers: number;
    stories: number;
    literatureWorks: number;
    germanBooklets: number;
    questionBank: number;
    courses: number;
    ieltsTests: number;
  };
}

export function PortalHomeHub({
  lang,
  settings,
  visitorRole,
  onSelectRole,
  unlockedState,
  onOpenCodeModal,
  onNavigateView,
  onNavigateSection,
  counts,
}: PortalHomeHubProps) {
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const portalCards: Array<{
    id: AppView;
    featuredFor: VisitorRole[];
    image: string;
    imageAlt: string;
    metaLine: string;
    title: string;
    description: string;
    ctaLabel: string;
    cardTint: string;
    ctaStyle: string;
    icon: typeof BookOpen;
  }> = [
    {
      id: 'curriculum',
      featuredFor: ['teacher', 'parent'],
      image: CLASSROOM_PHONICS_IMAGE,
      imageAlt:
        lang === 'ar'
          ? 'أطفال يتعلمون الإنجليزية بالبطاقات داخل الفصل'
          : 'Children practicing English phonics and worksheets in class',
      metaLine:
        lang === 'ar'
          ? `${counts.grades} صف دراسي · ${counts.packs} حزم تأسيس · ${counts.papers} أوراق وكتب`
          : `${counts.grades} Grades · ${counts.packs} Foundation Packs · ${counts.papers} Papers & Books`,
      title:
        lang === 'ar'
          ? 'المناهج وحزم التأسيس وأوراق المعلم'
          : 'Curriculum, Foundation Packs & School Papers',
      description:
        lang === 'ar'
          ? 'تحضير إلكتروني جاهز من رابعة ابتدائي حتى الثانوي، امتحانات، حزم تأسيس مرقّمة للأعمار الصغيرة، وكتب وسجلات المعلم.'
          : 'Ready lesson preps from Primary 4 to Secondary, exams, numbered early-learning packs, and official teacher books.',
      ctaLabel:
        lang === 'ar' ? 'افتح مكتبة المناهج والأوراق' : 'Explore Curriculum & Packs',
      cardTint: 'border-sky-200/90 hover:border-sky-400',
      ctaStyle:
        'bg-sky-800 hover:bg-sky-700 text-white shadow-[0_4px_0_0_#0c4a6e]',
      icon: BookOpen,
    },
    {
      id: 'kids',
      featuredFor: ['student', 'parent'],
      image: HUB_KIDS_IMAGE,
      imageAlt:
        lang === 'ar'
          ? 'أطفال يلعبون ألعاب الحروف والبرمجة والذكاء ببهجة'
          : 'Children joyfully exploring English games, coding tiles, and puzzles',
      metaLine:
        lang === 'ar'
          ? '4 ألعاب إنجليزي · برمجة للأطفال · اختبارات ذكاء · صنّاع القرار'
          : '4 English Games · Kids Coding · IQ Lab · Decision Quest',
      title:
        lang === 'ar'
          ? 'نادي الألعاب والذكاء والبرمجة للأطفال'
          : 'Kids English Play, Coding & IQ Adventure',
      description:
        lang === 'ar'
          ? 'عالم ممتع للأطفال يجمع بين ألعاب الصوتيات والمايك، مغامرة البرمجة، ألغاز الذكاء والذاكرة، وشهادات PDF مجانية فورية!'
          : 'A joyful kids zone packed with phonics & voice games, coding quests, memory challenges, and instant free PDF certificates!',
      ctaLabel:
        lang === 'ar' ? 'ادخل نادي الألعاب والعب الآن' : 'Enter Kids Play & Learn',
      cardTint: 'border-emerald-200/90 hover:border-emerald-400',
      ctaStyle:
        'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_4px_0_0_#065f46]',
      icon: Gamepad2,
    },
    {
      id: 'library',
      featuredFor: ['student', 'parent'],
      image: STORY_COVER_1,
      imageAlt:
        lang === 'ar'
          ? 'مكتبة القصص والأدب الإنجليزي ومحادثات الإيطالي والألماني والتركي بالـ MP3'
          : 'Illustrated stories, Shakespeare literature PDFs, and Italian/German/Turkish MP3 hub',
      metaLine:
        lang === 'ar'
          ? `${counts.stories} قصص · ${counts.literatureWorks} أدب وشكسبير PDF · ${counts.germanBooklets} إيطالي/ألماني/تركي MP3`
          : `${counts.stories} Stories · ${counts.literatureWorks} Lit PDFs · ${counts.germanBooklets} IT/DE/TR MP3`,
      title:
        lang === 'ar'
          ? 'القصص والأدب الإنجليزي ومحادثات اللغات (MP3)'
          : 'Stories, Shakespeare Literature & Languages (MP3)',
      description:
        lang === 'ar'
          ? 'قصص مصورة، وروايات شكسبير مبسّطة بمقدمة عربي وقاموس واختبارات سابقة PDF، مع محادثات الإيطالي (20+20) والألماني والتركي بالـ MP3 وكويزات تفاعلية.'
          : 'Illustrated stories, simplified Shakespeare PDFs with Arabic intros & past-exam quizzes, plus Italian (20+20), German & Turkish conversations with MP3 audio.',
      ctaLabel:
        lang === 'ar' ? 'تصفّح القصص والأدب واللغات' : 'Open Stories, Lit & Languages',
      cardTint: 'border-amber-200/90 hover:border-amber-400',
      ctaStyle:
        'bg-amber-600 hover:bg-amber-500 text-white shadow-[0_4px_0_0_#92400e]',
      icon: Languages,
    },
    {
      id: 'teachers',
      featuredFor: ['teacher'],
      image: HUB_TEACHER_IMAGE,
      imageAlt:
        lang === 'ar'
          ? 'مكتب المعلم مع التابلت والكويزات والشهادات'
          : 'Modern teacher studio with interactive quizzes and certificates',
      metaLine:
        lang === 'ar'
          ? `${counts.questionBank} سؤال في البنك · استوديو تحضير · شهادات AI · ${counts.courses} كورسات`
          : `${counts.questionBank} Bank MCQs · Prep Studio · AI Certs · ${counts.courses} Courses`,
      title:
        lang === 'ar'
          ? 'منصة المعلم والكويزات والشهادات والكورسات'
          : 'Teacher Quiz Studio, AI Certificates & Courses',
      description:
        lang === 'ar'
          ? 'أنشئ امتحان إلكتروني برابط سريع لطلابك مع تصحيح تلقائي، صمّم شهادات تقدير بصورة الطالب، واستكشف كورسات تطوير المعلمين.'
          : 'Create instant shareable student quizzes, design custom photo certificates, publish lesson preps, and explore partner courses.',
      ctaLabel:
        lang === 'ar' ? 'افتح أدوات المعلم والكورسات' : 'Open Teacher Tools & Courses',
      cardTint: 'border-indigo-200/90 hover:border-indigo-400',
      ctaStyle:
        'bg-indigo-700 hover:bg-indigo-600 text-white shadow-[0_4px_0_0_#312e81]',
      icon: GraduationCap,
    },
  ];

  const isHighlighted = (card: (typeof portalCards)[number]) =>
    visitorRole !== 'all' && card.featuredFor.includes(visitorRole);

  return (
    <div className="bg-slate-50 overflow-x-clip">
      {/* Compact Editorial + Friendly Hero */}
      <section className="py-8 sm:py-12 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 min-w-0 space-y-5">
              <p className="text-xs font-bold tracking-wide text-sky-900">
                {lang === 'ar'
                  ? 'أكاديمية تعليمية شاملة للمعلم والطالب وولي الأمر'
                  : 'All-in-One English, German & Interactive Play Academy'}
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-slate-900 leading-[1.2] text-balance">
                {lang === 'ar'
                  ? 'اختار بوابتك وابدأ فوراً: مناهج، ألعاب أطفال، قصص، وأدوات المعلم'
                  : 'Pick Your Portal & Start: Curriculum, Kids Play, Stories & Teacher Studio'}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                {lang === 'ar'
                  ? 'بدل البحث في صفحة طويلة، قسمنا المنصة إلى ٤ بوابات واضحة وممتعة؛ كل بوابة تفتح لك عالمها الخاص بأزرار مريحة للكبار ومبهجة للأطفال.'
                  : 'Instead of scrolling one endless page, everything is neatly organized into four inviting portals tailored for kids, parents, and teachers.'}
              </p>

              {/* Quick Role Guidance + Code Activation */}
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-2xl max-w-full">
                  <span className="inline-flex items-center gap-1.5 px-2.5 text-xs font-bold text-slate-600">
                    <Users className="w-3.5 h-3.5 text-sky-900" />
                    <span className="hidden sm:inline">
                      {lang === 'ar' ? 'أنا:' : 'I am a:'}
                    </span>
                  </span>
                  {(
                    [
                      ['all', lang === 'ar' ? 'الكل' : 'All'],
                      ['teacher', lang === 'ar' ? 'معلم' : 'Teacher'],
                      ['parent', lang === 'ar' ? 'ولي أمر' : 'Parent'],
                      ['student', lang === 'ar' ? 'طالب / طفل' : 'Student'],
                    ] as const
                  ).map(([roleKey, roleLabel]) => (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => onSelectRole(roleKey)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap ${
                        visitorRole === roleKey
                          ? 'bg-sky-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      }`}
                    >
                      {roleLabel}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenCodeModal}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-2xl border transition-all whitespace-nowrap ${
                    unlockedState.allPaid || unlockedState.ids.length > 0
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-white border-slate-300 text-slate-800 hover:border-sky-800 hover:text-sky-900'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تفعيل بكود' : 'Redeem Code'}</span>
                  {(unlockedState.allPaid || unlockedState.ids.length > 0) && (
                    <span className="text-[11px] text-emerald-700 font-mono-num">
                      ·{' '}
                      {unlockedState.allPaid
                        ? (() => {
                            const remDays = getRemainingDays(unlockedState.allPaidExpiresAtMs);
                            return remDays !== null
                              ? lang === 'ar'
                                ? `شامل (${remDays} يوم)`
                                : `VIP (${remDays}d)`
                              : lang === 'ar'
                              ? 'شامل'
                              : 'VIP';
                          })()
                        : unlockedState.ids.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 min-w-0">
              <figure className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
                <div className="aspect-[16/10] bg-slate-200 overflow-hidden">
                  <img
                    src={HERO_BANNER_IMAGE}
                    alt={
                      lang === 'ar'
                        ? 'تلاميذ يشاركون بحماس في حصة اللغة الإنجليزية'
                        : 'Students enjoying an interactive English lesson in class'
                    }
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="min-w-0 flex-1 font-semibold text-slate-800 truncate">
                    {lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold text-sky-900 shrink-0">
                    {counts.grades} {lang === 'ar' ? 'صفوف' : 'Grades'} · {counts.resources}+{' '}
                    {lang === 'ar' ? 'ملف' : 'Items'}
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Main 4 Illustrated Portal Cards (Image + Concise Summary + Big Tactile CTA) */}
      <section className="py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 text-balance">
                {lang === 'ar' ? 'بوابات المنصة الرئيسية' : 'Main Learning Portals'}
              </h2>
              <p className="text-sm text-slate-600">
                {lang === 'ar'
                  ? 'اضغط على الزر الكبير أسفل أي بطاقة للانتقال إلى صفحتها الكاملة.'
                  : 'Click any large button below to jump straight into that dedicated page.'}
              </p>
            </div>
            {visitorRole !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectRole('all')}
                className="text-xs font-bold text-sky-900 hover:underline underline-offset-4 self-start sm:self-auto"
              >
                {lang === 'ar' ? 'إلغاء تمييز الدور وعرض الكل' : 'Show all equally'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {portalCards.map((card) => {
              const Icon = card.icon;
              const highlighted = isHighlighted(card);
              const dimmed = visitorRole !== 'all' && !highlighted;

              return (
                <article
                  key={card.id}
                  className={`min-w-0 bg-white rounded-3xl border-2 overflow-hidden flex flex-col justify-between transition-all duration-200 ${
                    highlighted
                      ? `${card.cardTint} ring-4 ring-sky-100 shadow-md`
                      : dimmed
                      ? 'border-slate-200 opacity-85 hover:opacity-100'
                      : `${card.cardTint} shadow-sm hover:shadow-md`
                  }`}
                >
                  <div>
                    <div
                      onClick={() => onNavigateView(card.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onNavigateView(card.id);
                        }
                      }}
                      className="aspect-[16/9] bg-slate-100 overflow-hidden cursor-pointer group"
                    >
                      <img
                        src={card.image}
                        alt={card.imageAlt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>

                    <div className="p-5 sm:p-7 space-y-2.5">
                      <div className="min-w-0 flex items-center gap-2 text-xs font-semibold text-slate-500">
                        <Icon className="w-4 h-4 text-sky-900 shrink-0" />
                        <span className="min-w-0 truncate">{card.metaLine}</span>
                      </div>

                      <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                        {card.title}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 pb-6 sm:pb-7 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateView(card.id)}
                      className={`w-full py-3.5 px-4 sm:px-5 rounded-2xl text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 text-center active:translate-y-[2px] active:shadow-none hover:-translate-y-0.5 transition-all sm:whitespace-nowrap ${card.ctaStyle}`}
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowIcon className="w-5 h-5 shrink-0" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Dedicated Flagship IELTS Practice & Assessment Portal Banner */}
          <article className="bg-white rounded-3xl border-2 border-slate-200 hover:border-sky-400 overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm hover:shadow-md transition-all">
            <div
              onClick={() => onNavigateView('ielts')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigateView('ielts');
                }
              }}
              className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-slate-100 overflow-hidden cursor-pointer group"
            >
              <img
                src={IELTS_HERO_IMAGE}
                alt={
                  lang === 'ar'
                    ? 'طلاب جامعيون يتدربون على اختبارات أيلتس الأكاديمية والعامة'
                    : 'University learners practicing IELTS Academic and General mock exams'
                }
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="min-w-0 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                  <GraduationCap className="w-4 h-4 text-sky-900 shrink-0" />
                  <span className="font-mono-num">
                    {lang === 'ar'
                      ? `${counts.ieltsTests} اختبارات محاكاة أصلية · 5 تدريبات ذكية · تقرير أداء PDF وتصحيح AI`
                      : `${counts.ieltsTests} Full Mock Exams · 5 Skill Drills · PDF Band Reports & AI Examiners`}
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                  {lang === 'ar'
                    ? 'مركز اختبارات وتدريبات IELTS (الأكاديمي والعام)'
                    : 'IELTS Simulation, Targeted Drills & Diagnostic Coaching Hub'}
                </h3>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {lang === 'ar'
                    ? 'محاكاة كاملة للقراءة والاستماع باللكنات الإنجليزية والكتابة بالرسوم البيانية والتحدث بالمايك، مع تقرير أخطاء يظهر الإجابة الصحيحة والدليل من النص وخطة تحسين مجانية للاختبار الأول.'
                    : 'Complete Academic & General simulations for Reading, Listening, Writing charts, and Speaking mic practice with mistake-by-mistake evidence coaching.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateView('ielts')}
                  className="min-h-[46px] py-3 px-6 rounded-2xl text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 bg-sky-900 hover:bg-sky-800 text-white shadow-[0_4px_0_0_#0c4a6e] active:translate-y-[2px] active:shadow-none transition-all"
                >
                  <span>
                    {lang === 'ar' ? 'ابدأ اختبار IELTS المجاني وتدرب الآن' : 'Open IELTS Hub & Start Free Mock'}
                  </span>
                  <ArrowIcon className="w-5 h-5 shrink-0" />
                </button>
              </div>
            </div>
          </article>

          {/* Fast Direct Shortcuts to Key Sub-Sections */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <p className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-900" />
                <span>
                  {lang === 'ar'
                    ? 'اختصارات سريعة لأهم الأقسام الداخلية'
                    : 'Direct Shortcuts to Popular Features'}
                </span>
              </p>
              <span className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'ضغطة واحدة تنقلك للقسم المطلوب فوراً'
                  : 'One click jumps directly to the section'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4">
              <button
                type="button"
                onClick={() => onNavigateSection('ielts-hub')}
                className="min-w-0 p-3 sm:p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-start transition-colors flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {lang === 'ar' ? 'اختبارات IELTS' : 'IELTS Hub'}
                  </p>
                  <p className="text-[11px] text-amber-300 truncate">
                    {lang === 'ar' ? 'محاكاة + تقارير' : 'Mocks & reports'}
                  </p>
                </div>
                <ArrowIcon className="w-4 h-4 text-amber-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateSection('worksheet-library')}
                className="min-w-0 p-3 sm:p-3.5 rounded-2xl bg-sky-50/70 hover:bg-sky-100/80 border border-sky-200/80 text-start transition-colors flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {lang === 'ar' ? 'حزم التأسيس المرقّمة' : 'Foundation Packs'}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {lang === 'ar' ? 'حروف وأرقام وخط' : 'Phonics & tracing'}
                  </p>
                </div>
                <ArrowIcon className="w-4 h-4 text-sky-900 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateSection('english-literature')}
                className="min-w-0 p-3 sm:p-3.5 rounded-2xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/80 text-start transition-colors flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {lang === 'ar' ? 'أدب شكسبير PDF' : 'Shakespeare Lit'}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {lang === 'ar' ? 'مقدمة + قاموس + كويز' : 'Intro, glossary & quiz'}
                  </p>
                </div>
                <ArrowIcon className="w-4 h-4 text-indigo-800 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateSection('german-booklets')}
                className="min-w-0 p-3 sm:p-3.5 rounded-2xl bg-amber-50/70 hover:bg-amber-100/80 border border-amber-200/80 text-start transition-colors flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {lang === 'ar' ? 'إيطالي وألماني وتركي' : 'IT / DE / TR MP3'}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {lang === 'ar' ? 'محادثات + MP3 + كويز' : 'Audio & quizzes'}
                  </p>
                </div>
                <ArrowIcon className="w-4 h-4 text-amber-800 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateSection('certificates')}
                className="min-w-0 p-3 sm:p-3.5 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100/80 border border-emerald-200/80 text-start transition-colors flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {lang === 'ar' ? 'شهادات التقدير' : 'AI Certificates'}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {lang === 'ar' ? 'تُطبع بصورة الطالب' : 'Custom student awards'}
                  </p>
                </div>
                <Award className="w-4 h-4 text-emerald-700 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateSection('courses')}
                className="min-w-0 p-3 sm:p-3.5 rounded-2xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200/80 text-start transition-colors flex items-center justify-between gap-2 group"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {lang === 'ar' ? 'كورسات المعلمين' : 'Teacher Courses'}
                  </p>
                  <p className="text-[11px] text-slate-600 truncate">
                    {lang === 'ar' ? 'شراكات تدريبية معتمدة' : 'Certified tracks'}
                  </p>
                </div>
                <ArrowIcon className="w-4 h-4 text-indigo-800 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
