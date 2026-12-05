export type Lang = 'ar' | 'en';

export type ResourceCategory = 'prep' | 'exam' | 'worksheet' | 'activity';

export type WorksheetLevel = 'age_3_5' | 'age_5_7' | 'primary' | 'prep_sec';

export type WorksheetTrack =
  | 'arabic_letters'
  | 'english_letters'
  | 'numbers'
  | 'writing_skills'
  | 'general';

export interface WorksheetPack {
  id: string;
  packNumber: number;
  levelId: WorksheetLevel;
  track: WorksheetTrack;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  isPaid: boolean;
  priceEgp: number;
  allowWhiteLabel: boolean;
  authorUid: string;
  createdAt?: unknown;
}

export interface WorksheetPackItem {
  id: string;
  packId: string;
  itemOrder: number;
  titleEn: string;
  titleAr: string;
  kind: 'worksheet' | 'activity';
  isFreeSample: boolean;
  contentText: string;
  fileName?: string;
  fileDataUrl?: string;
  externalUrl?: string;
  authorUid: string;
  createdAt?: unknown;
}

export interface GradeInfo {
  id: string;
  stage: 'primary' | 'prep' | 'secondary';
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
}

export interface AcademySettings {
  academyNameEn: string;
  academyNameAr: string;
  logoDataUrl?: string;
  instapayHandle: string;
  instapayUrl?: string;
  vodafoneCashNumber?: string;
  whatsappNumber: string;
  contactEmail?: string;
  whiteLabelPriceEgp: number;
  aiCertificatePriceEgp: number;
  quizTermPriceEgp?: number;
  storiesBundleEnabled?: boolean;
  storiesBundlePriceEgp?: number;
  termPromoEnabled?: boolean;
  termPromoTitleAr?: string;
  termPromoTitleEn?: string;
  termPromoSubtitleAr?: string;
  termPromoSubtitleEn?: string;
  termPromoDurationDays?: number;
  ieltsMockPriceEgp?: number;
  ieltsMonthlyPriceEgp?: number;
  ieltsQuarterlyPriceEgp?: number;
  literatureBundleEnabled?: boolean;
  literatureBundlePriceEgp?: number;
  seeded: boolean;
  updatedAt?: unknown;
}

export type CourseTrack = 'phonics' | 'methodology' | 'ai_teaching' | 'career';

export interface AffiliateCourse {
  id: string;
  titleEn: string;
  titleAr: string;
  provider: string;
  track: CourseTrack;
  descriptionEn: string;
  descriptionAr: string;
  durationLabel: string;
  affiliateUrl: string;
  authorUid: string;
  createdAt?: unknown;
}

export interface QuizQuestionItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuestionBankItem {
  id: string;
  gradeId: string;
  unitLabel: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  authorUid: string;
  createdAt?: unknown;
}

export interface TeacherQuiz {
  id: string;
  title: string;
  gradeLabel: string;
  teacherName: string;
  schoolOrCenter?: string;
  isTrial: boolean;
  isPublished: boolean;
  timeLimitMinutes: number;
  questions: QuizQuestionItem[];
  ownerUid: string;
  createdAt?: unknown;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizOwnerUid: string;
  studentName: string;
  studentGroup?: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  answers: number[];
  submittedAt?: unknown;
}

export interface TeacherSubscription {
  id: string;
  ownerUid: string;
  teacherName: string;
  teacherEmail?: string;
  termLabel: string;
  active: boolean;
  durationDays?: number;
  expiresAtMs?: number;
  activatedByUid: string;
  activatedAt?: unknown;
}

export interface GradeResource {
  id: string;
  gradeId: string;
  category: ResourceCategory;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  isInteractive: boolean;
  isPaid: boolean;
  priceEgp: number;
  allowWhiteLabel: boolean;
  contentText: string;
  fileName?: string;
  fileDataUrl?: string;
  externalUrl?: string;
  authorUid: string;
  createdAt?: unknown;
}

