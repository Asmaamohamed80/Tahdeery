import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  Languages,
  Lock,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type { AcademySettings, GermanConversationBooklet, Lang, PaymentIntent } from '../types';
import { t } from '../i18n';
import { downloadTextOrHtmlFile } from '../utils/download';
import { isItemUnlocked, type UnlockedState } from '../utils/analyticsAndUnlock';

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
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [previewBooklet, setPreviewBooklet] = useState<GermanConversationBooklet | null>(null);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);

  const uniqueTopics = useMemo(() => {
    const seen = new Map<string, { ar: string; en: string }>();
    booklets.forEach((b) => {
      const key = b.topicAr || b.topicEn;
      if (key && !seen.has(key)) {
        seen.set(key, { ar: b.topicAr, en: b.topicEn });
      }
    });
    return Array.from(seen.entries());
  }, [booklets]);

  const filteredBooklets = useMemo(() => {
    if (topicFilter === 'all') return booklets;
    return booklets.filter((b) => (b.topicAr || b.topicEn) === topicFilter);
  }, [booklets, topicFilter]);

  const speakGerman = (text: string, idx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'de-DE';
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

  return (
    <section id="german-booklets" className="py-16 sm:py-20 bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
              <Languages className="w-4 h-4" />
              <span>
                {lang === 'ar'
                  ? 'قسم اللغة الألمانية · محادثات مترجمة بالعربي مع النطق الصوتي'
                  : 'German Conversation Series · Arabic Translations & Audio Preview'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
              {lang === 'ar'
                ? 'مذكرات المحادثات الألمانية المترجمة بالعربي'
                : 'German-to-Arabic Conversation Booklets'}
            </h2>
            <p className="text-slate-600 text-base leading-relaxed">
              {lang === 'ar'
                ? 'مذكرات عملية مرتبة حسب المواقف والمستويات (A1 – B1) جاهزة للطباعة والمذاكرة، تضم الحوار بالألمانية والنطق التقريبي والترجمة العربية. جرب سماع العينة مجاناً وافتح المذكرة كاملة عبر فودافون كاش والواتساب.'
                : 'Structured German dialogue booklets (A1–B1) with Arabic translation and phonetic pronunciation guides. Listen to free dialogue previews and unlock the complete printable edition via Vodafone Cash & WhatsApp.'}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminGerman}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-sky-900 rounded-xl hover:bg-sky-800 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إدارة مذكرات الألماني' : 'Manage German Booklets'}</span>
            </button>
          )}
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

              return (
                <article
                  key={booklet.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {booklet.coverUrl ? (
                      <div className="aspect-[16/9] bg-slate-100 border-b border-slate-200 overflow-hidden">
                        <img
                          src={booklet.coverUrl}
                          alt={lang === 'ar' ? booklet.titleAr : booklet.titleEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold bg-amber-400 text-slate-950 rounded shrink-0">
                            DE ↔ AR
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
                    <button
                      type="button"
                      onClick={() => setPreviewBooklet(booklet)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors text-center"
                    >
                      <Eye className="w-4 h-4 text-sky-900 shrink-0" />
                      <span>
                        {lang === 'ar'
                          ? 'معاينة المحادثات وسماع النطق مجاناً'
                          : 'Free Preview & German Audio'}
                      </span>
                    </button>

                    {canDownload ? (
                      <button
                        type="button"
                        onClick={() => handleDownloadBooklet(booklet)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 transition-colors text-center"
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
                            ? 'مفعّلة — تحميل المذكرة كاملة'
                            : 'Unlocked — Download Full Booklet'}
                        </span>
                      </button>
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
                          {labels.buyInstapayBtn} · {booklet.priceEgp} {labels.egp}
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

      {/* Interactive German ↔ Arabic Dialogue Preview Modal */}
      {previewBooklet && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-2xl w-full p-5 sm:p-7 space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto overscroll-contain">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-800">
                  {previewBooklet.levelLabel} ·{' '}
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

            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-500">
                {lang === 'ar'
                  ? 'عينة مجانية من المحادثات داخل المذكرة (اضغطي على السماعة لسماع النطق الألماني):'
                  : 'Free dialogue preview from inside this booklet (tap speaker for German audio):'}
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
                      onClick={() => speakGerman(line.de, idx)}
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
                    {lang === 'ar' ? 'تحميل المذكرة كاملة الآن' : 'Download Complete Booklet'}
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
                      ? `ادفع وحمّل المذكرة · ${previewBooklet.priceEgp} ${labels.egp}`
                      : `Pay & Download Booklet · ${previewBooklet.priceEgp} ${labels.egp}`}
                  </span>
                </button>
              )}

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
    </section>
  );
}
