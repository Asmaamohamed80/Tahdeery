import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { ActivationCode, AnalyticsEvent, Lang } from '../types';

const UNLOCKED_STORAGE_KEY = 'linguacraft_unlocked_v1';
const VISIT_SESSION_KEY = 'lc_visit_logged_v1';

export interface UnlockedState {
  allPaid: boolean;
  allPaidExpiresAtMs?: number | null;
  storiesBundle?: boolean;
  storiesBundleExpiresAtMs?: number | null;
  ieltsAll?: boolean;
  ieltsAllExpiresAtMs?: number | null;
  ids: string[];
  itemExpiries?: Record<string, number>;
}

const STUDENT_WATERMARK_KEY = 'lc_student_watermark_v1';

export interface StudentIdentity {
  name: string;
  phone: string;
}

export function getSavedStudentIdentity(): StudentIdentity {
  if (typeof window === 'undefined') return { name: '', phone: '' };
  try {
    const raw = window.localStorage.getItem(STUDENT_WATERMARK_KEY);
    if (!raw) return { name: '', phone: '' };
    const parsed = JSON.parse(raw) as Partial<StudentIdentity>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name.trim().slice(0, 80) : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone.trim().slice(0, 30) : '',
    };
  } catch {
    return { name: '', phone: '' };
  }
}

export function saveStudentIdentity(name: string, phone: string): StudentIdentity {
  const clean: StudentIdentity = {
    name: name.trim().slice(0, 80),
    phone: phone.trim().slice(0, 30),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STUDENT_WATERMARK_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage error
    }
  }
  return clean;
}

export function hasCompleteStudentIdentity(identity: StudentIdentity): boolean {
  const digits = identity.phone.replace(/[^0-9+]/g, '');
  return identity.name.trim().length >= 2 && digits.length >= 8;
}

export function formatPdfWatermarkLine(
  brandName: string,
  identity?: Partial<StudentIdentity> | null
): string {
  const parts = [
    (brandName || 'LinguaCraft English Academy').trim(),
    (identity?.name || '').trim(),
    (identity?.phone || '').trim(),
  ].filter(Boolean);
  return parts.join('  •  ');
}

export function getRemainingDays(expiresAtMs?: number | null): number | null {
  if (!expiresAtMs || typeof expiresAtMs !== 'number') return null;
  const diff = expiresAtMs - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / 86400000);
}