export interface StoryItem {
  id: string;
  titleEn: string;
  titleAr: string;
  levelLabel: string;
  summaryEn: string;
  summaryAr: string;
  previewExcerpt: string;
  quizJson?: string;
  coverUrl: string;
  isPaid: boolean;
  priceEgp: number;
  fileName?: string;
  fileDataUrl?: string;
  externalUrl?: string;
  authorUid: string;
  createdAt?: unknown;
}

export interface OfficialPaper {
  id: string;
  titleEn: string;
  titleAr: string;
  categoryEn: string;
  categoryAr: string;
  descriptionEn: string;
  descriptionAr: string;
  contentText: string;
  coverUrl?: string;
  fileName?: string;
  fileDataUrl?: string;
  externalUrl?: string;
  isPaid: boolean;
  priceEgp: number;
  authorUid: string;
  createdAt?: unknown;
}

export type LanguageTrack = 'de' | 'it' | 'tr';

export interface SimpleQuizQuestion {
  id: string;
  prompt: string;
  audioText?: string;
  options: string[];
  correctIndex: number;
  explanationAr?: string;
}

export interface GermanConversationBooklet {
  id: string;
  language?: LanguageTrack;
  titleEn: string;
  titleAr: string;
  levelLabel: string;
  topicEn: string;
  topicAr: string;
  descriptionEn: string;
  descriptionAr: string;
  sampleDialogue: string;
  contentText: string;
  coverUrl?: string;
  fileName?: string;
  fileDataUrl?: string;
  externalUrl?: string;
  audioFileName?: string;
  audioDataUrl?: string;
  audioExternalUrl?: string;
  quizJson?: string;
  isPaid: boolean;
  priceEgp: number;
  authorUid: string;
  createdAt?: unknown;
}

export interface LiteratureWork {
  id: string;
  titleEn: string;
  titleAr: string;
  authorName: string;
  genre: 'drama' | 'novel' | 'poetry';
  levelLabel: string;
  arabicIntro: string;
  glossarySample: string;
  previewExcerpt: string;
  contentText: string;
  quizJson?: string;
  coverUrl?: string;
  fileName?: string;
  fileDataUrl?: string;
  externalUrl?: string;
  isPaid: boolean;
  priceEgp: number;
  authorUid: string;
  createdAt?: unknown;
}

export interface NewsItem {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  tagEn: string;
  tagAr: string;
  authorUid: string;
  createdAt?: unknown;
}

export interface TeacherPrep {
  id: string;
  teacherName: string;
  schoolOrCenter?: string;
  gradeLabel: string;
  unitTitle: string;
  lessonTitle: string;
  objectives: string;
  warmUp?: string;
  vocabulary?: string;
  procedures: string;
  assessment?: string;
  homework?: string;
  ownerUid: string;
  createdAt?: unknown;
}

export interface OrderRecord {
  id: string;
  itemType:
    | 'activity'
    | 'worksheet'
    | 'worksheet_pack'
    | 'exam'
    | 'story'
    | 'story_bundle'
    | 'whitelabel'
    | 'certificate'
    | 'paper'
    | 'quiz_term'
    | 'german_booklet'
    | 'literature'
    | 'ielts'
    | 'general';
  itemTitle: string;
  amountEgp: number;
  customerName: string;
  requestedCategory?: string;
  customerMessage?: string;
  customBrandingName?: string;
  instapayRef?: string;
  status: 'pending_whatsapp' | 'confirmed';
  ownerUid: string;
  createdAt?: unknown;
}

export type VisitorRole = 'all' | 'teacher' | 'student' | 'parent';

export interface ActivationCode {
  id: string;
  code: string;
  targetType:
    | 'resource'
    | 'pack'
    | 'story'
    | 'stories_bundle'
    | 'paper'
    | 'german_booklet'
    | 'literature'
    | 'ielts_test'
    | 'ielts_all'
    | 'all_paid';
  targetId: string;
  targetTitle: string;
  note?: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
  durationDays?: number;
  expiresAtMs?: number;
  createdByUid: string;
  createdAt?: unknown;
}

