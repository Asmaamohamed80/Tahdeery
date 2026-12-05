import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  Headphones,
  HelpCircle,
  Languages,
  Lock,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AcademySettings,
  GermanConversationBooklet,
  Lang,
  LanguageTrack,
  PaymentIntent,
} from '../types';
import { t } from '../i18n';
import { downloadTextOrHtmlFile } from '../utils/download';
import { isItemUnlocked, type UnlockedState } from '../utils/analyticsAndUnlock';
import {
  getSpeechLangTag,
  parseSimpleQuizJson,
  resolveBookletAudioSource,
  triggerAudioFileDownload,
} from '../utils/audioAndQuizHelper';
import { SimpleInteractiveQuizModal } from './SimpleInteractiveQuizModal';

interface GermanConversationsSectionProps {
  lang: Lang;
  booklets: GermanConversationBooklet[];
  settings: AcademySettings;
  unlockedState: UnlockedState;
  isAdmin: boolean;
  onRequestPurchase: (intent: PaymentIntent) => void;
  onOpenAdminGerman: () => void;
}

interface ParsedDialogueLine {
  de: string;
  pronunciation: string;
  ar: string;
}

function parseDialogueLines(raw: string): ParsedDialogueLine[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length >= 3) {
        return { de: parts[0], pronunciation: parts[1], ar: parts.slice(2).join(' · ') };
      }
      if (parts.length === 2) {
        return { de: parts[0], pronunciation: '', ar: parts[1] };
      }
      return { de: parts[0], pronunciation: '', ar: '' };
    });
}

function getLangMeta(track?: LanguageTrack) {
  if (track === 'it') {
    return { code: 'IT ↔ AR', ar: 'الإيطالية', en: 'Italian', badgeCls: 'bg-emerald-500 text-slate-950' };
  }
  if (track === 'tr') {
    return { code: 'TR ↔ AR', ar: 'التركية', en: 'Turkish', badgeCls: 'bg-rose-500 text-white' };
  }
  return { code: 'DE ↔ AR', ar: 'الألمانية', en: 'German', badgeCls: 'bg-amber-400 text-slate-950' };
}

