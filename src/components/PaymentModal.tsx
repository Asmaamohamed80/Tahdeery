import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ImagePlus,
  KeyRound,
  Loader2,
  MessageCircle,
  Phone,
  Smartphone,
  X,
} from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AcademySettings, Lang, OrderRecord, PaymentIntent } from '../types';
import {
  getSavedStudentIdentity,
  redeemActivationCode,
  saveStudentIdentity,
  saveUnlockedEntry,
  type UnlockedState,
} from '../utils/analyticsAndUnlock';
import { t } from '../i18n';

interface PaymentModalProps {
  intent: PaymentIntent | null;
  settings: AcademySettings;
  lang: Lang;
  user: User | null;
  onUnlockedSuccess?: (nextState: UnlockedState) => void;
  onClose: () => void;
}

function getItemHeadline(itemType: OrderRecord['itemType'], lang: Lang): string {
  switch (itemType) {
    case 'story':
      return lang === 'ar' ? 'شراء وتحميل القصة كاملة' : 'Unlock & Download Story';
    case 'story_bundle':
      return lang === 'ar' ? 'شراء باقة كل القصص معاً' : 'Unlock All Stories Bundle';
    case 'worksheet_pack':
      return lang === 'ar' ? 'شراء وفتح حزمة أوراق العمل' : 'Unlock Worksheet Pack';
    case 'whitelabel':
      return lang === 'ar' ? 'طلب وتحميل نسخة باسمك بدون لوجو' : 'Custom Branded Edition';
    case 'german_booklet':
      return lang === 'ar'
        ? 'شراء وتحميل محادثات اللغات وملف الـ MP3'
        : 'Unlock Language Conversations & MP3';
    case 'literature':
      return lang === 'ar'
        ? 'شراء وتحميل عمل أدبي مبسّط PDF'
        : 'Unlock Simplified Literature PDF';
    case 'certificate':
      return lang === 'ar' ? 'تحميل الشهادة النهائية بدون علامة مائية' : 'Download HD Certificate';
    case 'quiz_term':
      return lang === 'ar' ? 'تفعيل اشتراك كويزات المعلم للترم' : 'Activate Teacher Quiz Term Pass';
    case 'ielts':
      return lang === 'ar' ? 'فتح وتفعيل اختبارات IELTS' : 'Unlock IELTS Mock Tests & Pass';
    case 'paper':
      return lang === 'ar' ? 'شراء وتحميل الكتاب / الورقة' : 'Unlock Book / Paper';
    default:
      return lang === 'ar' ? 'شراء وتحميل الملف' : 'Unlock & Download File';
  }
}