export function getUnlockedState(): UnlockedState {
  if (typeof window === 'undefined') {
    return {
      allPaid: false,
      storiesBundle: false,
      storiesBundleExpiresAtMs: null,
      ieltsAll: false,
      ieltsAllExpiresAtMs: null,
      ids: [],
      itemExpiries: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(UNLOCKED_STORAGE_KEY);
    if (!raw) {
      return {
        allPaid: false,
        storiesBundle: false,
        storiesBundleExpiresAtMs: null,
        ieltsAll: false,
        ieltsAllExpiresAtMs: null,
        ids: [],
        itemExpiries: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<UnlockedState>;
    const now = Date.now();

    const rawAllExp = typeof parsed.allPaidExpiresAtMs === 'number' ? parsed.allPaidExpiresAtMs : null;
    const activeAllPaid = Boolean(parsed.allPaid) && (!rawAllExp || rawAllExp > now);

    const rawStoriesExp =
      typeof parsed.storiesBundleExpiresAtMs === 'number' ? parsed.storiesBundleExpiresAtMs : null;
    const activeStoriesBundle =
      Boolean(parsed.storiesBundle) && (!rawStoriesExp || rawStoriesExp > now);

    const rawIeltsExp =
      typeof parsed.ieltsAllExpiresAtMs === 'number' ? parsed.ieltsAllExpiresAtMs : null;
    const activeIeltsAll = Boolean(parsed.ieltsAll) && (!rawIeltsExp || rawIeltsExp > now);

    const rawExpiries =
      parsed.itemExpiries && typeof parsed.itemExpiries === 'object' ? parsed.itemExpiries : {};
    const cleanExpiries: Record<string, number> = {};
    const cleanIds = Array.isArray(parsed.ids)
      ? parsed.ids.filter((id): id is string => {
          if (typeof id !== 'string') return false;
          const exp = rawExpiries[id];
          if (typeof exp === 'number') {
            if (exp <= now) return false;
            cleanExpiries[id] = exp;
          }
          return true;
        })
      : [];

    return {
      allPaid: activeAllPaid,
      allPaidExpiresAtMs: activeAllPaid ? rawAllExp : null,
      storiesBundle: activeStoriesBundle,
      storiesBundleExpiresAtMs: activeStoriesBundle ? rawStoriesExp : null,
      ieltsAll: activeIeltsAll,
      ieltsAllExpiresAtMs: activeIeltsAll ? rawIeltsExp : null,
      ids: cleanIds,
      itemExpiries: cleanExpiries,
    };
  } catch {
    return {
      allPaid: false,
      storiesBundle: false,
      storiesBundleExpiresAtMs: null,
      ieltsAll: false,
      ieltsAllExpiresAtMs: null,
      ids: [],
      itemExpiries: {},
    };
  }
}

export function isStoriesBundleUnlocked(state: UnlockedState): boolean {
  const now = Date.now();
  if (state.allPaid && (!state.allPaidExpiresAtMs || state.allPaidExpiresAtMs > now)) {
    return true;
  }
  if (
    state.storiesBundle &&
    (!state.storiesBundleExpiresAtMs || state.storiesBundleExpiresAtMs > now)
  ) {
    return true;
  }
  return false;
}

export function isIeltsPassActive(state: UnlockedState): boolean {
  const now = Date.now();
  if (state.allPaid && (!state.allPaidExpiresAtMs || state.allPaidExpiresAtMs > now)) {
    return true;
  }
  if (state.ieltsAll && (!state.ieltsAllExpiresAtMs || state.ieltsAllExpiresAtMs > now)) {
    return true;
  }
  return false;
}

export function isItemUnlocked(
  state: UnlockedState,
  itemId: string,
  itemKind?:
    | 'story'
    | 'resource'
    | 'pack'
    | 'paper'
    | 'german_booklet'
    | 'literature'
    | 'ielts_test'
): boolean {
  const now = Date.now();
  if (state.allPaid && (!state.allPaidExpiresAtMs || state.allPaidExpiresAtMs > now)) {
    return true;
  }
  if (
    itemKind === 'story' &&
    state.storiesBundle &&
    (!state.storiesBundleExpiresAtMs || state.storiesBundleExpiresAtMs > now)
  ) {
    return true;
  }
  if (
    itemKind === 'ielts_test' &&
    state.ieltsAll &&
    (!state.ieltsAllExpiresAtMs || state.ieltsAllExpiresAtMs > now)
  ) {
    return true;
  }
  if (itemKind === 'literature' && state.ids.includes('all_literature')) {
    const bundleExp = state.itemExpiries?.['all_literature'];
    if (!bundleExp || bundleExp > now) return true;
  }
  if (state.ids.includes(itemId)) {
    const exp = state.itemExpiries?.[itemId];
    return !exp || exp > now;
  }
  return false;
}

export function saveUnlockedEntry(
  targetType: ActivationCode['targetType'],
  targetId: string,
  expiresAtMs?: number | null
): UnlockedState {
  const current = getUnlockedState();
  const isAll = targetType === 'all_paid' || targetId === 'all';
  const isStoriesBundle =
    !isAll && (targetType === 'stories_bundle' || targetId === 'all_stories');
  const isIeltsAll =
    !isAll && (targetType === 'ielts_all' || targetId === 'all_ielts');

  let nextAllExp = current.allPaidExpiresAtMs ?? null;
  if (isAll) {
    if (!expiresAtMs) {
      nextAllExp = null; // permanent VIP overrides timed
    } else if (!current.allPaid || (nextAllExp && expiresAtMs > nextAllExp)) {
      nextAllExp = expiresAtMs;
    }
  }

  let nextStoriesExp = current.storiesBundleExpiresAtMs ?? null;
  if (isStoriesBundle) {
    if (!expiresAtMs) {
      nextStoriesExp = null;
    } else if (!current.storiesBundle || (nextStoriesExp && expiresAtMs > nextStoriesExp)) {
      nextStoriesExp = expiresAtMs;
    }
  }

  let nextIeltsExp = current.ieltsAllExpiresAtMs ?? null;
  if (isIeltsAll) {
    if (!expiresAtMs) {
      nextIeltsExp = null;
    } else if (!current.ieltsAll || (nextIeltsExp && expiresAtMs > nextIeltsExp)) {
      nextIeltsExp = expiresAtMs;
    }
  }

  const nextExpiries: Record<string, number> = { ...(current.itemExpiries || {}) };
  if (!isAll && !isStoriesBundle && !isIeltsAll && targetId) {
    if (!expiresAtMs) {
      delete nextExpiries[targetId];
    } else {
      const prev = nextExpiries[targetId];
      if (!prev || expiresAtMs > prev) nextExpiries[targetId] = expiresAtMs;
    }
  }

  const next: UnlockedState = {
    allPaid: current.allPaid || isAll,
    allPaidExpiresAtMs: nextAllExp,
    storiesBundle: Boolean(current.storiesBundle || isStoriesBundle),
    storiesBundleExpiresAtMs: nextStoriesExp,
    ieltsAll: Boolean(current.ieltsAll || isIeltsAll),
    ieltsAllExpiresAtMs: nextIeltsExp,
    ids:
      !isAll && !isStoriesBundle && !isIeltsAll && targetId && !current.ids.includes(targetId)
        ? [...current.ids, targetId]
        : current.ids,
    itemExpiries: nextExpiries,
  };
  try {
    window.localStorage.setItem(UNLOCKED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function generateRandomActivationCode(prefix = 'LC'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${prefix}-${block(4)}-${block(4)}`;
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDeviceType(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

export async function trackAnalyticsEvent(params: {
  eventType: AnalyticsEvent['eventType'];
  section: string;
  itemTitle: string;
  itemId?: string;
  lang?: Lang;
}): Promise<void> {
  try {
    const id = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    await setDoc(doc(db, 'analytics_events', id), {
      eventType: params.eventType,
      section: params.section.slice(0, 40) || 'general',
      itemTitle: (params.itemTitle || 'Activity').slice(0, 180),
      ...(params.itemId ? { itemId: params.itemId.slice(0, 128) } : {}),
      deviceType: getDeviceType(),
      lang: params.lang === 'en' ? 'en' : 'ar',
      dayKey: getTodayKey(),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Telemetry must never interrupt user flow
  }
}

export function trackSessionVisitOnce(lang: Lang): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.sessionStorage.getItem(VISIT_SESSION_KEY)) return;
    window.sessionStorage.setItem(VISIT_SESSION_KEY, '1');
    void trackAnalyticsEvent({
      eventType: 'page_visit',
      section: 'home',
      itemTitle: window.location.search || 'Landing Page',
      lang,
    });
  } catch {
    // Ignore storage block
  }
}

export interface RedeemResult {
  ok: boolean;
  message: string;
  unlockedState?: UnlockedState;
  targetTitle?: string;
}

export async function redeemActivationCode(
  rawCode: string,
  lang: Lang
): Promise<RedeemResult> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 4) {
    return {
      ok: false,
      message:
        lang === 'ar'
          ? 'يرجى كتابة كود التفعيل بشكل صحيح.'
          : 'Please enter a valid activation code.',
    };
  }

  try {
    const ref = doc(db, 'activation_codes', cleanCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {
        ok: false,
        message:
          lang === 'ar'
            ? 'هذا الكود غير موجود — تأكدي من كتابته كما وصلك من الإدارة.'
            : 'Activation code not found. Please check spelling.',
      };
    }

    const data = snap.data() as Omit<ActivationCode, 'id'>;
    if (!data.active) {
      return {
        ok: false,
        message:
          lang === 'ar'
            ? 'تم إيقاف هذا الكود حالياً من الإدارة.'
            : 'This activation code has been deactivated.',
      };
    }

    if (data.expiresAtMs && data.expiresAtMs <= Date.now()) {
      return {
        ok: false,
        message:
          lang === 'ar'
            ? 'انتهت مدة صلاحية هذا الكود بانتهاء الترم — تواصل مع الإدارة للتجديد.'
            : 'This activation code has expired.',
      };
    }

    if (data.usedCount >= data.maxUses) {
      return {
        ok: false,
        message:
          lang === 'ar'
            ? 'تم استهلاك الحد الأقصى لاستخدامات هذا الكود.'
            : 'This activation code has reached its maximum uses.',
      };
    }

    await updateDoc(ref, { usedCount: data.usedCount + 1 });

    const effectiveExpiresAtMs =
      data.expiresAtMs && data.expiresAtMs > Date.now()
        ? data.expiresAtMs
        : data.durationDays && data.durationDays > 0
        ? Date.now() + data.durationDays * 86400000
        : null;

    const updatedUnlock = saveUnlockedEntry(data.targetType, data.targetId, effectiveExpiresAtMs);
    void trackAnalyticsEvent({
      eventType: 'code_redeem',
      section: 'activation',
      itemTitle: `${cleanCode} · ${data.targetTitle}`,
      itemId: data.targetId,
      lang,
    });

    const daysLeft = getRemainingDays(effectiveExpiresAtMs);
    const durationNoteAr = daysLeft ? ` (صالح لمدة ${daysLeft} يوم)` : '';
    const durationNoteEn = daysLeft ? ` (Valid for ${daysLeft} days)` : '';

    return {
      ok: true,
      unlockedState: updatedUnlock,
      targetTitle: data.targetTitle,
      message:
        lang === 'ar'
          ? `تم التفعيل بنجاح! مفتوح الآن: ${data.targetTitle}${durationNoteAr}`
          : `Unlocked successfully: ${data.targetTitle}${durationNoteEn}`,
    };
  } catch (err) {
    console.error('Redeem error:', err);
    return {
      ok: false,
      message:
        lang === 'ar'
          ? 'تعذر التحقق من الكود حالياً، حاولي مرة أخرى.'
          : 'Could not verify code right now. Please try again.',
    };
  }
}

const IELTS_ATTEMPTS_KEY = 'lc_ielts_attempts_v1';
const IELTS_AI_QUOTA_KEY = 'lc_ielts_ai_quota_v1';

export interface IeltsAiQuotaStatus {
  writingUsedToday: number;
  writingLimitToday: number;
  speakingUsedToday: number;
  speakingLimitToday: number;
  hasPass: boolean;
}

export function getIeltsAiQuotaStatus(state: UnlockedState): IeltsAiQuotaStatus {
  const hasPass = isIeltsPassActive(state);
  const writingLimitToday = hasPass ? 6 : 1;
  const speakingLimitToday = hasPass ? 6 : 1;
  if (typeof window === 'undefined') {
    return {
      writingUsedToday: 0,
      writingLimitToday,
      speakingUsedToday: 0,
      speakingLimitToday,
      hasPass,
    };
  }
  try {
    const raw = window.localStorage.getItem(IELTS_AI_QUOTA_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as { dayKey?: string; writing?: number; speaking?: number })
      : {};
    const today = getTodayKey();
    if (parsed.dayKey !== today) {
      return {
        writingUsedToday: 0,
        writingLimitToday,
        speakingUsedToday: 0,
        speakingLimitToday,
        hasPass,
      };
    }
    return {
      writingUsedToday: Math.max(0, Number(parsed.writing) || 0),
      writingLimitToday,
      speakingUsedToday: Math.max(0, Number(parsed.speaking) || 0),
      speakingLimitToday,
      hasPass,
    };
  } catch {
    return {
      writingUsedToday: 0,
      writingLimitToday,
      speakingUsedToday: 0,
      speakingLimitToday,
      hasPass,
    };
  }
}

export function consumeIeltsAiQuota(kind: 'writing' | 'speaking'): void {
  if (typeof window === 'undefined') return;
  try {
    const today = getTodayKey();
    const raw = window.localStorage.getItem(IELTS_AI_QUOTA_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as { dayKey?: string; writing?: number; speaking?: number })
      : {};
    const baseWriting = parsed.dayKey === today ? Math.max(0, Number(parsed.writing) || 0) : 0;
    const baseSpeaking = parsed.dayKey === today ? Math.max(0, Number(parsed.speaking) || 0) : 0;
    window.localStorage.setItem(
      IELTS_AI_QUOTA_KEY,
      JSON.stringify({
        dayKey: today,
        writing: kind === 'writing' ? baseWriting + 1 : baseWriting,
        speaking: kind === 'speaking' ? baseSpeaking + 1 : baseSpeaking,
      })
    );
  } catch {
    // Ignore storage error
  }
}

export function loadIeltsAttemptHistory<T>(): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(IELTS_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveIeltsAttemptToHistory<T extends { id: string }>(report: T): T[] {
  const prev = loadIeltsAttemptHistory<T>().filter((item) => item.id !== report.id);
  const next = [report, ...prev].slice(0, 20);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(IELTS_ATTEMPTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }
  return next;
}
