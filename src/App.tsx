import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  Home,
  KeyRound,
  Lock,
  Newspaper,
  Play,
  SlidersHorizontal,
  Stamp,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  CLASSROOM_PHONICS_IMAGE,
  DEFAULT_SETTINGS,
  HERO_BANNER_IMAGE,
  STARTER_COURSES,
  STARTER_GERMAN_BOOKLETS,
  STARTER_NEWS,
  STARTER_PAPERS,
  STARTER_QUESTION_BANK,
  STARTER_RESOURCES,
  STARTER_STORIES,
  STARTER_WORKSHEET_ITEMS,
  STARTER_WORKSHEET_PACKS,
  STUDENT_AWARD_IMAGE,
  STUDENT_TABLET_IMAGE,
} from './data/starterCatalog';
import { STARTER_IELTS_TESTS } from './data/ieltsCatalog';
import {
  STARTER_LITERATURE_WORKS,
  STARTER_MULTILINGUAL_BOOKLETS,
} from './data/starterLiteratureAndLanguages';
import {
  GRADES,
  type AcademySettings,
  type ActivationCode,
  type AffiliateCourse,
  type AnalyticsEvent,
  type GermanConversationBooklet,
  type GradeResource,
  type IeltsTest,
  type Lang,
  type LiteratureWork,
  type NewsItem,
  type OfficialPaper,
  type OrderRecord,
  type PaymentIntent,
  type QuestionBankItem,
  type QuizAttempt,
  type ResourceCategory,
  type StoryItem,
  type TeacherQuiz,
  type TeacherSubscription,
  type VisitorRole,
  type WorksheetPack,
  type WorksheetPackItem,
} from './types';
import { t } from './i18n';
import { downloadTextOrHtmlFile } from './utils/download';
import { parseSimpleQuizJson } from './utils/audioAndQuizHelper';
import {
  getRemainingDays,
  getSavedStudentIdentity,
  getUnlockedState,
  isItemUnlocked,
  isStoriesBundleUnlocked,
  redeemActivationCode,
  saveStudentIdentity,
  trackAnalyticsEvent,
  trackSessionVisitOnce,
  type UnlockedState,
} from './utils/analyticsAndUnlock';
import { Header, type AppView } from './components/Header';
import { PortalHomeHub } from './components/PortalHomeHub';
import { PaymentModal } from './components/PaymentModal';
import { InteractiveQuizModal } from './components/InteractiveQuizModal';
import { SimpleInteractiveQuizModal } from './components/SimpleInteractiveQuizModal';
import { StudentWatermarkModal } from './components/StudentWatermarkModal';
import { CertificateStudio } from './components/CertificateStudio';
import { TeacherPrepStudio } from './components/TeacherPrepStudio';
import { SharedPrepViewer } from './components/SharedPrepViewer';
import { WorksheetPacksSection } from './components/WorksheetPacksSection';
import { CoursesAffiliateSection } from './components/CoursesAffiliateSection';
import { TeacherQuizSection } from './components/TeacherQuizSection';
import { PublicQuizViewer } from './components/PublicQuizViewer';
import { IqChallengeSection } from './components/IqChallengeSection';
import { KidsCodingGameSection } from './components/KidsCodingGameSection';
import { EnglishGamesSection } from './components/EnglishGamesSection';
import { DecisionLabSection } from './components/DecisionLabSection';
import { EnglishLiteratureSection } from './components/EnglishLiteratureSection';
import { GermanConversationsSection } from './components/GermanConversationsSection';
import { IeltsPortalSection } from './components/IeltsPortalSection';
import { AboutAndContactSection } from './components/AboutAndContactSection';
import { AdminDashboardModal, type AdminTab } from './components/AdminDashboardModal';