export function GermanConversationsSection({
  lang,
  booklets,
  settings,
  unlockedState,
  isAdmin,
  onRequestPurchase,
  onOpenAdminGerman,
}: GermanConversationsSectionProps) {
  const labels = t(lang);
  const [langFilter, setLangFilter] = useState<'all' | LanguageTrack>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [previewBooklet, setPreviewBooklet] = useState<GermanConversationBooklet | null>(null);
  const [quizBooklet, setQuizBooklet] = useState<GermanConversationBooklet | null>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);

  const langScopedBooklets = useMemo(() => {
    if (langFilter === 'all') return booklets;
    return booklets.filter((b) => (b.language || 'de') === langFilter);
  }, [booklets, langFilter]);

  const uniqueTopics = useMemo(() => {
    const seen = new Map<string, { ar: string; en: string }>();
    langScopedBooklets.forEach((b) => {
      const key = b.topicAr || b.topicEn;
      if (key && !seen.has(key)) {
        seen.set(key, { ar: b.topicAr, en: b.topicEn });
      }
    });
    return Array.from(seen.entries());
  }, [langScopedBooklets]);

  const filteredBooklets = useMemo(() => {
    if (topicFilter === 'all') return langScopedBooklets;
    return langScopedBooklets.filter((b) => (b.topicAr || b.topicEn) === topicFilter);
  }, [langScopedBooklets, topicFilter]);

  const speakLine = (text: string, idx: number, track?: LanguageTrack) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = getSpeechLangTag(track);
      utterance.rate = 0.92;
      utterance.onend = () => setSpeakingIndex(null);
      utterance.onerror = () => setSpeakingIndex(null);
      setSpeakingIndex(idx);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingIndex(null);
    }
  };

  const handleDownloadBooklet = (booklet: GermanConversationBooklet) => {
    downloadTextOrHtmlFile({
      fileName: booklet.fileName || `${booklet.id}.html`,
      title: lang === 'ar' ? booklet.titleAr : booklet.titleEn,
      subtitle: `${booklet.levelLabel} · ${lang === 'ar' ? booklet.topicAr : booklet.topicEn}`,
      bodyText: booklet.contentText,
      fileDataUrl: booklet.fileDataUrl,
      externalUrl: booklet.externalUrl,
      brandHeader: lang === 'ar' ? settings.academyNameAr : settings.academyNameEn,
      logoDataUrl: settings.logoDataUrl,
      analyticsSection: 'german_booklets',
      analyticsItemId: booklet.id,
      analyticsLang: lang,
    });
  };

  const handleDownloadMp3 = (booklet: GermanConversationBooklet) => {
    const audio = resolveBookletAudioSource({
      audioDataUrl: booklet.audioDataUrl,
      audioExternalUrl: booklet.audioExternalUrl,
      audioFileName: booklet.audioFileName,
      fallbackTitle: booklet.id,
    });
    triggerAudioFileDownload(audio);
  };

  const countByLang = useMemo(() => {
    let it = 0;
    let de = 0;
    let tr = 0;
    booklets.forEach((b) => {
      const l = b.language || 'de';
      if (l === 'it') it += 1;
      else if (l === 'tr') tr += 1;
      else de += 1;
    });
    return { it, de, tr, all: booklets.length };
  }, [booklets]);

  const previewAudio = previewBooklet
    ? resolveBookletAudioSource({
        audioDataUrl: previewBooklet.audioDataUrl,
        audioExternalUrl: previewBooklet.audioExternalUrl,
        audioFileName: previewBooklet.audioFileName,
        fallbackTitle: previewBooklet.id,
      })
    : { kind: 'none' as const, streamUrl: '', downloadUrl: '', fileName: '' };

  return (
    <section id="german-booklets" className="py-16 sm:py-20 bg-white border-t border-slate-200">
      <div id="languages-hub" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
              <Languages className="w-4 h-4" />
              <span>
                {lang === 'ar'
                  ? 'أكاديمية اللغات الثانية · إيطالي · ألماني · تركي (+ صوت MP3 وكويزات)'
                  : 'Second Languages Academy · Italian · German · Turkish (+ MP3 & Quizzes)'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {lang === 'ar'
                ? 'مكتبة محادثات الإيطالي والألماني والتركي + ملفات MP3 وكويزات تفاعلية'
                : 'Italian, German & Turkish Conversation Booklets + MP3 Audio & Quizzes'}
            </h2>
            <p className="text-slate-600 text-base leading-relaxed">
              {lang === 'ar'
                ? 'محادثات عملية مرتبة بالمستوى (المستوى الأول والمتقدم) مترجمة بالعربي مع النطق الصوتي، ملفات استماع MP3 لكل مستوى، واختبارات تفاعلية فورية على المحادثات.'
                : 'Level-by-level practical dialogues (Level 1 & Advanced) with Arabic translation, full-level MP3 audio tracks, and interactive conversation quizzes.'}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminGerman}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{lang === 'ar' ? 'رفع محادثات و MP3 من الأدمن' : 'Manage Languages & MP3'}</span>
            </button>
          )}
        </div>

        {/* Language Selector Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', ar: `كل اللغات (${countByLang.all})`, en: `All Languages (${countByLang.all})` },
              { id: 'it', ar: `الإيطالية (${countByLang.it})`, en: `Italian (${countByLang.it})` },
              { id: 'de', ar: `الألمانية (${countByLang.de})`, en: `German (${countByLang.de})` },
              { id: 'tr', ar: `التركية (${countByLang.tr})`, en: `Turkish (${countByLang.tr})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setLangFilter(item.id);
                setTopicFilter('all');
              }}
              className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl border transition-colors ${
                langFilter === item.id
                  ? 'bg-sky-900 text-white border-sky-900'
                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {lang === 'ar' ? item.ar : item.en}
            </button>
          ))}
        </div>

        {/* Topic Filter Strip */}
        {uniqueTopics.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit max-w-full">
            <button
              type="button"
              onClick={() => setTopicFilter('all')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                topicFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'ar' ? 'كل الموضوعات' : 'All Topics'}
            </button>
            {uniqueTopics.map(([key, topic]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTopicFilter(key)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  topicFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'ar' ? topic.ar : topic.en}
              </button>
            ))}
          </div>
        )}

        {filteredBooklets.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            {labels.emptyItems}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBooklets.map((booklet) => {
              const unlocked = isItemUnlocked(unlockedState, booklet.id);
              const isFree = !booklet.isPaid || booklet.priceEgp <= 0;
              const canDownload = isFree || unlocked;
              const sampleLines = parseDialogueLines(booklet.sampleDialogue);
              const langMeta = getLangMeta(booklet.language);
              const hasMp3 = Boolean(booklet.audioDataUrl || booklet.audioExternalUrl);
              const quizQuestions = parseSimpleQuizJson(booklet.quizJson);

              return (
                <article
                  key={booklet.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {booklet.coverUrl ? (
                      <div className="aspect-[16/9] bg-slate-100 border-b border-slate-200 overflow-hidden relative">
                        <img
                          src={booklet.coverUrl}
                          alt={lang === 'ar' ? booklet.titleAr : booklet.titleEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-3 start-3 px-2 py-0.5 text-[11px] font-bold rounded ${langMeta.badgeCls}`}
                        >
                          {langMeta.code}
                        </span>
                      </div>
                    ) : (
                      <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded shrink-0 ${langMeta.badgeCls}`}
                          >
                            {langMeta.code}
                          </span>
                          <span className="text-xs font-semibold text-slate-200 truncate">
                            {booklet.levelLabel}
                          </span>
                        </div>
                        <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                      </div>
                    )}

                    <div className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-sky-900">
                          {lang === 'ar' ? langMeta.ar : langMeta.en} ·{' '}
                          {lang === 'ar' ? booklet.topicAr : booklet.topicEn}
                        </span>
                        {isFree ? (
                          <span className="font-bold text-emerald-700">{labels.freeLabel}</span>
                        ) : unlocked ? (
                          <span className="font-bold text-emerald-700">
                            {lang === 'ar' ? 'مفعّلة' : 'Unlocked'}
                          </span>
                        ) : (
                          <span className="font-bold text-amber-800 font-mono-num">
                            {booklet.priceEgp} {labels.egp}
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {lang === 'ar' ? booklet.titleAr : booklet.titleEn}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed">
                        {lang === 'ar' ? booklet.descriptionAr : booklet.descriptionEn}
                      </p>

                      {(hasMp3 || quizQuestions.length > 0) && (
                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                          {hasMp3 && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900">
                              <Headphones className="w-3.5 h-3.5" />
                              <span>{lang === 'ar' ? 'ملف صوتي MP3 مرفق' : 'Full MP3 Audio'}</span>
                            </span>
                          )}
                          {quizQuestions.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-mono-num">
                              <HelpCircle className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'ar'
                                  ? `كويز المحادثات (${quizQuestions.length})`
                                  : `Dialogue Quiz (${quizQuestions.length})`}
                              </span>
                            </span>
                          )}
                        </div>
                      )}

                      {sampleLines.length > 0 && (
                        <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-400">
                            {lang === 'ar' ? 'نموذج من المذكرة:' : 'Sample Phrase:'}
                          </p>
                          <p dir="ltr" className="text-xs font-semibold text-slate-900">
                            “{sampleLines[0].de}”
                          </p>
                          {sampleLines[0].ar && (
                            <p className="text-xs text-sky-900 font-medium">{sampleLines[0].ar}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewBooklet(booklet)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors text-center"
                      >
                        <Eye className="w-4 h-4 text-sky-900 shrink-0" />
                        <span>
                          {lang === 'ar'
                            ? hasMp3
                              ? 'معاينة + مشغّل MP3'
                              : 'معاينة وسماع النطق'
                            : hasMp3
                            ? 'Preview + MP3 Player'
                            : 'Free Preview & Audio'}
                        </span>
                      </button>

                      {quizQuestions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setQuizBooklet(booklet)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300 rounded-xl hover:bg-amber-200 shrink-0"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'كويز' : 'Quiz'}</span>
                        </button>
                      )}
                    </div>

                    {canDownload ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadBooklet(booklet)}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 transition-colors text-center"
                        >
                          {isFree ? (
                            <Download className="w-4 h-4 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {isFree
                              ? labels.downloadBtn
                              : lang === 'ar'
                              ? 'تحميل المحادثات'
                              : 'Download Booklet'}
                          </span>
                        </button>

                        {hasMp3 && (
                          <button
                            type="button"
                            onClick={() => handleDownloadMp3(booklet)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors shrink-0"
                          >
                            <Headphones className="w-4 h-4 text-amber-300 shrink-0" />
                            <span>{lang === 'ar' ? 'تحميل MP3' : 'MP3'}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestPurchase({
                            itemType: 'german_booklet',
                            itemTitle: lang === 'ar' ? booklet.titleAr : booklet.titleEn,
                            amountEgp: booklet.priceEgp,
                            targetType: 'german_booklet',
                            targetId: booklet.id,
                            onUnlockedDownload: () => handleDownloadBooklet(booklet),
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors text-center"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {hasMp3
                            ? lang === 'ar'
                              ? `ادفع وحمّل المحادثات + MP3 · ${booklet.priceEgp} ${labels.egp}`
                              : `Unlock Booklet + MP3 · ${booklet.priceEgp} ${labels.egp}`
                            : `${labels.buyInstapayBtn} · ${booklet.priceEgp} ${labels.egp}`}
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

      {/* Interactive Multilingual Dialogue + MP3 Player Modal */}
      {previewBooklet && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full p-5 sm:p-7 space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto overscroll-contain">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-800">
                  {getLangMeta(previewBooklet.language).code} · {previewBooklet.levelLabel} ·{' '}
                  {lang === 'ar' ? previewBooklet.topicAr : previewBooklet.topicEn}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  {lang === 'ar' ? previewBooklet.titleAr : previewBooklet.titleEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setSpeakingIndex(null);
                  setPreviewBooklet(null);
                }}
                aria-label={labels.closeBtn}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* MP3 Audio Box */}
            {previewAudio.kind !== 'none' && (
              <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Headphones className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? 'التسجيل الصوتي الكامل للمستوى (MP3)'
                        : 'Complete Level MP3 Audio Track'}
                    </span>
                  </div>

                  {(!previewBooklet.isPaid ||
                    previewBooklet.priceEgp <= 0 ||
                    isItemUnlocked(unlockedState, previewBooklet.id)) && (
                    <button
                      type="button"
                      onClick={() => handleDownloadMp3(previewBooklet)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'تحميل ملف الـ MP3' : 'Download MP3'}</span>
                    </button>
                  )}
                </div>

                {!previewBooklet.isPaid ||
                previewBooklet.priceEgp <= 0 ||
                isItemUnlocked(unlockedState, previewBooklet.id) ? (
                  previewAudio.kind === 'gdrive_embed' ? (
                    <iframe
                      title={previewBooklet.titleEn}
                      src={previewAudio.streamUrl}
                      allow="autoplay"
                      className="w-full h-24 rounded-xl border border-slate-700 bg-slate-800"
                    />
                  ) : (
                    <audio controls src={previewAudio.streamUrl} className="w-full" />
                  )
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {lang === 'ar'
                      ? 'ملف الـ MP3 الكامل الخاص بجميع المحادثات يفتح لكِ للاستماع والتحميل المباشر فور إتمام الدفع أو إدخال كود التفعيل. يمكنك سماع العينة المجانية بالأسفل.'
                      : 'Full-level MP3 audio streaming and download unlock immediately after purchase or code activation. Listen to free sample sentences below.'}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-500">
                {lang === 'ar'
                  ? `عينة مجانية من المحادثات (اضغطي على السماعة لسماع النطق بلهجة ${getLangMeta(previewBooklet.language).ar}):`
                  : `Free dialogue preview (tap speaker for ${getLangMeta(previewBooklet.language).en} audio):`}
              </p>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50 overflow-hidden">
                {parseDialogueLines(previewBooklet.sampleDialogue).map((line, idx) => (
                  <div
                    key={`${previewBooklet.id}_line_${idx}`}
                    className="p-4 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <p dir="ltr" className="text-sm font-bold text-slate-900">
                        {line.de}
                      </p>
                      {line.pronunciation && (
                        <p className="text-xs font-medium text-amber-800">
                          {lang === 'ar' ? 'النطق: ' : 'Pronunciation: '}
                          {line.pronunciation}
                        </p>
                      )}
                      {line.ar && (
                        <p className="text-sm text-sky-900 font-semibold">{line.ar}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => speakLine(line.de, idx, previewBooklet.language)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors shrink-0 ${
                        speakingIndex === idx
                          ? 'bg-sky-900 text-white border-sky-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{lang === 'ar' ? 'اسمع' : 'Listen'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                {parseSimpleQuizJson(previewBooklet.quizJson).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewBooklet;
                      setPreviewBooklet(null);
                      setQuizBooklet(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-amber-950 bg-amber-200 rounded-xl hover:bg-amber-300"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'ابدأ كويز المحادثات' : 'Take Dialogue Quiz'}</span>
                  </button>
                )}

                {!previewBooklet.isPaid ||
                previewBooklet.priceEgp <= 0 ||
                isItemUnlocked(unlockedState, previewBooklet.id) ? (
                  <button
                    type="button"
                    onClick={() => handleDownloadBooklet(previewBooklet)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {lang === 'ar' ? 'تحميل المحادثات كاملة الآن' : 'Download Complete Booklet'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewBooklet;
                      setPreviewBooklet(null);
                      onRequestPurchase({
                        itemType: 'german_booklet',
                        itemTitle: lang === 'ar' ? target.titleAr : target.titleEn,
                        amountEgp: target.priceEgp,
                        targetType: 'german_booklet',
                        targetId: target.id,
                        onUnlockedDownload: () => handleDownloadBooklet(target),
                      });
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {lang === 'ar'
                        ? `ادفع وافتح المحادثات والـ MP3 · ${previewBooklet.priceEgp} ${labels.egp}`
                        : `Unlock Conversations & MP3 · ${previewBooklet.priceEgp} ${labels.egp}`}
                    </span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setSpeakingIndex(null);
                  setPreviewBooklet(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200"
              >
                {labels.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Conversation Quiz Modal */}
      {quizBooklet && (
        <SimpleInteractiveQuizModal
          key={quizBooklet.id}
          open={Boolean(quizBooklet)}
          lang={lang}
          title={lang === 'ar' ? quizBooklet.titleAr : quizBooklet.titleEn}
          subtitle={
            lang === 'ar'
              ? `اختبار محادثات ${getLangMeta(quizBooklet.language).ar} · بالنتيجة النهائية وحل الأخطاء والنطق الصوتي`
              : `${getLangMeta(quizBooklet.language).en} Conversation Exam · Final Score & Mistake Review`
          }
          questions={parseSimpleQuizJson(quizBooklet.quizJson)}
          speechLang={getSpeechLangTag(quizBooklet.language)}
          defaultExamMode={true}
          onClose={() => setQuizBooklet(null)}
        />
      )}
    </section>
  );
}
