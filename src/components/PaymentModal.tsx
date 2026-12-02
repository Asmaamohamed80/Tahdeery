import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  KeyRound,
  MessageCircle,
  X,
} from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AcademySettings, Lang, PaymentIntent } from '../types';
import { redeemActivationCode, type UnlockedState } from '../utils/analyticsAndUnlock';
import { t } from '../i18n';

interface PaymentModalProps {
  intent: PaymentIntent | null;
  settings: AcademySettings;
  lang: Lang;
  user: User | null;
  onUnlockedSuccess?: (nextState: UnlockedState) => void;
  onClose: () => void;
}

export function PaymentModal({
  intent,
  settings,
  lang,
  user,
  onUnlockedSuccess,
  onClose,
}: PaymentModalProps) {
  const labels = t(lang);
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customBrandingName, setCustomBrandingName] = useState(intent?.defaultBrandingName || '');
  const [instapayRef, setInstapayRef] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [waTriggered, setWaTriggered] = useState(false);

  const [codeExpanded, setCodeExpanded] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!intent) return null;

  const cleanPhone = (settings.whatsappNumber || '').replace(/[^0-9]/g, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(settings.instapayHandle);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setRedeeming(true);
    setRedeemFeedback(null);
    const res = await redeemActivationCode(codeInput, lang);
    setRedeeming(false);
    setRedeemFeedback({ ok: res.ok, text: res.message });
    if (res.ok && res.unlockedState) {
      onUnlockedSuccess?.(res.unlockedState);
      setCodeInput('');
    }
  };

  const buildWhatsappUrl = () => {
    const lines = [
      lang === 'ar'
        ? 'مرحباً، أرغب في طلب وتأكيد الدفع عبر إنستاباي:'
        : 'Hello, I would like to order and confirm an InstaPay payment:',
      `• ${lang === 'ar' ? 'العنصر' : 'Item'}: ${intent.itemTitle}`,
      `• ${lang === 'ar' ? 'المبلغ' : 'Amount'}: ${intent.amountEgp} EGP`,
      customerName ? `• ${lang === 'ar' ? 'الاسم' : 'Name'}: ${customerName}` : '',
      intent.allowCustomBranding && customBrandingName
        ? `• ${lang === 'ar' ? 'الاسم/السنتر المطلوب بدلاً من اللوجو' : 'Custom Branding Name'}: ${customBrandingName}`
        : '',
      instapayRef ? `• ${lang === 'ar' ? 'مرجع إنستاباي' : 'InstaPay Ref'}: ${instapayRef}` : '',
      intent.extraNote ? `• ${intent.extraNote}` : '',
    ].filter(Boolean);

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const waUrl = buildWhatsappUrl();

  const handleProceedWhatsapp = async () => {
    setSubmitting(true);
    setWaTriggered(true);
    try {
      if (user && user.emailVerified) {
        try {
          await addDoc(collection(db, 'orders'), {
            itemType: intent.itemType,
            itemTitle: intent.itemTitle.slice(0, 180),
            amountEgp: Number(intent.amountEgp) || 0,
            customerName: (customerName || user.displayName || 'Customer').slice(0, 100),
            ...(customBrandingName ? { customBrandingName: customBrandingName.slice(0, 120) } : {}),
            ...(instapayRef ? { instapayRef: instapayRef.slice(0, 120) } : {}),
            status: 'pending_whatsapp',
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'orders');
        }
      }
      window.location.assign(waUrl);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-full sm:max-w-lg max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Sticky Top Header (Always Visible Close & Title) */}
        <div className="shrink-0 px-4 sm:px-6 pt-4 pb-3.5 border-b border-slate-200 bg-white flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <h3
              id="payment-modal-title"
              className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
            >
              {labels.paymentModalTitle}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 break-words leading-snug">
              {intent.itemTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.closeBtn}
            className="min-w-[44px] min-h-[44px] -mt-1 -me-1 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Smooth Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4">
          {/* Amount Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold text-slate-700">
              {lang === 'ar' ? 'الإجمالي المطلوب' : 'Total Amount'}
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-sky-900 font-mono-num shrink-0">
              {intent.amountEgp} {labels.egp}
            </span>
          </div>

          {/* Step 1: InstaPay Transfer */}
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-bold text-slate-900">
              {labels.paymentStep1}
            </p>
            <div className="bg-sky-50/80 border border-sky-200 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2 bg-white border border-sky-200 rounded-lg px-3 py-2">
                <span
                  dir="ltr"
                  className="font-mono text-xs sm:text-sm font-bold text-sky-950 break-all min-w-0"
                >
                  {settings.instapayHandle}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-sky-50 border border-sky-200 text-sky-900 rounded-lg hover:bg-sky-100 transition-colors shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? labels.copied : labels.copyInstapay}</span>
                </button>
              </div>

              {settings.instapayUrl && (
                <a
                  href={settings.instapayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold bg-sky-900 text-white rounded-xl hover:bg-sky-800 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>{labels.openInstapayLink}</span>
                </a>
              )}
            </div>
          </div>

          {/* Step 2: Customer Details */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {labels.customerNameField}
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب اسمك (مثال: أ. ليلى / ولي أمر)' : 'e.g. Ms. Laila Farag'}
                className="w-full min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
              />
            </div>

            {intent.allowCustomBranding && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {labels.customBrandField}
                </label>
                <input
                  type="text"
                  value={customBrandingName}
                  onChange={(e) => setCustomBrandingName(e.target.value)}
                  placeholder={lang === 'ar' ? 'اسم المعلم أو السنتر' : 'Teacher or Center Name'}
                  className="w-full min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {labels.instapayRefField}
              </label>
              <input
                type="text"
                value={instapayRef}
                onChange={(e) => setInstapayRef(e.target.value)}
                placeholder={lang === 'ar' ? 'اختياري: رقم العملية أو اسم المحوّل' : 'Optional: IPA / Reference #'}
                className="w-full min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
              />
            </div>
          </div>

          {/* Collapsible Instant Activation Code Option (Keeps Order Screen Clean on Phones) */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setCodeExpanded((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-emerald-950 hover:bg-emerald-100/50 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <KeyRound className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="truncate">
                  {lang === 'ar'
                    ? 'معك كود تفعيل جاهز؟ اضغط هنا لفتحه فوراً'
                    : 'Already have an activation code? Tap to unlock'}
                </span>
              </span>
              {codeExpanded ? (
                <ChevronUp className="w-4 h-4 text-emerald-800 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-emerald-800 shrink-0" />
              )}
            </button>

            {codeExpanded && (
              <form onSubmit={handleRedeemCode} className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-emerald-200/70">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="LC-XXXX-XXXX"
                    className="w-full sm:flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                  <button
                    type="submit"
                    disabled={redeeming || !codeInput.trim()}
                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 rounded-lg hover:bg-emerald-600 disabled:opacity-60 shrink-0"
                  >
                    {redeeming
                      ? lang === 'ar'
                        ? 'جاري التحقق...'
                        : 'Checking...'
                      : lang === 'ar'
                      ? 'تفعيل الكود'
                      : 'Unlock Now'}
                  </button>
                </div>

                {redeemFeedback && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 text-xs font-medium px-3 py-2 rounded-lg ${
                      redeemFeedback.ok
                        ? 'bg-white text-emerald-900 border border-emerald-300'
                        : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      {redeemFeedback.ok && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      <span>{redeemFeedback.text}</span>
                    </span>
                    {redeemFeedback.ok && (
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-2.5 py-1 text-[11px] font-bold bg-emerald-700 text-white rounded hover:bg-emerald-600 shrink-0"
                      >
                        {lang === 'ar' ? 'ابدأ التحميل' : 'Go Download'}
                      </button>
                    )}
                  </div>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Sticky Always-Visible Bottom WhatsApp Order Button */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 sm:px-6 py-3.5 space-y-2">
          <p className="text-[11px] sm:text-xs text-slate-600 leading-snug">
            {labels.paymentStep2}
          </p>

          <button
            type="button"
            disabled={submitting}
            onClick={handleProceedWhatsapp}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold text-white bg-emerald-700 rounded-2xl shadow-[0_3px_0_0_#065f46] hover:bg-emerald-600 active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60"
          >
            <MessageCircle className="w-5 h-5 shrink-0" />
            <span>{labels.confirmWhatsappBtn}</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {waTriggered
                ? lang === 'ar'
                  ? 'إذا لم يفتح واتساب تلقائياً، افتحه مباشرة:'
                  : 'If WhatsApp did not open automatically:'
                : lang === 'ar'
                ? 'أو راسلنا مباشرة على واتساب:'
                : 'Or open WhatsApp directly:'}
            </span>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="font-mono font-bold text-emerald-800 hover:underline underline-offset-2"
            >
              +{cleanPhone || '201000000000'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