const SECTION_TO_VIEW: Record<string, AppView> = {
  grades: 'curriculum',
  'worksheet-library': 'curriculum',
  'papers-news': 'curriculum',
  'classroom-gallery': 'curriculum',
  stories: 'library',
  'english-literature': 'library',
  'german-booklets': 'library',
  'languages-hub': 'library',
  'english-games': 'kids',
  'coding-game': 'kids',
  'iq-tests': 'kids',
  'decision-lab': 'kids',
  'quiz-builder': 'teachers',
  'teacher-studio': 'teachers',
  certificates: 'teachers',
  courses: 'teachers',
  'ielts-hub': 'ielts',
  'ielts-drills': 'ielts',
  about: 'home',
  contact: 'home',
  'affiliate-disclosure': 'home',
  top: 'home',
};

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [settings, setSettings] = useState<AcademySettings>(DEFAULT_SETTINGS);
  const [cloudResources, setCloudResources] = useState<GradeResource[]>([]);
  const [cloudStories, setCloudStories] = useState<StoryItem[]>([]);
  const [cloudLiterature, setCloudLiterature] = useState<LiteratureWork[]>([]);
  const [cloudGermanBooklets, setCloudGermanBooklets] = useState<GermanConversationBooklet[]>([]);
  const [cloudPapers, setCloudPapers] = useState<OfficialPaper[]>([]);
  const [cloudNews, setCloudNews] = useState<NewsItem[]>([]);
  const [cloudPacks, setCloudPacks] = useState<WorksheetPack[]>([]);
  const [cloudPackItems, setCloudPackItems] = useState<WorksheetPackItem[]>([]);
  const [cloudCourses, setCloudCourses] = useState<AffiliateCourse[]>([]);
  const [cloudQuestionBank, setCloudQuestionBank] = useState<QuestionBankItem[]>([]);
  const [cloudIeltsTests, setCloudIeltsTests] = useState<IeltsTest[]>([]);
  const [myQuizzes, setMyQuizzes] = useState<TeacherQuiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [mySubscription, setMySubscription] = useState<TeacherSubscription | null>(null);
  const [adminSubscriptions, setAdminSubscriptions] = useState<TeacherSubscription[]>([]);
  const [activationCodes, setActivationCodes] = useState<ActivationCode[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEvent[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [cloudPapersLoaded, setCloudPapersLoaded] = useState(false);
  const [cloudPacksLoaded, setCloudPacksLoaded] = useState(false);
  const [deletedStarterIds, setDeletedStarterIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('lc_deleted_starter_ids_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const syncedMissingCatalogRef = useRef(false);

  const deletedStarterSet = useMemo(() => new Set(deletedStarterIds), [deletedStarterIds]);

  const markStarterItemDeleted = (id: string) => {
    setDeletedStarterIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem('lc_deleted_starter_ids_v1', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  // Visitor role guidance (non-destructive: highlights recommended tools without hiding any sections)
  const [visitorRole, setVisitorRole] = useState<VisitorRole>(() => {
    try {
      const saved = window.localStorage.getItem('lc_visitor_role_v1');
      if (saved === 'teacher' || saved === 'student' || saved === 'parent' || saved === 'all') {
        return saved;
      }
    } catch {
      // Ignore storage read error
    }
    return 'all';
  });
  const [unlockedState, setUnlockedState] = useState<UnlockedState>(() => getUnlockedState());
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [codeModalInput, setCodeModalInput] = useState('');
  const [codeStudentName, setCodeStudentName] = useState(() => getSavedStudentIdentity().name);
  const [codeStudentPhone, setCodeStudentPhone] = useState(() => getSavedStudentIdentity().phone);
  const [codeModalBusy, setCodeModalBusy] = useState(false);
  const [codeModalFeedback, setCodeModalFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Filters & interactive modals
  const [stageFilter, setStageFilter] = useState<'all' | 'primary' | 'prep' | 'secondary'>('all');
  const [selectedGradeId, setSelectedGradeId] = useState<string>('prim4');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ResourceCategory>('all');
  const [activeBankUnitFilter, setActiveBankUnitFilter] = useState<string>('all');
  const [paymentIntent, setPaymentIntent] = useState<PaymentIntent | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<GradeResource | null>(null);
  const [excerptStory, setExcerptStory] = useState<StoryItem | null>(null);
  const [quizStory, setQuizStory] = useState<StoryItem | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('resources');
  const [sharedPrepId, setSharedPrepId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('prep');
  });
  const [sharedQuizId, setSharedQuizId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('quiz');
  });

  const [activeView, setActiveView] = useState<AppView>(() => {
    const params = new URLSearchParams(window.location.search);
    const targetId =
      params.get('go') || params.get('section') || window.location.hash.replace(/^#/, '');
    if (targetId && SECTION_TO_VIEW[targetId]) {
      return SECTION_TO_VIEW[targetId];
    }
    return 'home';
  });

  const labels = t(lang);
  const isAdmin = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const navigateToView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToTargetSection = (sectionId: string) => {
    const targetView = SECTION_TO_VIEW[sectionId];
    const performScroll = () => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    };

    if (targetView && targetView !== activeView) {
      setActiveView(targetView);
      setTimeout(performScroll, 90);
      return;
    }
    performScroll();
  };

  // Support direct social-post links like ?go=stories, ?go=iq-tests, ?go=coding-game, or #hash
  useEffect(() => {
    if (sharedPrepId || sharedQuizId) return;
    const params = new URLSearchParams(window.location.search);
    const targetId =
      params.get('go') || params.get('section') || window.location.hash.replace(/^#/, '');
    if (!targetId) return;

    const targetView = SECTION_TO_VIEW[targetId];
    if (targetView) {
      setActiveView(targetView);
    }

    const timer = setTimeout(() => {
      const el = document.getElementById(targetId);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 180);
    return () => clearTimeout(timer);
  }, [cloudLoaded, sharedPrepId, sharedQuizId]);

  useEffect(() => {
    const handleHash = () => {
      const targetId = window.location.hash.replace(/^#/, '');
      if (targetId) scrollToTargetSection(targetId);
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  // Keep HTML dir & lang synchronized
  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  // Track unique-session page visit once on mount (anonymous, zero PII)
  useEffect(() => {
    trackSessionVisitOnce(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectRole = (role: VisitorRole) => {
    setVisitorRole(role);
    try {
      window.localStorage.setItem('lc_visitor_role_v1', role);
    } catch {
      // Ignore storage error
    }
  };

  const handleRedeemStandaloneCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeModalInput.trim()) return;
    if (codeStudentName.trim() || codeStudentPhone.trim()) {
      saveStudentIdentity(codeStudentName, codeStudentPhone);
    }
    setCodeModalBusy(true);
    setCodeModalFeedback(null);
    const res = await redeemActivationCode(codeModalInput, lang);
    setCodeModalBusy(false);
    setCodeModalFeedback({ ok: res.ok, text: res.message });
    if (res.ok && res.unlockedState) {
      setUnlockedState(res.unlockedState);
      setCodeModalInput('');
    }
  };

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Public catalog & settings listeners
  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as AcademySettings);
        }
        setCloudLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/global')
    );

    const unsubResources = onSnapshot(
      query(collection(db, 'grades_resources'), orderBy('createdAt', 'desc')),
      (snap) => {
        setCloudResources(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeResource, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'grades_resources')
    );

    const unsubStories = onSnapshot(
      query(collection(db, 'stories'), orderBy('createdAt', 'desc')),
      (snap) => {
        setCloudStories(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoryItem, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stories')
    );

    const toMillis = (ts: unknown): number => {
      if (
        ts &&
        typeof ts === 'object' &&
        'toMillis' in ts &&
        typeof (ts as { toMillis: () => number }).toMillis === 'function'
      ) {
        return (ts as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    const unsubPapers = onSnapshot(
      collection(db, 'official_papers'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OfficialPaper, 'id'>) }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setCloudPapers(list);
        setCloudPapersLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'official_papers')
    );

    const unsubGermanBooklets = onSnapshot(
      collection(db, 'german_booklets'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GermanConversationBooklet, 'id'>),
        }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setCloudGermanBooklets(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'german_booklets')
    );

    const unsubNews = onSnapshot(
      query(collection(db, 'news'), orderBy('createdAt', 'desc')),
      (snap) => {
        setCloudNews(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsItem, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'news')
    );

    const unsubPacks = onSnapshot(
      collection(db, 'worksheet_packs'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorksheetPack, 'id'>) }));
        list.sort((a, b) => (a.packNumber || 0) - (b.packNumber || 0));
        setCloudPacks(list);
        setCloudPacksLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'worksheet_packs')
    );

    const unsubPackItems = onSnapshot(
      collection(db, 'worksheet_items'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorksheetPackItem, 'id'>),
        }));
        list.sort((a, b) => (a.itemOrder || 0) - (b.itemOrder || 0));
        setCloudPackItems(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'worksheet_items')
    );

    const unsubCourses = onSnapshot(
      query(collection(db, 'affiliate_courses'), orderBy('createdAt', 'desc')),
      (snap) => {
        setCloudCourses(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AffiliateCourse, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'affiliate_courses')
    );

    const unsubBank = onSnapshot(
      query(collection(db, 'question_bank'), orderBy('createdAt', 'desc')),
      (snap) => {
        setCloudQuestionBank(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionBankItem, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'question_bank')
    );

    const unsubIeltsTests = onSnapshot(
      collection(db, 'ielts_tests'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<IeltsTest, 'id'>),
        }));
        list.sort((a, b) => (a.testNumber || 0) - (b.testNumber || 0));
        setCloudIeltsTests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'ielts_tests')
    );

    const unsubLiterature = onSnapshot(
      collection(db, 'literature_works'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LiteratureWork, 'id'>),
        }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setCloudLiterature(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'literature_works')
    );

    return () => {
      unsubSettings();
      unsubResources();
      unsubStories();
      unsubLiterature();
      unsubGermanBooklets();
      unsubPapers();
      unsubNews();
      unsubPacks();
      unsubPackItems();
      unsubCourses();
      unsubBank();
      unsubIeltsTests();
    };
  }, []);

  // Orders, teacher quizzes, attempts, subscriptions, codes & analytics listeners
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setOrders([]);
      setMyQuizzes([]);
      setQuizAttempts([]);
      setMySubscription(null);
      setAdminSubscriptions([]);
      setActivationCodes([]);
      setAnalyticsEvents([]);
      return;
    }

    const toMillis = (ts: unknown): number => {
      if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
        return (ts as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    const ordersQuery = isAdmin
      ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'))
      : query(
          collection(db, 'orders'),
          where('ownerUid', '==', user.uid),
          orderBy('createdAt', 'desc')
        );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const quizzesQuery = isAdmin
      ? collection(db, 'teacher_quizzes')
      : query(collection(db, 'teacher_quizzes'), where('ownerUid', '==', user.uid));

    const unsubQuizzes = onSnapshot(
      quizzesQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherQuiz, 'id'>) }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setMyQuizzes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'teacher_quizzes')
    );

    const attemptsQuery = isAdmin
      ? collection(db, 'quiz_attempts')
      : query(collection(db, 'quiz_attempts'), where('quizOwnerUid', '==', user.uid));

    const unsubAttempts = onSnapshot(
      attemptsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
        list.sort((a, b) => toMillis(b.submittedAt) - toMillis(a.submittedAt));
        setQuizAttempts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'quiz_attempts')
    );

    const unsubMySub = onSnapshot(
      doc(db, 'teacher_subscriptions', user.uid),
      (snap) => {
        if (snap.exists()) {
          setMySubscription({ id: snap.id, ...(snap.data() as Omit<TeacherSubscription, 'id'>) });
        } else {
          setMySubscription(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `teacher_subscriptions/${user.uid}`)
    );

    let unsubAdminSubs: (() => void) | undefined;
    let unsubCodes: (() => void) | undefined;
    let unsubAnalytics: (() => void) | undefined;
    if (isAdmin) {
      unsubAdminSubs = onSnapshot(
        collection(db, 'teacher_subscriptions'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TeacherSubscription, 'id'>),
          }));
          list.sort((a, b) => toMillis(b.activatedAt) - toMillis(a.activatedAt));
          setAdminSubscriptions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'teacher_subscriptions')
      );

      unsubCodes = onSnapshot(
        query(collection(db, 'activation_codes'), orderBy('createdAt', 'desc')),
        (snap) => {
          setActivationCodes(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivationCode, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'activation_codes')
      );

      unsubAnalytics = onSnapshot(
        query(collection(db, 'analytics_events'), orderBy('createdAt', 'desc'), limit(300)),
        (snap) => {
          setAnalyticsEvents(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnalyticsEvent, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'analytics_events')
      );
    } else {
      setAdminSubscriptions([]);
      setActivationCodes([]);
      setAnalyticsEvents([]);
    }

    return () => {
      unsubOrders();
      unsubQuizzes();
      unsubAttempts();
      unsubMySub();
      if (unsubAdminSubs) unsubAdminSubs();
      if (unsubCodes) unsubCodes();
      if (unsubAnalytics) unsubAnalytics();
    };
  }, [authReady, user, isAdmin]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Sign in failed:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminOpen(false);
  };

  const handleSwitchAccount = async () => {
    try {
      await signOut(auth);
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Switch account failed:', error);
    }
  };

  const handleSeedStarterData = async () => {
    if (!user || !isAdmin) return;
    const batch = writeBatch(db);
    STARTER_RESOURCES.forEach((item) => {
      const { id, ...rest } = item;
      batch.set(doc(db, 'grades_resources', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_STORIES.forEach((item) => {
      const { id, ...rest } = item;
      batch.set(doc(db, 'stories', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_GERMAN_BOOKLETS.forEach((item) => {
      const { id, ...rest } = item;
      batch.set(doc(db, 'german_booklets', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_PAPERS.forEach((item) => {
      const { id, ...rest } = item;
      batch.set(doc(db, 'official_papers', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_NEWS.forEach((item) => {
      const { id, ...rest } = item;
      batch.set(doc(db, 'news', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_WORKSHEET_PACKS.forEach((pack) => {
      const { id, ...rest } = pack;
      batch.set(doc(db, 'worksheet_packs', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_WORKSHEET_ITEMS.forEach((sheet) => {
      const { id, ...rest } = sheet;
      batch.set(doc(db, 'worksheet_items', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_COURSES.forEach((course) => {
      const { id, ...rest } = course;
      batch.set(doc(db, 'affiliate_courses', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    STARTER_QUESTION_BANK.forEach((qItem) => {
      const { id, ...rest } = qItem;
      batch.set(doc(db, 'question_bank', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    batch.set(doc(db, 'settings', 'global'), {
      ...DEFAULT_SETTINGS,
      seeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  };

  const handleSeedMissingWorksheetsAndActivities = async () => {
    if (!user || !isAdmin) return;
    const existingIds = new Set(cloudResources.map((r) => r.id));
    const missing = STARTER_RESOURCES.filter(
      (item) =>
        (item.category === 'worksheet' || (item.category === 'activity' && !item.isInteractive)) &&
        !existingIds.has(item.id)
    );
    if (missing.length === 0) return;
    const batch = writeBatch(db);
    missing.forEach((item) => {
      const { id, ...rest } = item;
      batch.set(doc(db, 'grades_resources', id), {
        ...rest,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  };

  const handleSeedStarterPacks = async () => {
    if (!user || !isAdmin) return;
    const existingPackIds = new Set(cloudPacks.map((p) => p.id));
    const existingSheetIds = new Set(cloudPackItems.map((s) => s.id));
    const batch = writeBatch(db);
    let ops = 0;

    STARTER_WORKSHEET_PACKS.forEach((pack) => {
      if (!existingPackIds.has(pack.id) && !deletedStarterSet.has(pack.id)) {
        const { id, ...rest } = pack;
        batch.set(doc(db, 'worksheet_packs', id), {
          ...rest,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
        });
        ops++;
      }
    });

    STARTER_WORKSHEET_ITEMS.forEach((sheet) => {
      if (
        !existingSheetIds.has(sheet.id) &&
        !deletedStarterSet.has(sheet.id) &&
        !deletedStarterSet.has(sheet.packId)
      ) {
        const { id, ...rest } = sheet;
        batch.set(doc(db, 'worksheet_items', id), {
          ...rest,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
        });
        ops++;
      }
    });

    if (ops > 0) {
      await batch.commit();
    }
  };

  const handleSeedCoursesAndBank = async () => {
    if (!user || !isAdmin) return;
    const existingCourseIds = new Set(cloudCourses.map((c) => c.id));
    const existingBankIds = new Set(cloudQuestionBank.map((q) => q.id));
    const batch = writeBatch(db);
    let ops = 0;

    STARTER_COURSES.forEach((course) => {
      if (!existingCourseIds.has(course.id)) {
        const { id, ...rest } = course;
        batch.set(doc(db, 'affiliate_courses', id), {
          ...rest,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
        });
        ops++;
      }
    });

    STARTER_QUESTION_BANK.forEach((qItem) => {
      if (!existingBankIds.has(qItem.id)) {
        const { id, ...rest } = qItem;
        batch.set(doc(db, 'question_bank', id), {
          ...rest,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
        });
        ops++;
      }
    });

    if (ops > 0) {
      await batch.commit();
    }
  };

  const handleSeedMissingPapers = async () => {
    if (!user || !isAdmin) return;
    const existingPaperIds = new Set(cloudPapers.map((p) => p.id));
    const batch = writeBatch(db);
    let ops = 0;

    STARTER_PAPERS.forEach((paper) => {
      if (!existingPaperIds.has(paper.id) && !deletedStarterSet.has(paper.id)) {
        const { id, ...rest } = paper;
        batch.set(doc(db, 'official_papers', id), {
          ...rest,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
        });
        ops++;
      }
    });

    if (ops > 0) {
      await batch.commit();
    }
  };

  // Auto-seed starter catalog once when admin first signs in if database hasn't been seeded yet
  useEffect(() => {
    if (cloudLoaded && isAdmin && !settings.seeded && cloudResources.length === 0) {
      handleSeedStarterData().catch((err) => console.error('Auto seed error:', err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudLoaded, isAdmin, settings.seeded]);

  // Reliably sync any newly added starter books/papers & foundation packs to Firestore once loaded
  useEffect(() => {
    if (
      !cloudLoaded ||
      !cloudPapersLoaded ||
      !cloudPacksLoaded ||
      !isAdmin ||
      !settings.seeded ||
      syncedMissingCatalogRef.current
    ) {
      return;
    }
    syncedMissingCatalogRef.current = true;
    Promise.all([handleSeedMissingPapers(), handleSeedStarterPacks()]).catch((err) =>
      console.error('Auto sync catalog error:', err)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudLoaded, cloudPapersLoaded, cloudPacksLoaded, isAdmin, settings.seeded]);

  // Display starter items seamlessly; always merge unsynced starter items so Homepage & Admin stay 100% identical
  const resources: GradeResource[] = useMemo(() => {
    if (settings.seeded || cloudResources.length > 0) return cloudResources;
    return STARTER_RESOURCES.map((r) => ({ ...r, authorUid: 'starter' }));
  }, [settings.seeded, cloudResources]);

  const stories: StoryItem[] = useMemo(() => {
    if (settings.seeded || cloudStories.length > 0) return cloudStories;
    return STARTER_STORIES.map((s) => ({ ...s, authorUid: 'starter' }));
  }, [settings.seeded, cloudStories]);

  const germanBooklets: GermanConversationBooklet[] = useMemo(() => {
    const cloudIds = new Set(cloudGermanBooklets.map((b) => b.id));
    const missingStarterBooklets = [
      ...STARTER_MULTILINGUAL_BOOKLETS,
      ...STARTER_GERMAN_BOOKLETS,
    ]
      .filter((b) => !cloudIds.has(b.id) && !deletedStarterSet.has(b.id))
      .map((b) => ({ ...b, authorUid: 'starter' }));
    return [...cloudGermanBooklets, ...missingStarterBooklets];
  }, [cloudGermanBooklets, deletedStarterSet]);

  const literatureWorks: LiteratureWork[] = useMemo(() => {
    const cloudIds = new Set(cloudLiterature.map((w) => w.id));
    const missingStarterLit = STARTER_LITERATURE_WORKS.filter(
      (w) => !cloudIds.has(w.id) && !deletedStarterSet.has(w.id)
    ).map((w) => ({ ...w, authorUid: 'starter' }));
    return [...cloudLiterature, ...missingStarterLit];
  }, [cloudLiterature, deletedStarterSet]);

  const papers: OfficialPaper[] = useMemo(() => {
    const cloudIds = new Set(cloudPapers.map((p) => p.id));
    const missingStarterPapers = STARTER_PAPERS.filter(
      (p) => !cloudIds.has(p.id) && !deletedStarterSet.has(p.id)
    ).map((p) => ({ ...p, authorUid: 'starter' }));
    return [...cloudPapers, ...missingStarterPapers];
  }, [cloudPapers, deletedStarterSet]);

  const news: NewsItem[] = useMemo(() => {
    if (settings.seeded || cloudNews.length > 0) return cloudNews;
    return STARTER_NEWS.map((n) => ({ ...n, authorUid: 'starter' }));
  }, [settings.seeded, cloudNews]);

  const packs: WorksheetPack[] = useMemo(() => {
    const cloudIds = new Set(cloudPacks.map((p) => p.id));
    const missingStarterPacks = STARTER_WORKSHEET_PACKS.filter(
      (p) => !cloudIds.has(p.id) && !deletedStarterSet.has(p.id)
    ).map((p) => ({ ...p, authorUid: 'starter' }));
    return [...cloudPacks, ...missingStarterPacks].sort(
      (a, b) => (a.packNumber || 0) - (b.packNumber || 0)
    );
  }, [cloudPacks, deletedStarterSet]);

  const packItems: WorksheetPackItem[] = useMemo(() => {
    const cloudIds = new Set(cloudPackItems.map((i) => i.id));
    const missingStarterItems = STARTER_WORKSHEET_ITEMS.filter(
      (i) =>
        !cloudIds.has(i.id) &&
        !deletedStarterSet.has(i.id) &&
        !deletedStarterSet.has(i.packId)
    ).map((i) => ({ ...i, authorUid: 'starter' }));
    return [...cloudPackItems, ...missingStarterItems].sort(
      (a, b) => (a.itemOrder || 0) - (b.itemOrder || 0)
    );
  }, [cloudPackItems, deletedStarterSet]);

  const courses: AffiliateCourse[] = useMemo(() => {
    if (cloudCourses.length > 0) return cloudCourses;
    return STARTER_COURSES.map((c) => ({ ...c, authorUid: 'starter' }));
  }, [cloudCourses]);

  const questionBank: QuestionBankItem[] = useMemo(() => {
    if (cloudQuestionBank.length > 0) return cloudQuestionBank;
    return STARTER_QUESTION_BANK.map((q) => ({ ...q, authorUid: 'starter' }));
  }, [cloudQuestionBank]);

  const ieltsTests: IeltsTest[] = useMemo(() => {
    const cloudIds = new Set(cloudIeltsTests.map((item) => item.id));
    const missingStarter = STARTER_IELTS_TESTS.filter(
      (item) => !cloudIds.has(item.id) && !deletedStarterSet.has(item.id)
    ).map((item) => ({ ...item, authorUid: 'starter' }));
    return [...cloudIeltsTests, ...missingStarter].sort(
      (a, b) => (a.testNumber || 0) - (b.testNumber || 0)
    );
  }, [cloudIeltsTests, deletedStarterSet]);

  const visibleGrades = useMemo(() => {
    if (stageFilter === 'all') return GRADES;
    return GRADES.filter((g) => g.stage === stageFilter);
  }, [stageFilter]);

  const filteredResources = useMemo(() => {
    return resources.filter((item) => {
      if (selectedGradeId !== 'all' && item.gradeId !== selectedGradeId) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [resources, selectedGradeId, categoryFilter]);

  const handleStageSelect = (stage: 'all' | 'primary' | 'prep' | 'secondary') => {
    setStageFilter(stage);
    const matching = stage === 'all' ? GRADES : GRADES.filter((g) => g.stage === stage);
    if (matching.length > 0 && !matching.some((g) => g.id === selectedGradeId)) {
      setSelectedGradeId(matching[0].id);
      setActiveBankUnitFilter('all');
    }
  };

  const activeGradeBankQuestions = useMemo(() => {
    if (selectedGradeId === 'all') return questionBank;
    return questionBank.filter((q) => q.gradeId === selectedGradeId);
  }, [questionBank, selectedGradeId]);

  const activeGradeBankUnits = useMemo(() => {
    const units = new Set<string>();
    activeGradeBankQuestions.forEach((q) => {
      if (q.unitLabel && q.unitLabel.trim()) units.add(q.unitLabel.trim());
    });
    return Array.from(units);
  }, [activeGradeBankQuestions]);

  const filteredGradeBankQuestions = useMemo(() => {
    if (activeBankUnitFilter === 'all') return activeGradeBankQuestions;
    return activeGradeBankQuestions.filter(
      (q) => (q.unitLabel || '').trim() === activeBankUnitFilter
    );
  }, [activeGradeBankQuestions, activeBankUnitFilter]);

  const openInteractiveResource = (item: GradeResource) => {
    void trackAnalyticsEvent({
      eventType: 'interactive_start',
      section: 'grades',
      itemTitle: lang === 'ar' ? item.titleAr : item.titleEn,
      itemId: item.id,
      lang,
    });
    setActiveQuiz(item);
  };

  const launchGradeBankQuiz = () => {
    if (filteredGradeBankQuestions.length === 0) return;
    const gradeMeta = GRADES.find((g) => g.id === selectedGradeId);
    const unitSuffix =
      activeBankUnitFilter !== 'all' ? ` · ${activeBankUnitFilter}` : '';
    const titleAr = gradeMeta
      ? `تدريب تفاعلي: ${gradeMeta.nameAr}${unitSuffix}`
      : `تدريب تفاعلي شامل لكل الصفوف${unitSuffix}`;
    const titleEn = gradeMeta
      ? `Interactive Practice: ${gradeMeta.nameEn}${unitSuffix}`
      : `Interactive Practice: All Grades${unitSuffix}`;

    void trackAnalyticsEvent({
      eventType: 'interactive_start',
      section: 'grades_bank',
      itemTitle: lang === 'ar' ? titleAr : titleEn,
      itemId: selectedGradeId,
      lang,
    });

    setActiveQuiz({
      id: `bank_quiz_${selectedGradeId}_${activeBankUnitFilter}`,
      gradeId: selectedGradeId === 'all' ? 'prim4' : selectedGradeId,
      category: 'activity',
      titleAr,
      titleEn,
      descriptionAr: 'أسئلة تفاعلية مباشرة من بنك أسئلة الصف مع التصحيح الفوري والنطق.',
      descriptionEn: 'Live interactive questions from the Grade Question Bank with instant grading & audio.',
      isInteractive: true,
      isPaid: false,
      priceEgp: 0,
      allowWhiteLabel: false,
      contentText: JSON.stringify(
        filteredGradeBankQuestions.map((q) => ({
          question: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          unitLabel: q.unitLabel,
        }))
      ),
      authorUid: 'system',
    });
  };

  if (sharedQuizId) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Header
          lang={lang}
          onToggleLang={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          activeView="teachers"
          onNavigateView={(v) => {
            window.history.replaceState({}, '', '/');
            setSharedQuizId(null);
            navigateToView(v);
          }}
          onNavigateSection={(id) => {
            window.history.replaceState({}, '', '/');
            setSharedQuizId(null);
            scrollToTargetSection(id);
          }}
          logoDataUrl={settings.logoDataUrl}
          user={user}
          isAdmin={isAdmin}
          onOpenAdmin={() => setAdminOpen(true)}
          onSignIn={handleSignIn}
        />
        <PublicQuizViewer
          quizId={sharedQuizId}
          lang={lang}
          settings={settings}
          onBackHome={() => {
            window.history.replaceState({}, '', '/');
            setSharedQuizId(null);
          }}
        />
      </div>
    );
  }

  if (sharedPrepId) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Header
          lang={lang}
          onToggleLang={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          activeView="teachers"
          onNavigateView={(v) => {
            window.history.replaceState({}, '', '/');
            setSharedPrepId(null);
            navigateToView(v);
          }}
          onNavigateSection={(id) => {
            window.history.replaceState({}, '', '/');
            setSharedPrepId(null);
            scrollToTargetSection(id);
          }}
          logoDataUrl={settings.logoDataUrl}
          user={user}
          isAdmin={isAdmin}
          onOpenAdmin={() => setAdminOpen(true)}
          onSignIn={handleSignIn}
        />
        <SharedPrepViewer
          prepId={sharedPrepId}
          lang={lang}
          settings={settings}
          onBackHome={() => {
            window.history.replaceState({}, '', '/');
            setSharedPrepId(null);
          }}
        />
      </div>
    );
  }

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-clip">
      <Header
        lang={lang}
        onToggleLang={() => setLang(lang === 'ar' ? 'en' : 'ar')}
        activeView={activeView}
        onNavigateView={navigateToView}
        onNavigateSection={scrollToTargetSection}
        logoDataUrl={settings.logoDataUrl}
        user={user}
        isAdmin={isAdmin}
        onOpenAdmin={() => setAdminOpen(true)}
        onSignIn={handleSignIn}
      />

      {/* Term Offer Announcement Strip (Compact & Shown Cleanly on Home or Teachers) */}
      {settings.termPromoEnabled !== false && (activeView === 'home' || activeView === 'teachers') && (
        <div className="bg-amber-50/90 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-950 min-w-0">
              <span className="font-mono-num px-2 py-0.5 bg-amber-600 text-white font-bold rounded-md shrink-0">
                {settings.quizTermPriceEgp ?? 120} {labels.egp} ·{' '}
                {settings.termPromoDurationDays ?? 120} {lang === 'ar' ? 'يوم' : 'Days'}
              </span>
              <span className="font-bold text-slate-900 leading-snug break-words min-w-0">
                {(lang === 'ar' ? settings.termPromoTitleAr : settings.termPromoTitleEn) ||
                  (lang === 'ar'
                    ? 'عرض الترم الكامل — افتحي بنك الأسئلة والاختبارات التفاعلية'
                    : 'Full Term Pass — Unlock Question Bank & Live Quizzes')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const termPrice = settings.quizTermPriceEgp ?? 120;
                  const termDays = settings.termPromoDurationDays ?? 120;
                  if (!user || !user.emailVerified) {
                    void handleSignIn();
                    return;
                  }
                  setPaymentIntent({
                    itemType: 'quiz_term',
                    itemTitle:
                      lang === 'ar'
                        ? `باقة الترم الكاملة (${termDays} يوم) — بنك الأسئلة والكويزات`
                        : `Full Term Pass (${termDays} Days) — Quiz Bank & Analytics`,
                    amountEgp: termPrice,
                    extraNote: `Teacher Email: ${user.email || ''} | Teacher UID: ${user.uid} | Duration: ${termDays} days`,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {!user || !user.emailVerified
                    ? lang === 'ar'
                      ? `اشتراك الترم (${settings.quizTermPriceEgp ?? 120} ${labels.egp})`
                      : `Term Pass (${settings.quizTermPriceEgp ?? 120} ${labels.egp})`
                    : lang === 'ar'
                    ? `اشترك الآن · ${settings.quizTermPriceEgp ?? 120} ${labels.egp}`
                    : `Subscribe · ${settings.quizTermPriceEgp ?? 120} ${labels.egp}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCodeModalFeedback(null);
                  setCodeModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded-xl hover:bg-amber-100/70 whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تفعيل بكود' : 'Use Code'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Home Portal View (Compact, Sleek & Friendly) */}
      {activeView === 'home' && (
        <>
          <PortalHomeHub
            lang={lang}
            settings={settings}
            visitorRole={visitorRole}
            onSelectRole={handleSelectRole}
            unlockedState={unlockedState}
            onOpenCodeModal={() => {
              setCodeModalFeedback(null);
              setCodeModalOpen(true);
            }}
            onNavigateView={navigateToView}
            onNavigateSection={scrollToTargetSection}
              counts={{
                grades: GRADES.length,
                resources: resources.length,
                packs: packs.length,
                papers: papers.length,
                stories: stories.length,
                literatureWorks: literatureWorks.length,
                germanBooklets: germanBooklets.length,
                questionBank: questionBank.length,
                courses: courses.length,
                ieltsTests: ieltsTests.length,
              }}
          />

          <AboutAndContactSection
            lang={lang}
            settings={settings}
          />
        </>
      )}

      {/* Sub-Page Top Return Bar (Shown on Focused Portal Views) */}
      {activeView !== 'home' && (
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigateToView('home')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-2xl shadow-[0_3px_0_0_#0c4a6e] hover:bg-sky-800 active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap shrink-0"
              >
                <Home className="w-4 h-4" />
                <span>{lang === 'ar' ? 'الرجوع للصفحة الرئيسية' : 'Back to Home'}</span>
              </button>

              <div className="space-y-0.5">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {activeView === 'curriculum'
                    ? lang === 'ar'
                      ? 'بوابة المناهج وحزم التأسيس وأوراق المعلم'
                      : 'Curriculum, Foundation Packs & School Papers'
                    : activeView === 'library'
                    ? lang === 'ar'
                      ? 'القصص والأدب الإنجليزي ومحادثات اللغات (إيطالي · ألماني · تركي)'
                      : 'Stories, Shakespeare Literature & Languages Hub'
                    : activeView === 'kids'
                    ? lang === 'ar'
                      ? 'نادي الألعاب والذكاء والبرمجة للأطفال'
                      : 'Kids Play, Coding & IQ Adventure'
                    : activeView === 'ielts'
                    ? lang === 'ar'
                      ? 'مركز اختبارات المحاكاة والتدريب الذكي IELTS'
                      : 'IELTS Mock Exams & Diagnostic Coaching Center'
                    : lang === 'ar'
                    ? 'منصة المعلم والكويزات والشهادات والكورسات'
                    : 'Teacher Quiz Studio, AI Certificates & Courses'}
                </h1>
                <p className="text-xs text-slate-500">
                  {lang === 'ar'
                    ? 'تنقّل بسرعة داخل هذا القسم أو ارجع للرئيسية في أي وقت'
                    : 'Jump directly inside this portal or return to Home anytime'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(activeView === 'curriculum'
                ? [
                    { id: 'grades', ar: 'الصفوف والمناهج', en: 'Grades' },
                    { id: 'worksheet-library', ar: 'حزم التأسيس المرقّمة', en: 'Foundation Packs' },
                    { id: 'papers-news', ar: 'الكتب وأوراق المعلم', en: 'Books & Papers' },
                    { id: 'classroom-gallery', ar: 'من داخل فصولنا', en: 'Classrooms' },
                  ]
                : activeView === 'library'
                ? [
                    { id: 'stories', ar: 'القصص المصوّرة', en: 'Illustrated Stories' },
                    { id: 'english-literature', ar: 'الأدب وشكسبير PDF', en: 'English Literature PDF' },
                    { id: 'german-booklets', ar: 'اللغات والمحادثات MP3', en: 'IT · DE · TR & MP3' },
                  ]
                : activeView === 'kids'
                ? [
                    { id: 'english-games', ar: 'ألعاب الإنجليزي والنطق', en: 'English Games' },
                    { id: 'coding-game', ar: 'مغامرة البرمجة', en: 'Coding Quest' },
                    { id: 'iq-tests', ar: 'اختبارات الذكاء', en: 'IQ Lab' },
                    { id: 'decision-lab', ar: 'صنّاع القرار', en: 'Decision Lab' },
                  ]
                : activeView === 'ielts'
                ? [
                    { id: 'ielts-hub', ar: 'اختبارات المحاكاة والتدريبات', en: 'Mock Exams & Drills' },
                  ]
                : [
                    { id: 'quiz-builder', ar: 'بنك الكويزات', en: 'Quiz Bank' },
                    { id: 'teacher-studio', ar: 'استوديو التحضير', en: 'Prep Studio' },
                    { id: 'certificates', ar: 'شهادات التقدير', en: 'AI Certificates' },
                    { id: 'courses', ar: 'كورسات المعلمين', en: 'Courses' },
                  ]
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => scrollToTargetSection(sub.id)}
                  className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-sky-50 hover:text-sky-900 border border-slate-200 rounded-xl transition-colors whitespace-nowrap"
                >
                  {lang === 'ar' ? sub.ar : sub.en}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Section 1 (Curriculum View): Grades, Electronic Preps, Exams & Activities */}
      {activeView === 'curriculum' && (
        <>
      <section id="grades" className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-3xl space-y-2.5">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                {labels.gradesTitle}
              </h2>
              <p className="text-slate-600 text-base leading-relaxed">{labels.gradesLead}</p>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة / حذف من الأدمن' : 'Manage in Admin'}</span>
              </button>
            )}
          </div>

          {/* Stage Selector + Grade Selector + Category Tabs */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    ['all', labels.stageAll],
                    ['primary', labels.stagePrimary],
                    ['prep', labels.stagePrep],
                    ['secondary', labels.stageSecondary],
                  ] as const
                ).map(([stageKey, stageLabel]) => (
                  <button
                    key={stageKey}
                    type="button"
                    onClick={() => handleStageSelect(stageKey)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      stageFilter === stageKey
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {stageLabel}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    ['all', labels.catAll],
                    ['prep', labels.catPrep],
                    ['exam', labels.catExam],
                    ['worksheet', labels.catWorksheet],
                    ['activity', labels.catActivity],
                  ] as const
                ).map(([catKey, catLabel]) => (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setCategoryFilter(catKey)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      categoryFilter === catKey
                        ? 'bg-sky-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {catLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setSelectedGradeId('all');
                  setActiveBankUnitFilter('all');
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  selectedGradeId === 'all'
                    ? 'border-sky-900 bg-sky-50 text-sky-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {lang === 'ar' ? 'كل الصفوف' : 'All Grades'}
              </button>
              {visibleGrades.map((grade) => (
                <button
                  key={grade.id}
                  type="button"
                  onClick={() => {
                    setSelectedGradeId(grade.id);
                    setActiveBankUnitFilter('all');
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    selectedGradeId === grade.id
                      ? 'border-sky-900 bg-sky-50 text-sky-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {lang === 'ar' ? grade.shortAr : grade.shortEn}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Interactive Question Bank Practice Launcher for Selected Grade */}
          <div className="bg-white border border-sky-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
                  <GraduationCap className="w-4 h-4" />
                  <span>
                    {lang === 'ar'
                      ? 'الأسئلة التفاعلية المرتبطة بمنهج الصف (مجاناً)'
                      : 'Interactive Curriculum Question Bank (Free Practice)'}
                  </span>
                </span>
                <span className="text-xs font-semibold text-emerald-700 font-mono-num">
                  · {filteredGradeBankQuestions.length}{' '}
                  {lang === 'ar' ? 'سؤال تفاعلي جاهز' : 'ready MCQs'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {activeGradeBankQuestions.length > 0
                  ? lang === 'ar'
                    ? 'أي سؤال تفاعلي ترفعه الأكاديمية في بنك أسئلة هذا الصف يظهر هنا فوراً للطلاب للتدريب أونلاين بالصوت والتصحيح التلقائي.'
                    : 'All MCQs saved in the Question Bank for this grade appear here automatically for instant online student practice with audio.'
                  : lang === 'ar'
                  ? 'لم تُضف أسئلة في بنك هذا الصف بعد — فور إضافتها من لوحة التحكم ستظهر هنا تلقائياً كأسئلة تفاعلية للطلاب.'
                  : 'No questions added to this grade bank yet — once added in Admin, they appear here automatically as interactive questions.'}
              </p>

              {activeGradeBankUnits.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveBankUnitFilter('all')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      activeBankUnitFilter === 'all'
                        ? 'bg-sky-900 text-white border-sky-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'ar' ? 'كل الوحدات' : 'All Units'}
                  </button>
                  {activeGradeBankUnits.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setActiveBankUnitFilter(unit)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                        activeBankUnitFilter === unit
                          ? 'bg-sky-900 text-white border-sky-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {filteredGradeBankQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={launchGradeBankQuiz}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {lang === 'ar'
                      ? `ابدأ التدريب التفاعلي (${filteredGradeBankQuestions.length} سؤال)`
                      : `Start Interactive Practice (${filteredGradeBankQuestions.length} MCQs)`}
                  </span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminInitialTab('quizbank');
                    setAdminOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إضافة / إدارة أسئلة البنك' : 'Manage Bank'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Resource Cards */}
          {filteredResources.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 text-sm">
              {labels.emptyItems}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredResources.map((item) => {
                const gradeMeta = GRADES.find((g) => g.id === item.gradeId);
                const categoryText =
                  item.category === 'prep'
                    ? labels.catPrep
                    : item.category === 'exam'
                    ? labels.catExam
                    : item.category === 'worksheet'
                    ? labels.catWorksheet
                    : labels.catActivity;

                return (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2.5">
                      {/* Clean unboxed typographic metadata */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-sky-900">
                          {lang === 'ar' ? gradeMeta?.shortAr : gradeMeta?.shortEn}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{categoryText}</span>
                        {item.isInteractive ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{labels.interactiveLabel}</span>
                          </>
                        ) : (item.category === 'activity' || item.category === 'worksheet') ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{labels.nonInteractiveLabel}</span>
                          </>
                        ) : null}
                        <span aria-hidden="true">·</span>
                        <span className={item.isPaid ? 'font-semibold text-amber-700 font-mono-num' : 'font-semibold text-emerald-700'}>
                          {item.isPaid ? `${item.priceEgp} ${labels.egp}` : labels.freeLabel}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900 leading-snug">
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {lang === 'ar' ? item.descriptionAr : item.descriptionEn}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-4 border-t border-slate-100">
                      {!item.isPaid || isItemUnlocked(unlockedState, item.id) ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              downloadTextOrHtmlFile({
                                fileName: item.fileName || `${item.id}.html`,
                                title: lang === 'ar' ? item.titleAr : item.titleEn,
                                subtitle: `${lang === 'ar' ? gradeMeta?.nameAr : gradeMeta?.nameEn} · ${categoryText}`,
                                bodyText: item.contentText,
                                fileDataUrl: item.fileDataUrl,
                                externalUrl: item.externalUrl,
                                brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                                logoDataUrl: settings.logoDataUrl,
                                analyticsSection: 'grades',
                                analyticsItemId: item.id,
                                analyticsLang: lang,
                              })
                            }
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 transition-colors whitespace-nowrap"
                          >
                            {item.isPaid ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                            <span>
                              {item.isPaid
                                ? lang === 'ar'
                                  ? 'مفعّل — تحميل الآن'
                                  : 'Unlocked — Download'
                                : labels.downloadBtn}
                            </span>
                          </button>
                          {item.isInteractive && (
                            <button
                              type="button"
                              onClick={() => openInteractiveResource(item)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>{labels.previewInteractiveBtn}</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {item.isInteractive && (
                            <button
                              type="button"
                              onClick={() => openInteractiveResource(item)}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 transition-colors whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>{labels.previewInteractiveBtn}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPaymentIntent({
                                itemType:
                                  item.category === 'exam'
                                    ? 'exam'
                                    : item.category === 'worksheet'
                                    ? 'worksheet'
                                    : 'activity',
                                itemTitle: lang === 'ar' ? item.titleAr : item.titleEn,
                                amountEgp: item.priceEgp,
                                targetType: 'resource',
                                targetId: item.id,
                                onUnlockedDownload: () =>
                                  downloadTextOrHtmlFile({
                                    fileName: item.fileName || `${item.id}.html`,
                                    title: lang === 'ar' ? item.titleAr : item.titleEn,
                                    subtitle: `${lang === 'ar' ? gradeMeta?.nameAr : gradeMeta?.nameEn} · ${categoryText}`,
                                    bodyText: item.contentText,
                                    fileDataUrl: item.fileDataUrl,
                                    externalUrl: item.externalUrl,
                                    brandHeader:
                                      lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                                    logoDataUrl: settings.logoDataUrl,
                                    analyticsSection: 'grades',
                                    analyticsItemId: item.id,
                                    analyticsLang: lang,
                                  }),
                              })
                            }
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors whitespace-nowrap"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {labels.buyInstapayBtn} · {item.priceEgp} {labels.egp}
                            </span>
                          </button>
                        </div>
                      )}

                      {item.allowWhiteLabel && (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentIntent({
                              itemType: 'whitelabel',
                              itemTitle: `${lang === 'ar' ? 'نسخة مخصصة بدون لوجو:' : 'White-Label Custom Edition:'} ${
                                lang === 'ar' ? item.titleAr : item.titleEn
                              }`,
                              amountEgp: settings.whiteLabelPriceEgp,
                              allowCustomBranding: true,
                              onUnlockedDownload: (customBrand) =>
                                downloadTextOrHtmlFile({
                                  fileName: `Custom_${item.fileName || `${item.id}.html`}`,
                                  title: lang === 'ar' ? item.titleAr : item.titleEn,
                                  subtitle: `${lang === 'ar' ? gradeMeta?.nameAr : gradeMeta?.nameEn} · ${categoryText}`,
                                  bodyText: item.contentText,
                                  fileDataUrl: item.fileDataUrl,
                                  externalUrl: item.externalUrl,
                                  brandHeader:
                                    customBrand ||
                                    (lang === 'ar' ? settings.academyNameAr : settings.academyNameEn),
                                  logoDataUrl: customBrand ? undefined : settings.logoDataUrl,
                                  watermarkMode: customBrand ? 'none' : 'student',
                                  analyticsSection: 'grades',
                                  analyticsItemId: item.id,
                                  analyticsLang: lang,
                                }),
                            })
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap"
                        >
                          <Stamp className="w-3.5 h-3.5 text-amber-700" />
                          <span>
                            {labels.customBrandBtn} · {settings.whiteLabelPriceEgp} {labels.egp}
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
      </section>

      {/* Section 1B: Numbered Worksheet & Foundation Activity Library */}
      <WorksheetPacksSection
        lang={lang}
        packs={packs}
        items={packItems}
        settings={settings}
        isAdmin={isAdmin}
        unlockedState={unlockedState}
        onOpenAdminPacks={() => {
          setAdminInitialTab('packs');
          setAdminOpen(true);
        }}
        onJumpToPapers={() => scrollToTargetSection('papers-news')}
        onRequestPayment={(intent) => setPaymentIntent(intent)}
      />
        </>
      )}

      {/* Library View: Illustrated Stories + Paid German-to-Arabic Booklets */}
      {activeView === 'library' && (
        <>
          {/* Section 2: Illustrated English Stories (Paid via InstaPay -> WhatsApp) */}
      <section id="stories" className="py-16 sm:py-20 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-3xl space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {labels.storiesTitle}
            </h2>
            <p className="text-slate-600 text-base leading-relaxed">{labels.storiesLead}</p>
          </div>

          {/* All Stories Together Bundle Offer Card */}
          {(() => {
            const paidStories = stories.filter((s) => s.isPaid && s.priceEgp > 0);
            const totalStoriesSum = paidStories.reduce((sum, s) => sum + (Number(s.priceEgp) || 0), 0);
            const bundlePrice = settings.storiesBundlePriceEgp ?? 300;
            const bundleEnabled =
              settings.storiesBundleEnabled !== false && paidStories.length > 0 && bundlePrice > 0;
            if (!bundleEnabled) return null;

            const bundleUnlocked = isStoriesBundleUnlocked(unlockedState);
            const savings = totalStoriesSum > bundlePrice ? totalStoriesSum - bundlePrice : 0;

            return (
              <div className="bg-gradient-to-br from-sky-950 via-sky-900 to-slate-900 text-white rounded-3xl p-5 sm:p-7 border border-sky-800 shadow-lg">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950">
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {lang === 'ar' ? 'عرض التوفير الشامل للقصص' : 'Complete Stories Bundle Offer'}
                        </span>
                      </span>
                      <span className="text-sky-200 font-semibold">
                        {lang === 'ar'
                          ? `${stories.length} قصص مصوّرة (عربي وإنجليزي) في باقة واحدة`
                          : `${stories.length} Illustrated Stories (AR & EN) Included`}
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-extrabold leading-snug text-white">
                      {lang === 'ar'
                        ? `احصل على كل القصص معاً بـ ${bundlePrice} ${labels.egp} فقط`
                        : `Get All Stories Together for Only ${bundlePrice} ${labels.egp}`}
                    </h3>

                    <p className="text-sm text-sky-100/90 leading-relaxed max-w-2xl">
                      {lang === 'ar'
                        ? 'بدلاً من شراء كل قصة بمفردها، افتح مكتبة القصص كاملة (العربية والإنجليزية) دفعة واحدة بمجرد رفع صورة رسالة الدفع لتفتح لك كل القصص الحالية والجديدة فوراً.'
                        : 'Instead of unlocking stories one by one, unlock the entire Arabic & English illustrated stories library immediately by uploading your payment screenshot.'}
                    </p>
                  </div>

                  <div className="shrink-0 bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 min-w-0 lg:min-w-[270px]">
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold text-sky-200">
                          {lang === 'ar' ? 'سعر الباقة الكاملة' : 'Bundle Price'}
                        </p>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl sm:text-3xl font-extrabold text-amber-300 font-mono-num">
                            {bundlePrice} {labels.egp}
                          </span>
                          {savings > 0 && (
                            <span className="text-xs text-sky-200/80 line-through font-mono-num">
                              {totalStoriesSum} {labels.egp}
                            </span>
                          )}
                        </div>
                      </div>
                      {savings > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold shrink-0">
                          {lang === 'ar' ? `وفّر ${savings} ج.م` : `Save ${savings} EGP`}
                        </span>
                      )}
                    </div>

                    {bundleUnlocked ? (
                      <div className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold text-center">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {lang === 'ar'
                            ? 'مفعّلة الآن — كل القصص مفتوحة للتحميل'
                            : 'Active — All Stories Unlocked'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentIntent({
                              itemType: 'story_bundle',
                              itemTitle:
                                lang === 'ar'
                                  ? `عرض كل القصص معاً (${stories.length} قصص)`
                                  : `All Stories Complete Bundle (${stories.length} stories)`,
                              amountEgp: bundlePrice,
                              targetType: 'stories_bundle',
                              targetId: 'all_stories',
                              extraNote:
                                lang === 'ar'
                                  ? 'باقة كل القصص كاملة (عربي وإنجليزي) — تفتح جميع القصص الحالية والمضافة لاحقاً.'
                                  : 'Complete Stories Bundle — unlocks all illustrated Arabic & English stories.',
                            })
                          }
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl shadow-sm transition-colors text-center"
                        >
                          <span>
                            {lang === 'ar'
                              ? `ادفع وافتح كل القصص · ${bundlePrice} ${labels.egp}`
                              : `Pay & Unlock All Stories · ${bundlePrice} ${labels.egp}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCodeModalFeedback(null);
                            setCodeModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-sky-100 hover:text-white py-1"
                        >
                          <KeyRound className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {lang === 'ar' ? 'معك كود تفعيل الباقة؟ فعّل هنا' : 'Have a bundle code? Redeem here'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {stories.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 text-sm">
              {labels.emptyItems}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {stories.map((story) => (
                <article
                  key={story.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-gradient-to-br from-sky-900 to-amber-700">
                    <img
                      src={story.coverUrl}
                      alt={lang === 'ar' ? story.titleAr : story.titleEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-7 p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      {settings.logoDataUrl && (
                        <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
                          <img
                            src={settings.logoDataUrl}
                            alt={lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
                            referrerPolicy="no-referrer"
                            className="h-5 w-auto max-w-[72px] object-contain rounded shrink-0"
                          />
                          <span className="text-[11px] font-semibold text-slate-600 truncate">
                            {lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{story.levelLabel}</span>
                        <span aria-hidden="true">·</span>
                        {!story.isPaid || story.priceEgp <= 0 ? (
                          <span className="font-semibold text-emerald-700">{labels.freeLabel}</span>
                        ) : (
                          <span className="font-semibold text-amber-700 font-mono-num">
                            {story.priceEgp} {labels.egp}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {lang === 'ar' ? story.titleAr : story.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {lang === 'ar' ? story.summaryAr : story.summaryEn}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setExcerptStory(story)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{labels.readExcerpt}</span>
                      </button>
                      {parseSimpleQuizJson(story.quizJson).length > 0 && (
                        <button
                          type="button"
                          onClick={() => setQuizStory(story)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-xl hover:bg-indigo-100 whitespace-nowrap"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'ar'
                              ? `امتحان الرواية (${parseSimpleQuizJson(story.quizJson).length} سؤال)`
                              : `Novel Exam (${parseSimpleQuizJson(story.quizJson).length} Qs)`}
                          </span>
                        </button>
                      )}
                      {!story.isPaid || story.priceEgp <= 0 || isItemUnlocked(unlockedState, story.id, 'story') ? (
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextOrHtmlFile({
                              fileName: story.fileName || `${story.id}.html`,
                              title: lang === 'ar' ? story.titleAr : story.titleEn,
                              subtitle: story.levelLabel,
                              bodyText: story.previewExcerpt,
                              fileDataUrl: story.fileDataUrl,
                              externalUrl: story.externalUrl,
                              brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                              logoDataUrl: settings.logoDataUrl,
                              analyticsSection: 'stories',
                              analyticsItemId: story.id,
                              analyticsLang: lang,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 whitespace-nowrap"
                        >
                          {!story.isPaid || story.priceEgp <= 0 ? (
                            <Download className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {!story.isPaid || story.priceEgp <= 0
                              ? lang === 'ar'
                                ? 'تحميل القصة مجاناً'
                                : 'Download Free Story'
                              : lang === 'ar'
                              ? 'مفعّلة — تحميل القصة'
                              : 'Unlocked — Download Story'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentIntent({
                              itemType: 'story',
                              itemTitle: lang === 'ar' ? story.titleAr : story.titleEn,
                              amountEgp: story.priceEgp,
                              targetType: 'story',
                              targetId: story.id,
                              onUnlockedDownload: () =>
                                downloadTextOrHtmlFile({
                                  fileName: story.fileName || `${story.id}.html`,
                                  title: lang === 'ar' ? story.titleAr : story.titleEn,
                                  subtitle: story.levelLabel,
                                  bodyText: story.previewExcerpt,
                                  fileDataUrl: story.fileDataUrl,
                                  externalUrl: story.externalUrl,
                                  brandHeader:
                                    lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                                  logoDataUrl: settings.logoDataUrl,
                                  analyticsSection: 'stories',
                                  analyticsItemId: story.id,
                                  analyticsLang: lang,
                                }),
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap"
                        >
                          <span>
                            {labels.unlockStory} · {story.priceEgp} {labels.egp}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Contextual Explore Strip for Direct Social Post Visitors */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700">
              {lang === 'ar'
                ? 'استكشف أيضاً أقساماً مجانية ومدفوعة أخرى في المنصة:'
                : 'Also explore free & interactive sections across the platform:'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => scrollToTargetSection('english-games')}
                className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 whitespace-nowrap"
              >
                {lang === 'ar' ? 'ألعاب الإنجليزي (مجاناً بالشهادة)' : 'Free English Games'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('decision-lab')}
                className="px-3 py-1.5 text-xs font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 whitespace-nowrap"
              >
                {lang === 'ar' ? 'صنّاع القرار والمبدعين (مجاناً)' : 'Free Decision Lab'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('iq-tests')}
                className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
              >
                {lang === 'ar' ? 'اختبارات الذكاء (مجاناً بالشهادة)' : 'Free IQ Lab'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('coding-game')}
                className="px-3 py-1.5 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 whitespace-nowrap"
              >
                {lang === 'ar' ? 'ألعاب البرمجة (مجاناً بالشهادة)' : 'Free Coding Games'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('worksheet-library')}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap"
              >
                {lang === 'ar' ? 'حزم أوراق العمل' : 'Worksheet Packs'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('grades')}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap"
              >
                {lang === 'ar' ? 'الصفوف والتحضير' : 'All Grades'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2B: Simplified English Literature & Shakespeare Drama PDF + Quizzes */}
      <EnglishLiteratureSection
        lang={lang}
        works={literatureWorks}
        settings={settings}
        unlockedState={unlockedState}
        isAdmin={isAdmin}
        onRequestPurchase={(intent) => setPaymentIntent(intent)}
        onOpenAdminLiterature={() => {
          setAdminInitialTab('literature');
          setAdminOpen(true);
        }}
      />

      {/* Section 2C: Multilingual Conversation Booklets (Italian, German & Turkish) + MP3 & Quizzes */}
      <GermanConversationsSection
        lang={lang}
        booklets={germanBooklets}
        settings={settings}
        unlockedState={unlockedState}
        isAdmin={isAdmin}
        onRequestPurchase={(intent) => setPaymentIntent(intent)}
        onOpenAdminGerman={() => {
          setAdminInitialTab('german');
          setAdminOpen(true);
        }}
      />
        </>
      )}

      {/* Teachers View: Quiz Bank, Studio, AI Certificates & Partner Courses */}
      {activeView === 'teachers' && (
        <>
          {/* Section 4: Question Bank & Term-Subscribed Teacher Quiz Studio */}
          <TeacherQuizSection
            lang={lang}
            user={user}
            isAdmin={isAdmin}
            settings={settings}
            questionBank={questionBank}
            myQuizzes={myQuizzes}
            attempts={quizAttempts}
            subscription={mySubscription}
            onRequireSignIn={handleSignIn}
            onRequestPayment={(intent) => setPaymentIntent(intent)}
            onPreviewStudentDemo={() => setSharedQuizId('demo_preview')}
          />

          {/* Section 6: Teacher Lesson Prep Studio + Facebook Sharing */}
          <TeacherPrepStudio lang={lang} user={user} settings={settings} onRequireSignIn={handleSignIn} />

          {/* Section 3: AI Appreciation Certificates */}
          <CertificateStudio
            lang={lang}
            settings={settings}
            onOrderCertificate={(intent) => setPaymentIntent(intent)}
          />

          {/* Section 5: Free Affiliate Courses for Teachers */}
          <CoursesAffiliateSection
            lang={lang}
            courses={courses}
            isAdmin={isAdmin}
            onOpenAdminCourses={() => {
              setAdminInitialTab('courses');
              setAdminOpen(true);
            }}
          />
        </>
      )}

      {/* Kids View: English Games, Coding Quest, IQ Lab & Decision Makers */}
      {activeView === 'kids' && (
        <>
          {/* Section 5D: 4 Interactive English Learning Mini-Games (Free + Badges + PDF Certificate) */}
          <EnglishGamesSection lang={lang} settings={settings} />

          {/* Section 5C: Interactive Kids Coding Adventure Game (CodeQuest) */}
          <KidsCodingGameSection lang={lang} settings={settings} />

          {/* Section 5B: Free IQ & Cognitive Challenges (Kids & Adults) */}
          <IqChallengeSection lang={lang} settings={settings} />

          {/* Section 5E: Decision Makers & Creators Lab (Free + 3 Age Tiers + Safe Off-Screen Missions + PDF) */}
          <DecisionLabSection lang={lang} settings={settings} />
        </>
      )}

      {/* IELTS Simulation, Drills & Diagnostic Report View */}
      {activeView === 'ielts' && (
        <IeltsPortalSection
          lang={lang}
          settings={settings}
          tests={ieltsTests}
          unlockedState={unlockedState}
          isAdmin={isAdmin}
          onRequestPayment={(intent) => setPaymentIntent(intent)}
          onOpenCodeModal={() => {
            setCodeModalFeedback(null);
            setCodeModalOpen(true);
          }}
          onOpenAdminIelts={() => {
            setAdminInitialTab('ielts');
            setAdminOpen(true);
          }}
        />
      )}

      {/* Section 7 (Curriculum View): Official Papers & Simple News + Classroom Showcase */}
      {activeView === 'curriculum' && (
        <>
          <section id="papers-news" className="py-16 sm:py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Official School Papers & Books */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
                  <FileText className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'كتب وأوراق ونماذج المعلم' : 'Books & Teacher Papers'}</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900">{labels.papersTitle}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{labels.papersLead}</p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminInitialTab('papers');
                    setAdminOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl hover:bg-sky-100 whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إدارة الأوراق والكتب' : 'Manage Books & Papers'}</span>
                </button>
              )}
            </div>

            {papers.length === 0 ? (
              <p className="text-sm text-slate-500">{labels.emptyItems}</p>
            ) : (
              <div className="space-y-4">
                {papers.map((paper) => {
                  const unlocked = isItemUnlocked(unlockedState, paper.id);
                  const canDownload = !paper.isPaid || paper.priceEgp <= 0 || unlocked;
                  const isBookSlot = Boolean(
                    paper.coverUrl ||
                      paper.id === 'paper_senior_teacher_book' ||
                      paper.id === 'paper_quran_dotted_booklet' ||
                      paper.categoryAr?.includes('كتب') ||
                      paper.categoryAr?.includes('كتيب')
                  );

                  return (
                    <div
                      key={paper.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0 flex-1">
                        {paper.coverUrl ? (
                          <img
                            src={paper.coverUrl}
                            alt={lang === 'ar' ? paper.titleAr : paper.titleEn}
                            referrerPolicy="no-referrer"
                            className="w-20 sm:w-24 aspect-[3/4] rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0"
                          />
                        ) : isBookSlot ? (
                          isAdmin ? (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminInitialTab('papers');
                                setAdminOpen(true);
                              }}
                              className="w-20 sm:w-24 aspect-[3/4] rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 flex flex-col items-center justify-center p-2 text-center gap-1 shrink-0 transition-colors"
                            >
                              <BookOpen className="w-5 h-5 text-slate-400" />
                              <span className="text-[11px] font-semibold text-slate-600 leading-tight">
                                {lang === 'ar' ? 'أضيفي الغلاف' : 'Add Cover'}
                              </span>
                            </button>
                          ) : (
                            <div className="w-20 sm:w-24 aspect-[3/4] rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-2 text-center gap-1 shrink-0">
                              <BookOpen className="w-5 h-5 text-slate-400" />
                              <span className="text-[11px] font-medium text-slate-500 leading-tight">
                                {lang === 'ar' ? 'غلاف الكتاب' : 'Book Cover'}
                              </span>
                            </div>
                          )
                        ) : null}

                        <div className="space-y-1 min-w-0">
                          <p className="text-xs font-medium text-slate-500">
                            {lang === 'ar' ? paper.categoryAr : paper.categoryEn} ·{' '}
                            {paper.isPaid && paper.priceEgp > 0 ? (
                              <span className="font-semibold text-amber-700 font-mono-num">
                                {paper.priceEgp} {labels.egp}
                              </span>
                            ) : (
                              <span className="font-semibold text-emerald-700">{labels.freeLabel}</span>
                            )}
                          </p>
                          <h3 className="text-base font-bold text-slate-900">
                            {lang === 'ar' ? paper.titleAr : paper.titleEn}
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {lang === 'ar' ? paper.descriptionAr : paper.descriptionEn}
                          </p>
                        </div>
                      </div>

                      {canDownload ? (
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextOrHtmlFile({
                              fileName: paper.fileName || `${paper.id}.html`,
                              title: lang === 'ar' ? paper.titleAr : paper.titleEn,
                              subtitle: lang === 'ar' ? paper.categoryAr : paper.categoryEn,
                              bodyText: paper.contentText,
                              fileDataUrl: paper.fileDataUrl,
                              externalUrl: paper.externalUrl,
                              brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                              logoDataUrl: settings.logoDataUrl,
                              analyticsSection: 'papers',
                              analyticsItemId: paper.id,
                              analyticsLang: lang,
                            })
                          }
                          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                            paper.isPaid && paper.priceEgp > 0
                              ? 'bg-emerald-700 hover:bg-emerald-600'
                              : 'bg-sky-900 hover:bg-sky-800'
                          }`}
                        >
                          {paper.isPaid && paper.priceEgp > 0 ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          <span>
                            {paper.isPaid && paper.priceEgp > 0
                              ? lang === 'ar'
                                ? 'مفعّل — تحميل الآن'
                                : 'Unlocked — Download'
                              : labels.downloadBtn}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPaymentIntent({
                              itemType: 'paper',
                              itemTitle: lang === 'ar' ? paper.titleAr : paper.titleEn,
                              amountEgp: paper.priceEgp,
                              targetType: 'paper',
                              targetId: paper.id,
                              onUnlockedDownload: () =>
                                downloadTextOrHtmlFile({
                                  fileName: paper.fileName || `${paper.id}.html`,
                                  title: lang === 'ar' ? paper.titleAr : paper.titleEn,
                                  subtitle: lang === 'ar' ? paper.categoryAr : paper.categoryEn,
                                  bodyText: paper.contentText,
                                  fileDataUrl: paper.fileDataUrl,
                                  externalUrl: paper.externalUrl,
                                  brandHeader:
                                    lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                                  logoDataUrl: settings.logoDataUrl,
                                  analyticsSection: 'papers',
                                  analyticsItemId: paper.id,
                                  analyticsLang: lang,
                                }),
                            })
                          }
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {labels.buyInstapayBtn} · {paper.priceEgp} {labels.egp}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  {lang === 'ar'
                    ? `هل تبحثين عن مجموعات التأسيس المرقّمة (${packs.length} مجموعات)؟`
                    : `Looking for numbered foundation worksheet packs (${packs.length} packs)?`}
                </p>
                <p className="text-xs text-slate-600">
                  {lang === 'ar'
                    ? 'تأسيس الحروف العربية والإنجليزية والأرقام وتحسين الخط موجودة في قسم مكتبة الحزم المرقّمة بالأعلى.'
                    : 'Arabic/English tracing, numbers, and handwriting packs are in the Worksheet Packs library above.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => scrollToTargetSection('worksheet-library')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-900 bg-white border border-sky-200 rounded-xl hover:bg-sky-50 whitespace-nowrap shrink-0"
              >
                <span>{lang === 'ar' ? 'انتقلي إلى حزم التأسيس' : 'Go to Foundation Packs'}</span>
                {lang === 'ar' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Simple News Feed */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
                <Newspaper className="w-4 h-4" />
                <span>{lang === 'ar' ? 'أخبار المنصة' : 'Updates'}</span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">{labels.newsTitle}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{labels.newsLead}</p>
            </div>

            {news.length === 0 ? (
              <p className="text-sm text-slate-500">{labels.emptyItems}</p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden">
                {news.map((item) => (
                  <article key={item.id} className="p-5 space-y-2">
                    <p className="text-xs font-semibold text-sky-900">
                      {lang === 'ar' ? item.tagAr : item.tagEn}
                    </p>
                    <h3 className="text-base font-bold text-slate-900">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {lang === 'ar' ? item.bodyAr : item.bodyEn}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Real Students in Classrooms Showcase (Inside Curriculum View) */}
      <section id="classroom-gallery" className="py-12 sm:py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold tracking-wide text-sky-900 uppercase">
                {lang === 'ar' ? 'من داخل فصولنا' : 'Inside Our Classrooms'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                {lang === 'ar'
                  ? 'تلاميذ حقيقيون يتعلّمون الإنجليزية خطوة بخطوة'
                  : 'Real Students Practicing English Step by Step'}
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              {lang === 'ar'
                ? 'من حصص الصوتيات للأطفال وحتى اختبارات التابلت وشهادات التفوق المدرسية.'
                : 'From phonics flashcards for early learners to digital tablet quizzes and printed recognition awards.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                <img
                  src={CLASSROOM_PHONICS_IMAGE}
                  alt={
                    lang === 'ar'
                      ? 'أطفال المرحلة الابتدائية يرتبون بطاقات الصوتيات الإنجليزية مع المعلمة'
                      : 'Primary students sorting English phonics flashcards with their teacher'
                  }
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-amber-700">
                    {lang === 'ar' ? 'تأسيس وروضة · 5–8 سنوات' : 'Early Phonics · Ages 5–8'}
                  </p>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === 'ar' ? 'بطاقات الصوتيات وبناء الكلمات' : 'Hands-on Phonics & Word Building'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToTargetSection('worksheet-library')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900 hover:underline underline-offset-4 self-start"
                >
                  <span>{lang === 'ar' ? 'تصفح حزم التأسيس' : 'Browse Foundation Packs'}</span>
                  {lang === 'ar' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                <img
                  src={STUDENT_TABLET_IMAGE}
                  alt={
                    lang === 'ar'
                      ? 'طالب في المرحلة الإعدادية يحل اختبار إنجليزي تفاعلي على التابلت'
                      : 'Middle school student practicing an interactive English quiz on a tablet'
                  }
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-sky-900">
                    {lang === 'ar' ? 'كل الصفوف الدراسية · بنك الأسئلة' : 'All Grade Levels · Interactive Quizzes'}
                  </p>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === 'ar' ? 'تدريب إلكتروني فوري بالتابلت والهاتف' : 'Self-Grading Tablet Practice'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToTargetSection('grades')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900 hover:underline underline-offset-4 self-start"
                >
                  <span>{lang === 'ar' ? 'جرّب أسئلة صفك الآن' : 'Practice Grade Quizzes'}</span>
                  {lang === 'ar' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                <img
                  src={STUDENT_AWARD_IMAGE}
                  alt={
                    lang === 'ar'
                      ? 'تلميذة متفوقة تحمل شهادة تقدير باللغة الإنجليزية بجانب معلمتها'
                      : 'Proud student holding her printed English excellence certificate beside her teacher'
                  }
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-emerald-700">
                    {lang === 'ar' ? 'تكريم الطلاب · شهادات فورية' : 'Student Recognition · Printable Awards'}
                  </p>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === 'ar' ? 'شهادات تفوق تشجع كل متعلّم' : 'Personalized Certificates That Inspire'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToTargetSection('certificates')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900 hover:underline underline-offset-4 self-start"
                >
                  <span>{lang === 'ar' ? 'افتح استوديو الشهادات' : 'Open Certificate Studio'}</span>
                  {lang === 'ar' ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>
        </>
      )}

      {/* Footer */}
      <footer className="mt-auto bg-slate-950 text-slate-300 py-10 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-white">
                © 2026 {lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
              </p>
              <p className="text-slate-400">
                {lang === 'ar' ? 'بوابة تعليمية للغة الإنجليزية · تواصل الشراكات: ' : 'Bilingual ESL Education Portal · Inquiries & Partnerships: '}
                <a
                  href={`mailto:${settings.contactEmail || 'lailafarag210@gmail.com'}`}
                  className="text-slate-200 hover:text-white underline underline-offset-4"
                >
                  {settings.contactEmail || 'lailafarag210@gmail.com'}
                </a>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={() => scrollToTargetSection('about')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {lang === 'ar' ? 'عن الأكاديمية' : 'About Us'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('contact')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {lang === 'ar' ? 'تواصل معنا' : 'Contact Us'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('courses')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {lang === 'ar' ? 'الكورسات' : 'Courses'}
              </button>
              <button
                type="button"
                onClick={() => scrollToTargetSection('affiliate-disclosure')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {lang === 'ar' ? 'إفصاح الشراكات' : 'Affiliate Disclosure'}
              </button>
              <button
                type="button"
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {labels.switchLang}
              </button>
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {labels.adminControlBtn}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-4 leading-relaxed">
            {lang === 'ar'
              ? 'إفصاح الشفافية: بعض الروابط الخارجية في قسم الكورسات التعليمية قد تكون روابط تسويق بالعمولة (Affiliate Links عبر شبكات مثل Impact وغيرها)، مما يساعد على دعم استمرارية الأدوات والموارد المجانية للمعلمين والطلاب دون أي تكلفة إضافية عليك.'
              : 'Affiliate Disclosure: Select external partner links in our Courses section may be affiliate links (including Impact partner programs). If you enroll via those links, LinguaCraft Academy may earn a commission at no additional cost to you.'}
          </p>
        </div>
      </footer>

      {/* Standalone Activation Code Redemption Modal */}
      {codeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-7 space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                  <KeyRound className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تفعيل المحتوى بكود' : 'Redeem Activation Code'}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  {lang === 'ar' ? 'أدخل كود التفعيل المرسل لك عبر واتساب' : 'Enter your WhatsApp Activation Code'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCodeModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRedeemStandaloneCode} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={codeStudentName}
                  onChange={(e) => {
                    setCodeStudentName(e.target.value);
                    saveStudentIdentity(e.target.value, codeStudentPhone);
                  }}
                  placeholder={lang === 'ar' ? 'اسم الطالب (للعلامة المائية)' : 'Student Name (Watermark)'}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-sky-800"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={codeStudentPhone}
                  onChange={(e) => {
                    setCodeStudentPhone(e.target.value);
                    saveStudentIdentity(codeStudentName, e.target.value);
                  }}
                  placeholder={lang === 'ar' ? 'رقم التليفون (010...)' : 'Phone (010...)'}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:outline-none focus:border-sky-800"
                />
              </div>
              <input
                type="text"
                dir="ltr"
                value={codeModalInput}
                onChange={(e) => setCodeModalInput(e.target.value.toUpperCase())}
                placeholder="LC-XXXX-XXXX"
                className="w-full px-4 py-3 text-sm font-mono font-bold tracking-wider uppercase border border-slate-300 rounded-xl focus:outline-none focus:border-sky-800"
              />
              <button
                type="submit"
                disabled={codeModalBusy || !codeModalInput.trim()}
                className="w-full py-2.5 text-sm font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 disabled:opacity-60 transition-colors"
              >
                {codeModalBusy
                  ? lang === 'ar'
                    ? 'جاري التحقق من الكود...'
                    : 'Verifying code...'
                  : lang === 'ar'
                  ? 'تفعيل وفتح الملف الآن'
                  : 'Activate & Unlock Now'}
              </button>
            </form>

            {codeModalFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  codeModalFeedback.ok
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border border-rose-200 text-rose-800'
                }`}
              >
                {codeModalFeedback.text}
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              {lang === 'ar'
                ? 'بمجرد التفعيل يُفتح الملف أو الحزمة أو القصة مباشرة على جهازك بدون الحاجة لتسجيل دخول.'
                : 'Once activated, the resource, pack, or story unlocks immediately on this browser.'}
            </p>
          </div>
        </div>
      )}

      {/* Story Excerpt Modal */}
      {excerptStory && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-lg w-full p-5 sm:p-8 space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto">
            <div className="space-y-1.5">
              {settings.logoDataUrl && (
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <img
                    src={settings.logoDataUrl}
                    alt={lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
                    referrerPolicy="no-referrer"
                    className="h-6 w-auto max-w-[84px] object-contain rounded shrink-0"
                  />
                  <span className="text-xs font-semibold text-slate-600">
                    {lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
                  </span>
                </div>
              )}
              <p className="text-xs font-semibold text-sky-900">{excerptStory.levelLabel}</p>
              <h3 className="text-xl font-bold text-slate-900">
                {lang === 'ar' ? excerptStory.titleAr : excerptStory.titleEn}
              </h3>
            </div>
            <p
              dir="auto"
              className="text-sm sm:text-base text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-5"
            >
              {excerptStory.previewExcerpt}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExcerptStory(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  {labels.closeBtn}
                </button>
                {parseSimpleQuizJson(excerptStory.quizJson).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = excerptStory;
                      setExcerptStory(null);
                      setQuizStory(chosen);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ar'
                        ? `دخول امتحان القصة (${parseSimpleQuizJson(excerptStory.quizJson).length} سؤال)`
                        : `Take Story Exam (${parseSimpleQuizJson(excerptStory.quizJson).length} Qs)`}
                    </span>
                  </button>
                )}
              </div>
              {!excerptStory.isPaid || excerptStory.priceEgp <= 0 || isItemUnlocked(unlockedState, excerptStory.id, 'story') ? (
                <button
                  type="button"
                  onClick={() => {
                    const chosen = excerptStory;
                    setExcerptStory(null);
                    downloadTextOrHtmlFile({
                      fileName: chosen.fileName || `${chosen.id}.html`,
                      title: lang === 'ar' ? chosen.titleAr : chosen.titleEn,
                      subtitle: chosen.levelLabel,
                      bodyText: chosen.previewExcerpt,
                      fileDataUrl: chosen.fileDataUrl,
                      externalUrl: chosen.externalUrl,
                      brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                      logoDataUrl: settings.logoDataUrl,
                      analyticsSection: 'stories',
                      analyticsItemId: chosen.id,
                      analyticsLang: lang,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-600"
                >
                  {!excerptStory.isPaid || excerptStory.priceEgp <= 0 ? (
                    <Download className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {!excerptStory.isPaid || excerptStory.priceEgp <= 0
                      ? lang === 'ar'
                        ? 'تحميل القصة مجاناً'
                        : 'Download Free Story'
                      : lang === 'ar'
                      ? 'مفعّلة — تحميل القصة'
                      : 'Unlocked — Download Story'}
                  </span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {settings.storiesBundleEnabled !== false && (settings.storiesBundlePriceEgp ?? 300) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const bundlePrice = settings.storiesBundlePriceEgp ?? 300;
                        setExcerptStory(null);
                        setPaymentIntent({
                          itemType: 'story_bundle',
                          itemTitle:
                            lang === 'ar'
                              ? `عرض كل القصص معاً (${stories.length} قصص)`
                              : `All Stories Complete Bundle (${stories.length} stories)`,
                          amountEgp: bundlePrice,
                          targetType: 'stories_bundle',
                          targetId: 'all_stories',
                        });
                      }}
                      className="px-3.5 py-2 text-xs font-bold text-amber-950 bg-amber-300 rounded-lg hover:bg-amber-200"
                    >
                      {lang === 'ar'
                        ? `كل القصص معاً · ${settings.storiesBundlePriceEgp ?? 300} ${labels.egp}`
                        : `All Stories · ${settings.storiesBundlePriceEgp ?? 300} ${labels.egp}`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = excerptStory;
                      setExcerptStory(null);
                      setPaymentIntent({
                        itemType: 'story',
                        itemTitle: lang === 'ar' ? chosen.titleAr : chosen.titleEn,
                        amountEgp: chosen.priceEgp,
                        targetType: 'story',
                        targetId: chosen.id,
                        onUnlockedDownload: () =>
                          downloadTextOrHtmlFile({
                            fileName: chosen.fileName || `${chosen.id}.html`,
                            title: lang === 'ar' ? chosen.titleAr : chosen.titleEn,
                            subtitle: chosen.levelLabel,
                            bodyText: chosen.previewExcerpt,
                            fileDataUrl: chosen.fileDataUrl,
                            externalUrl: chosen.externalUrl,
                            brandHeader:
                              lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                            logoDataUrl: settings.logoDataUrl,
                            analyticsSection: 'stories',
                            analyticsItemId: chosen.id,
                            analyticsLang: lang,
                          }),
                      });
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-sky-900 rounded-lg hover:bg-sky-800"
                  >
                    {labels.unlockStory} · {excerptStory.priceEgp} {labels.egp}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Story / Novel Exam & Mistake Correction Modal */}
      {quizStory && (
        <SimpleInteractiveQuizModal
          key={quizStory.id}
          open={Boolean(quizStory)}
          lang={lang}
          title={lang === 'ar' ? quizStory.titleAr : quizStory.titleEn}
          subtitle={
            lang === 'ar'
              ? 'امتحان تفاعلي بالنتيجة النهائية وتصحيح الأخطاء والإجابة الصحيحة'
              : 'Interactive Story Exam · Final Score & Mistake Review'
          }
          questions={parseSimpleQuizJson(quizStory.quizJson)}
          speechLang="en-GB"
          defaultExamMode={true}
          onClose={() => setQuizStory(null)}
        />
      )}

      {/* Interactive Quiz Sandbox Modal */}
      <InteractiveQuizModal
        key={activeQuiz?.id || 'closed'}
        resource={activeQuiz}
        lang={lang}
        academyName={lang === 'ar' ? settings.academyNameAr : settings.academyNameEn}
        logoDataUrl={settings.logoDataUrl}
        questionBank={questionBank}
        onClose={() => setActiveQuiz(null)}
        onBuyFull={(res) =>
          setPaymentIntent({
            itemType: 'activity',
            itemTitle: lang === 'ar' ? res.titleAr : res.titleEn,
            amountEgp: res.priceEgp,
            targetType: 'resource',
            targetId: res.id,
            onUnlockedDownload: () =>
              downloadTextOrHtmlFile({
                fileName: res.fileName || `${res.id}.html`,
                title: lang === 'ar' ? res.titleAr : res.titleEn,
                subtitle: labels.interactiveLabel,
                bodyText: res.contentText,
                fileDataUrl: res.fileDataUrl,
                externalUrl: res.externalUrl,
                brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
                logoDataUrl: settings.logoDataUrl,
                analyticsSection: 'grades',
                analyticsItemId: res.id,
                analyticsLang: lang,
              }),
          })
        }
      />

      {/* Vodafone Cash -> WhatsApp Payment Modal */}
      <PaymentModal
        intent={paymentIntent}
        settings={settings}
        lang={lang}
        user={user}
        onUnlockedSuccess={(nextState) => setUnlockedState(nextState)}
        onClose={() => setPaymentIntent(null)}
      />

      {/* Admin Control Panel */}
      <AdminDashboardModal
        open={adminOpen}
        initialTab={adminInitialTab}
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        settings={settings}
        resources={resources}
        packs={packs}
        packItems={packItems}
        courses={courses}
        questionBank={questionBank}
        subscriptions={adminSubscriptions}
        activationCodes={activationCodes}
        analyticsEvents={analyticsEvents}
        hasCloudPacks={cloudPacks.length > 0}
        hasCloudCourses={cloudCourses.length > 0}
        hasCloudQuestionBank={cloudQuestionBank.length > 0}
        stories={stories}
        literatureWorks={literatureWorks}
        germanBooklets={germanBooklets}
        papers={papers}
        ieltsTests={ieltsTests}
        news={news}
        orders={orders}
        onClose={() => {
          setAdminOpen(false);
          setAdminInitialTab('resources');
        }}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSwitchAccount={handleSwitchAccount}
        onSeedStarterData={handleSeedStarterData}
        onSeedMissingWorksheetsAndActivities={handleSeedMissingWorksheetsAndActivities}
        onSeedStarterPacks={handleSeedStarterPacks}
        onSeedCoursesAndBank={handleSeedCoursesAndBank}
        onSeedMissingPapers={handleSeedMissingPapers}
        onStarterItemDeleted={markStarterItemDeleted}
      />

      {/* Student Watermark Identity Prompt & Download Progress Banner */}
      <StudentWatermarkModal
        userDisplayName={user?.displayName}
        isAdmin={isAdmin}
        defaultLang={lang}
      />
    </div>
  );
}