async function compressReceiptImage(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file'));
    image.src = dataUrl;
  });

  const maxSide = 1280;
  const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
    return {
      base64: match?.[2] || '',
      mimeType: match?.[1] || 'image/jpeg',
      previewUrl: dataUrl,
    };
  }
  ctx.drawImage(img, 0, 0, width, height);
  const compressed = canvas.toDataURL('image/jpeg', 0.84);
  const parts = compressed.match(/^data:(.*?);base64,(.*)$/);
  return {
    base64: parts?.[2] || '',
    mimeType: 'image/jpeg',
    previewUrl: compressed,
  };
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
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const savedIdentity = getSavedStudentIdentity();
  const [customerName, setCustomerName] = useState(savedIdentity.name || user?.displayName || '');
  const [studentPhone, setStudentPhone] = useState(savedIdentity.phone || '');
  const [customerMessage, setCustomerMessage] = useState('');
  const [customBrandingName, setCustomBrandingName] = useState('');
  const [senderWallet, setSenderWallet] = useState('');
  const [copied, setCopied] = useState(false);

  // Instant receipt verification state
  const [receiptPreview, setReceiptPreview] = useState('');
  const [verifyingReceipt, setVerifyingReceipt] = useState(false);
  const [receiptVerified, setReceiptVerified] = useState(false);
  const [receiptFeedback, setReceiptFeedback] = useState('');
  const [receiptError, setReceiptError] = useState('');

  // Optional WhatsApp & Activation code accordions
  const [whatsappExpanded, setWhatsappExpanded] = useState(false);
  const [submittingWa, setSubmittingWa] = useState(false);
  const [waTriggered, setWaTriggered] = useState(false);

  const [codeExpanded, setCodeExpanded] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!intent) return;
    const latest = getSavedStudentIdentity();
    setCustomerName((prev) => prev || latest.name || user?.displayName || '');
    setStudentPhone((prev) => prev || latest.phone || '');
    setCustomBrandingName(intent.defaultBrandingName || '');
    setCustomerMessage('');
    setSenderWallet('');
    setReceiptPreview('');
    setVerifyingReceipt(false);
    setReceiptVerified(false);
    setReceiptFeedback('');
    setReceiptError('');
    setWhatsappExpanded(false);
    setWaTriggered(false);
    setCodeExpanded(false);
    setRedeemFeedback(null);
  }, [intent, user?.displayName]);

  if (!intent) return null;

  const cleanWhatsapp = (settings.whatsappNumber || '').replace(/[^0-9]/g, '');

  const rawVodafone = (
    settings.vodafoneCashNumber ||
    (settings.instapayHandle && !settings.instapayHandle.includes('@')
      ? settings.instapayHandle
      : '') ||
    settings.whatsappNumber ||
    '01000000000'
  ).trim();
  const vfDigits = rawVodafone.replace(/[^0-9]/g, '');
  const displayVodafone =
    vfDigits.startsWith('201') && vfDigits.length === 12 ? `0${vfDigits.slice(2)}` : rawVodafone;
  const dialVodafone = displayVodafone.replace(/[^0-9]/g, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayVodafone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setReceiptError('');
    setReceiptFeedback('');
    setVerifyingReceipt(true);

    try {
      const { base64, mimeType, previewUrl } = await compressReceiptImage(file);
      setReceiptPreview(previewUrl);

      const response = await fetch('/api/ai/verify-payment-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          expectedAmountEgp: Number(intent.amountEgp) || 0,
          expectedVodafoneNumber: displayVodafone,
          itemTitle: intent.itemTitle,
          lang,
        }),
      });

      const data = (await response.json()) as {
        verified?: boolean;
        detectedAmountEgp?: number;
        transactionRef?: string;
        reason?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error ||
            (lang === 'ar'
              ? 'تعذر قراءة صورة الإيصال حالياً.'
              : 'Could not verify receipt image.')
        );
      }

      if (!data.verified) {
        setReceiptVerified(false);
        setReceiptError(
          data.reason ||
            (lang === 'ar'
              ? 'لم يظهر في الصورة تأكيد تحويل فودافون كاش مطابق للمبلغ المطلوب.'
              : 'Receipt image did not match the expected Vodafone Cash transfer.')
        );
        return;
      }

      // Verified! Unlock right away without any activation code!
      setReceiptVerified(true);
      setReceiptFeedback(
        data.reason ||
          (lang === 'ar'
            ? 'تم تأكيد صورة الدفع بنجاح — تم فتح التحميل لك الآن!'
            : 'Payment receipt confirmed — download is unlocked now!')
      );

      // Persist student watermark identity if filled
      if (customerName.trim() || studentPhone.trim()) {
        saveStudentIdentity(customerName, studentPhone);
      }

      if (intent.targetType && intent.targetId) {
        const expiresAtMs =
          intent.durationDays && intent.durationDays > 0
            ? Date.now() + intent.durationDays * 86400000
            : null;
        const nextUnlock = saveUnlockedEntry(intent.targetType, intent.targetId, expiresAtMs);
        onUnlockedSuccess?.(nextUnlock);
      }

      // Log order record for admin tracking if signed in
      if (user && user.emailVerified) {
        try {
          const refNote = data.transactionRef
            ? `VF-AI-OK:${data.transactionRef}`
            : `VF-AI-OK:${data.detectedAmountEgp || intent.amountEgp}EGP`;
          await addDoc(collection(db, 'orders'), {
            itemType: intent.itemType,
            itemTitle: intent.itemTitle.slice(0, 180),
            amountEgp: Number(intent.amountEgp) || 0,
            customerName: (customerName.trim() || user.displayName || 'Customer').slice(0, 100),
            requestedCategory: getItemHeadline(intent.itemType, lang).slice(0, 60),
            ...(customerMessage.trim() || studentPhone.trim()
              ? {
                  customerMessage: [
                    studentPhone.trim() ? `Phone: ${studentPhone.trim()}` : '',
                    customerMessage.trim(),
                  ]
                    .filter(Boolean)
                    .join(' | ')
                    .slice(0, 500),
                }
              : {}),
            ...(customBrandingName.trim()
              ? { customBrandingName: customBrandingName.trim().slice(0, 120) }
              : {}),
            instapayRef: refNote.slice(0, 120),
            status: 'pending_whatsapp',
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'orders');
        }
      }

      // Immediately trigger direct download if this item supports instant download!
      if (intent.onUnlockedDownload) {
        intent.onUnlockedDownload(customBrandingName.trim() || undefined);
      }
    } catch (err) {
      setReceiptVerified(false);
      setReceiptError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'حدث خطأ أثناء فحص الصورة.'
          : 'Error verifying receipt image.'
      );
    } finally {
      setVerifyingReceipt(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    if (customerName.trim() || studentPhone.trim()) {
      saveStudentIdentity(customerName, studentPhone);
    }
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
    const cleanName = customerName.trim();
    const cleanPhone = studentPhone.trim();
    const cleanMsg = customerMessage.trim();
    const lines = [
      lang === 'ar'
        ? 'السلام عليكم، تم التحويل عبر فودافون كاش وأرفق صورة الإيصال:'
        : 'Hello, I transferred via Vodafone Cash and am sending the receipt:',
      `• ${lang === 'ar' ? 'المطلوب' : 'Item'}: ${intent.itemTitle}`,
      intent.amountEgp > 0
        ? `• ${lang === 'ar' ? 'المبلغ' : 'Amount'}: ${intent.amountEgp} EGP`
        : '',
      cleanName ? `• ${lang === 'ar' ? 'الاسم' : 'Name'}: ${cleanName}` : '',
      cleanPhone ? `• ${lang === 'ar' ? 'رقم الهاتف' : 'Phone'}: ${cleanPhone}` : '',
      intent.allowCustomBranding && customBrandingName.trim()
        ? `• ${lang === 'ar' ? 'الاسم/السنتر المطلوب' : 'Custom Brand'}: ${customBrandingName.trim()}`
        : '',
      senderWallet.trim()
        ? `• ${lang === 'ar' ? 'رقم المحفظة المحوَّل منها' : 'Sender Wallet'}: ${senderWallet.trim()}`
        : '',
      cleanMsg ? `• ${lang === 'ar' ? 'الرسالة' : 'Message'}: ${cleanMsg}` : '',
      intent.extraNote ? `• ${intent.extraNote}` : '',
    ].filter(Boolean);

    return `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const waUrl = buildWhatsappUrl();

  const handleProceedWhatsapp = async () => {
    setSubmittingWa(true);
    setWaTriggered(true);
    try {
      if (user && user.emailVerified) {
        try {
          await addDoc(collection(db, 'orders'), {
            itemType: intent.itemType,
            itemTitle: intent.itemTitle.slice(0, 180),
            amountEgp: Number(intent.amountEgp) || 0,
            customerName: (customerName.trim() || user.displayName || 'Customer').slice(0, 100),
            requestedCategory: getItemHeadline(intent.itemType, lang).slice(0, 60),
            ...(customerMessage.trim()
              ? { customerMessage: customerMessage.trim().slice(0, 500) }
              : {}),
            ...(customBrandingName.trim()
              ? { customBrandingName: customBrandingName.trim().slice(0, 120) }
              : {}),
            ...(senderWallet.trim() ? { instapayRef: senderWallet.trim().slice(0, 120) } : {}),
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
      setSubmittingWa(false);
    }
  };

  const headline = getItemHeadline(intent.itemType, lang);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-full sm:max-w-lg max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl">
        {/* Sticky Top Header Specific to This Item */}
        <div className="shrink-0 px-4 sm:px-6 pt-4 pb-3.5 border-b border-slate-200 bg-white flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <span className="inline-block text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md">
              {headline}
            </span>
            <h3
              id="payment-modal-title"
              className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words"
            >
              {intent.itemTitle}
            </h3>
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
              {lang === 'ar' ? 'المبلغ المطلوب تحويله' : 'Amount to Transfer'}
            </span>
            <span className="text-xl sm:text-2xl font-extrabold text-rose-700 font-mono-num shrink-0">
              {intent.amountEgp} {labels.egp}
            </span>
          </div>

          {/* Student Identity for Faint Single-Line PDF Watermark */}
          {!intent.allowCustomBranding && intent.itemType !== 'certificate' && intent.itemType !== 'quiz_term' && (
            <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-3.5 space-y-2">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-sky-950">
                  {lang === 'ar'
                    ? 'بيانات نسختك الخاصة (تُطبع باهتة مرة واحدة بكل صفحة)'
                    : 'Your Copy Details (faint single watermark per page)'}
                </p>
                <p className="text-[11px] text-slate-600">
                  {lang === 'ar'
                    ? 'يُطبع اسم المنصة مع اسمك ورقم تليفونك بشكل باهت ومريح في كل صفحة لحماية النسخة.'
                    : 'Printed faintly once per page alongside the academy name to personalize your copy.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomerName(val);
                    saveStudentIdentity(val, studentPhone);
                  }}
                  placeholder={lang === 'ar' ? 'اسم الطالب الكامل' : 'Student Full Name'}
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-900"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={studentPhone}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStudentPhone(val);
                    saveStudentIdentity(customerName, val);
                  }}
                  placeholder={lang === 'ar' ? 'رقم تليفون الطالب (010...)' : 'Student Phone (010...)'}
                  className="w-full min-w-0 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-900"
                />
              </div>
            </div>
          )}

          {/* Optional Custom Branding Name if white-label */}
          {intent.allowCustomBranding && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {labels.customBrandField}
              </label>
              <input
                type="text"
                value={customBrandingName}
                onChange={(e) => setCustomBrandingName(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب اسمك أو اسم السنتر ليُطبع على النسخة...' : 'Teacher or Center Name'}
                className="w-full min-w-0 px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
              />
            </div>
          )}

          {/* Step 1: Vodafone Cash Number */}
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{labels.paymentStep1}</span>
            </p>
            <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 bg-white border border-rose-200 rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-rose-700">
                    {lang === 'ar' ? 'رقم محفظة فودافون كاش' : 'Vodafone Cash Wallet'}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-sm sm:text-base font-extrabold text-slate-900 break-all"
                  >
                    {displayVodafone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? labels.copied : labels.copyInstapay}</span>
                </button>
              </div>

              {dialVodafone.length >= 10 && intent.amountEgp > 0 && (
                <a
                  href={`tel:*9*7*${dialVodafone}*${Math.round(intent.amountEgp)}%23`}
                  className="w-full inline-flex flex-wrap items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold bg-white border border-rose-300 text-rose-800 rounded-xl hover:bg-rose-100/60 transition-colors text-center"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'ar' ? 'تحويل سريع من الموبايل' : 'Quick Dial'}
                  </span>
                  <span dir="ltr" className="font-mono font-bold">
                    {`(*9*7*${dialVodafone}*${Math.round(intent.amountEgp)}#)`}
                  </span>
                </a>
              )}
            </div>
          </div>

          {/* Step 2: Upload Payment Receipt Screenshot -> Unlock Immediately Without Any Code! */}
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-bold text-slate-900">
              {lang === 'ar'
                ? 'الخطوة الثانية: ارفع صورة رسالة الدفع ليفتح التحميل فوراً من غير كود:'
                : 'Step 2: Upload payment SMS/receipt screenshot to unlock immediately (no code needed):'}
            </p>

            <input
              ref={receiptInputRef}
              type="file"
              accept="image/*"
              onChange={handleReceiptUpload}
              className="hidden"
            />

            {!receiptVerified ? (
              <div className="bg-sky-50/70 border-2 border-dashed border-sky-300 rounded-2xl p-4 space-y-3 text-center">
                {receiptPreview && (
                  <div className="mx-auto w-28 h-28 rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <img
                      src={receiptPreview}
                      alt={lang === 'ar' ? 'صورة رسالة الدفع' : 'Payment receipt'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={verifyingReceipt}
                  onClick={() => receiptInputRef.current?.click()}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold text-white bg-sky-900 rounded-2xl shadow-[0_3px_0_0_#0c4a6e] hover:bg-sky-800 active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60"
                >
                  {verifyingReceipt ? (
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                  ) : (
                    <ImagePlus className="w-5 h-5 shrink-0" />
                  )}
                  <span>
                    {verifyingReceipt
                      ? lang === 'ar'
                        ? 'جاري قراءة رسالة الدفع وفتح التحميل...'
                        : 'Verifying receipt & unlocking...'
                      : receiptPreview
                      ? lang === 'ar'
                        ? 'رفع صورة أخرى أوضح لرسالة الدفع'
                        : 'Upload a Clearer Receipt Screenshot'
                      : lang === 'ar'
                      ? 'ارفع صورة رسالة الدفع ← افتح وحمّل فوراً'
                      : 'Upload Payment Screenshot -> Unlock Now'}
                  </span>
                </button>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {lang === 'ar'
                    ? 'التحقق بيتم آلياً في ثوانٍ من صورة رسالة التحويل (فودافون كاش) ويفتحلك التحميل مباشرة بدون انتظار كود.'
                    : 'Your receipt screenshot is verified automatically in seconds for immediate download.'}
                </p>

                {receiptError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 text-start text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{receiptError}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-emerald-950">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-extrabold">
                      {lang === 'ar'
                        ? 'تم تأكيد الدفع بنجاح! 🎉'
                        : 'Payment Verified Successfully! 🎉'}
                    </p>
                    <p className="text-xs text-emerald-900 leading-relaxed">{receiptFeedback}</p>
                  </div>
                </div>

                {intent.itemType === 'quiz_term' ? (
                  <div className="space-y-2">
                    <p className="text-xs text-emerald-900">
                      {lang === 'ar'
                        ? 'اضغط زر واتساب الآن لتأكيد حساب المعلم وتفعيل اشتراك الترم فوراً:'
                        : 'Click WhatsApp below to activate your teacher account for the term:'}
                    </p>
                    <button
                      type="button"
                      onClick={handleProceedWhatsapp}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-extrabold text-white bg-emerald-700 rounded-2xl hover:bg-emerald-600 transition-colors"
                    >
                      <MessageCircle className="w-5 h-5 shrink-0" />
                      <span>
                        {lang === 'ar'
                          ? 'أرسل التأكيد على واتساب لتفعيل الحساب'
                          : 'Send Confirmation on WhatsApp'}
                      </span>
                    </button>
                  </div>
                ) : intent.onUnlockedDownload ? (
                  <button
                    type="button"
                    onClick={() => {
                      intent.onUnlockedDownload?.(customBrandingName.trim() || undefined);
                    }}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold text-white bg-emerald-700 rounded-2xl shadow-[0_3px_0_0_#065f46] hover:bg-emerald-600 active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    <Download className="w-5 h-5 shrink-0" />
                    <span>
                      {lang === 'ar' ? 'اضغط هنا للتحميل الآن' : 'Download Now'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-extrabold text-white bg-emerald-700 rounded-2xl shadow-[0_3px_0_0_#065f46] hover:bg-emerald-600 transition-all"
                  >
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? 'تم الفتح! اضغط لعرض وتحميل الملفات الآن'
                        : 'Unlocked! Open & Download Now'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Collapsible WhatsApp Backup Option (For manual help / sending screenshot directly) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setWhatsappExpanded((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="truncate">
                  {lang === 'ar'
                    ? 'تواجه مشكلة؟ أرسل اسمك ورسالتك عبر واتساب'
                    : 'Need help? Send your name & message on WhatsApp'}
                </span>
              </span>
              {whatsappExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-600 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" />
              )}
            </button>

            {whatsappExpanded && (
              <div className="px-3.5 pb-3.5 pt-2 space-y-2.5 border-t border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={lang === 'ar' ? 'اسمك الكامل' : 'Your Full Name'}
                    className="w-full min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-900"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={senderWallet}
                    onChange={(e) => setSenderWallet(e.target.value)}
                    placeholder={lang === 'ar' ? 'رقم المحفظة المحوَّل منها (010...)' : 'Sender 010...'}
                    className="w-full min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-900"
                  />
                </div>
                <textarea
                  rows={2}
                  value={customerMessage}
                  onChange={(e) => setCustomerMessage(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب رسالتك هنا...'
                      : 'Write your message here...'
                  }
                  className="w-full min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-900 resize-y"
                />
                <button
                  type="button"
                  disabled={submittingWa}
                  onClick={handleProceedWhatsapp}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-extrabold text-white bg-emerald-700 rounded-xl hover:bg-emerald-600 transition-colors disabled:opacity-60"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>{labels.confirmWhatsappBtn}</span>
                </button>
                {waTriggered && (
                  <p className="text-[11px] text-slate-600 text-center">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-mono font-bold text-emerald-800 hover:underline"
                    >
                      +{cleanWhatsapp || '201000000000'}
                    </a>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Collapsible Optional Activation Code Option */}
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
                    ? 'أو معك كود تفعيل جاهز؟ اضغط هنا'
                    : 'Or already have an activation code?'}
                </span>
              </span>
              {codeExpanded ? (
                <ChevronUp className="w-4 h-4 text-emerald-800 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-emerald-800 shrink-0" />
              )}
            </button>

            {codeExpanded && (
              <form
                onSubmit={handleRedeemCode}
                className="px-3.5 pb-3.5 pt-1 space-y-2.5 border-t border-emerald-200/70"
              >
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
                    {redeemFeedback.ok && intent.onUnlockedDownload && (
                      <button
                        type="button"
                        onClick={() => intent.onUnlockedDownload?.(customBrandingName.trim() || undefined)}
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
      </div>
    </div>
  );
}