export interface AnalyticsEvent {
  id: string;
  eventType: 'page_visit' | 'file_download' | 'interactive_start' | 'code_redeem';
  section: string;
  itemTitle: string;
  itemId?: string;
  deviceType: 'mobile' | 'desktop';
  lang: Lang;
  dayKey: string;
  createdAt?: unknown;
}

export interface PaymentIntent {
  itemType: OrderRecord['itemType'];
  itemTitle: string;
  amountEgp: number;
  targetType?: ActivationCode['targetType'];
  targetId?: string;
  durationDays?: number;
  allowCustomBranding?: boolean;
  defaultBrandingName?: string;
  extraNote?: string;
  onUnlockedDownload?: (customBrandingName?: string) => void;
}

export type IeltsModuleType = 'academic' | 'general';

export type IeltsQuestionType = 'mcq' | 'tfng' | 'ynng' | 'gap_fill' | 'matching';

export interface IeltsQuestion {
  id: string;
  questionType: IeltsQuestionType;
  prompt: string;
  options?: string[];
  acceptedAnswers: string[];
  wordLimitHint?: string;
  evidenceQuote: string;
  explanationAr: string;
  explanationEn: string;
  strategyTipAr?: string;
}

export interface IeltsPassageParagraph {
  label: string;
  text: string;
}

export interface IeltsReadingSection {
  id: string;
  sectionNumber: number;
  title: string;
  subtitle?: string;
  timeRecommendationMinutes: number;
  paragraphs: IeltsPassageParagraph[];
  questions: IeltsQuestion[];
}

export interface IeltsListeningLine {
  speaker: string;
  text: string;
  accent?: 'en-GB' | 'en-US' | 'en-AU';
}

export interface IeltsListeningPart {
  id: string;
  partNumber: number;
  title: string;
  contextNote: string;
  dialogue: IeltsListeningLine[];
  questions: IeltsQuestion[];
}

export interface IeltsChartSpec {
  chartType: 'line' | 'bar' | 'table';
  title: string;
  unitLabel: string;
  categories: string[];
  series: Array<{ name: string; color: string; values: number[] }>;
}

export interface IeltsWritingTask {
  taskNumber: 1 | 2;
  title: string;
  prompt: string;
  minWords: number;
  recommendedMinutes: number;
  chartSpec?: IeltsChartSpec;
  modelOutlinePoints: string[];
  usefulPhrases: string[];
}

export interface IeltsSpeakingPart {
  partNumber: 1 | 2 | 3;
  title: string;
  topic: string;
  prepSeconds?: number;
  speakSeconds: number;
  questions: string[];
  cueCardBullets?: string[];
  band8TipAr: string;
}

export interface IeltsTest {
  id: string;
  testNumber: number;
  moduleType: IeltsModuleType;
  titleEn: string;
  titleAr: string;
  levelBandHint: string;
  summaryEn: string;
  summaryAr: string;
  isPaid: boolean;
  priceEgp: number;
  readingSections: IeltsReadingSection[];
  listeningParts: IeltsListeningPart[];
  writingTasks: IeltsWritingTask[];
  speakingParts: IeltsSpeakingPart[];
  authorUid: string;
  createdAt?: unknown;
}

export interface IeltsDrillItem {
  id: string;
  miniPassageOrScript: string;
  isListeningAudio?: boolean;
  question: IeltsQuestion;
}

export interface IeltsDrillModule {
  id: string;
  skill: 'reading' | 'listening' | 'writing';
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  focusTagAr: string;
  focusTagEn: string;
  items: IeltsDrillItem[];
}

export interface IeltsWritingAiEvaluation {
  overallBand: number;
  criteria: {
    taskAchievement: number;
    coherenceCohesion: number;
    lexicalResource: number;
    grammaticalRange: number;
  };
  wordCountAssessment: string;
  strengths: string[];
  corrections: Array<{
    original: string;
    improved: string;
    reasonAr: string;
  }>;
  coachingPlanAr: string;
  band8ModelExcerpt: string;
}

export interface IeltsSpeakingAiEvaluation {
  overallBand: number;
  criteria: {
    fluencyCoherence: number;
    lexicalResource: number;
    grammaticalRange: number;
    pronunciationClarity: number;
  };
  strengths: string[];
  phraseUpgrades: Array<{
    said: string;
    band8Alternative: string;
    noteAr: string;
  }>;
  coachingPlanAr: string;
  sampleBand8Response: string;
}

export interface IeltsMistakeRecord {
  questionId: string;
  sectionSkill: 'reading' | 'listening';
  sectionTitle: string;
  questionType: IeltsQuestionType;
  prompt: string;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  evidenceQuote: string;
  explanationAr: string;
  explanationEn: string;
  strategyTipAr?: string;
}

export interface IeltsAttemptReport {
  id: string;
  testId: string;
  testTitleEn: string;
  testTitleAr: string;
  moduleType: IeltsModuleType;
  completedAtIso: string;
  overallBand: number;
  readingBand: number | null;
  listeningBand: number | null;
  writingBand: number | null;
  speakingBand: number | null;
  readingCorrect: number;
  readingTotal: number;
  listeningCorrect: number;
  listeningTotal: number;
  skillBreakdown: Array<{
    questionType: IeltsQuestionType;
    correct: number;
    total: number;
    accuracyPct: number;
  }>;
  reviewItems: IeltsMistakeRecord[];
  studyPlanAr: string[];
  studyPlanEn: string[];
  writingEvaluations?: Record<number, IeltsWritingAiEvaluation>;
  speakingEvaluation?: IeltsSpeakingAiEvaluation | null;
}

export const GRADES: GradeInfo[] = [
  { id: 'prim1', stage: 'primary', nameAr: 'الصف الأول الابتدائي', nameEn: 'Primary 1', shortAr: '1 ابتدائي', shortEn: 'Grade 1' },
  { id: 'prim2', stage: 'primary', nameAr: 'الصف الثاني الابتدائي', nameEn: 'Primary 2', shortAr: '2 ابتدائي', shortEn: 'Grade 2' },
  { id: 'prim3', stage: 'primary', nameAr: 'الصف الثالث الابتدائي', nameEn: 'Primary 3', shortAr: '3 ابتدائي', shortEn: 'Grade 3' },
  { id: 'prim4', stage: 'primary', nameAr: 'الصف الرابع الابتدائي', nameEn: 'Primary 4', shortAr: '4 ابتدائي', shortEn: 'Grade 4' },
  { id: 'prim5', stage: 'primary', nameAr: 'الصف الخامس الابتدائي', nameEn: 'Primary 5', shortAr: '5 ابتدائي', shortEn: 'Grade 5' },
  { id: 'prim6', stage: 'primary', nameAr: 'الصف السادس الابتدائي', nameEn: 'Primary 6', shortAr: '6 ابتدائي', shortEn: 'Grade 6' },
  { id: 'prep1', stage: 'prep', nameAr: 'الصف الأول الإعدادي', nameEn: 'Preparatory 1', shortAr: '1 إعدادي', shortEn: 'Prep 1' },
  { id: 'prep2', stage: 'prep', nameAr: 'الصف الثاني الإعدادي', nameEn: 'Preparatory 2', shortAr: '2 إعدادي', shortEn: 'Prep 2' },
  { id: 'prep3', stage: 'prep', nameAr: 'الصف الثالث الإعدادي', nameEn: 'Preparatory 3', shortAr: '3 إعدادي', shortEn: 'Prep 3' },
  { id: 'sec1', stage: 'secondary', nameAr: 'الصف الأول الثانوي', nameEn: 'Secondary 1', shortAr: '1 ثانوي', shortEn: 'Sec 1' },
  { id: 'sec2', stage: 'secondary', nameAr: 'الصف الثاني الثانوي', nameEn: 'Secondary 2', shortAr: '2 ثانوي', shortEn: 'Sec 2' },
  { id: 'sec3', stage: 'secondary', nameAr: 'الصف الثالث الثانوي', nameEn: 'Secondary 3', shortAr: '3 ثانوي', shortEn: 'Sec 3' },
];
