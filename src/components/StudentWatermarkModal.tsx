import { useEffect, useState } from 'react';
import { Download, Loader2, ShieldCheck, X } from 'lucide-react';
import type { Lang } from '../types';
import { formatPdfWatermarkLine } from '../utils/analyticsAndUnlock';
import {
  registerDownloadProgressListener,
  registerWatermarkPromptListener,
  type DownloadProgressNotice,
  type WatermarkPromptRequest,
} from '../utils/watermarkPrompt';

interface StudentWatermarkModalProps {
  userDisplayName?: string | null;
  isAdmin?: boolean;
  defaultLang?: Lang;
}

export function StudentWatermarkModal({
  userDisplayName,
  isAdmin = false,
  defaultLang = 'ar',
}: StudentWatermarkModalProps) {
  const [request, setRequest] = useState<WatermarkPromptRequest | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState<DownloadProgressNotice>({
    active: false,
    message: '',
  });

  useEffect(() => {
    const unsubPrompt = registerWatermarkPromptListener((req) => {
      setRequest(req);
      if (req) {
        setName(req.initialName || userDisplayName || '');
        setPhone(req.initialPhone || '');
        setErrorMsg('');
      }
    });
    const unsubProgress = registerDownloadProgressListener((notice) => {
      setProgress(notice);
    });
    return () => {
      unsubPrompt();
      unsubProgress();
    };
  }, [userDisplayName]);

  const lang: Lang = request?.lang ?? defaultLang;

  const handleClose = () => {
    const resolver = request?.resolve;
    setRequest(null);
    resolver?.(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const digits = cleanPhone.replace(/[^0-9+]/g, '');

    if (cleanName.length < 2) {
      setErrorMsg(
        lang === 'ar'
          ? 'اكتب اسم الطالب الكامل (حرفين على الأقل).'
          : 'Please enter the student full name.'
      );
      return;
    }
    if (digits.length < 8) {
      setErrorMsg(
        lang === 'ar'
          ? 'اكتب رقم تليفون صحيح (8 أرقام على الأقل).'
          : 'Please enter a valid phone number (at least 8 digits).'
      );
      return;
    }

    const resolver = request.resolve;
    setRequest(null);
    resolver({ name: cleanName, phone: cleanPhone });
  };

  const handleAdminSkip = () => {
    if (!request) return;
    const resolver = request.resolve;
    setRequest(null);
    resolver({
      name: lang === 'ar' ? 'نسخة الإدارة' : 'Academy Edition',
      phone: '',
    });
  };

  const previewLine = request
    ? formatPdfWatermarkLine(request.brandHeader, {
        name: name.trim() || (lang === 'ar' ? 'اسم الطالب' : 'Student Name'),
        phone: phone.trim() || '010XXXXXXXX',
      })
    : '';

  return (
    <>
      {progress.active && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-5 z-[60] max-w-sm ms-auto bg-slate-900 text-white border border-slate-700 rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3"
        >
          <Loader2 className="w-4 h-4 text-amber-300 animate-spin shrink-0" />
          <span className="text-xs font-semibold leading-snug">{progress.message}</span>
        </div>
      )}

      {request && (
        <div
          className="fixed inset-0 z-[55] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                  <ShieldCheck className="w-4 h-4 text-sky-800 shrink-0" />
                  <span>
                    {lang === 'ar'
                      ? 'تجهيز نسختك الخاصة من الـ PDF'
                      : 'Personalize Your PDF Copy'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 leading-snug break-words">
                  {request.itemTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'ar'
                ? 'اكتب اسمك ورقم تليفونك مرة واحدة ليُطبع بشكل باهت ومريح للقراءة مرة واحدة في كل صفحة لحفظ حقوق نسختك.'
                : 'Enter your name and phone once. A faint, comfortable single watermark will be stamped on each page of your PDF copy.'}
            </p>

            {/* Subtle preview of the single faint watermark */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-center overflow-hidden">
              <span className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                {lang === 'ar' ? 'معاينة العلامة المائية الباهتة في الصفحة:' : 'Faint page watermark preview:'}
              </span>
              <p className="text-xs font-bold text-slate-500/75 truncate select-none">
                {previewLine}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'ar' ? 'اسم الطالب الكامل' : 'Student Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder={lang === 'ar' ? 'مثال: أحمد محمد علي' : 'e.g. Ahmed Mohamed'}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'ar' ? 'رقم تليفون الطالب / الواتساب' : 'Student Phone / WhatsApp'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  required
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="010XXXXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar' ? 'حفظ البيانات وتحميل الـ PDF' : 'Save & Download Watermarked PDF'}
                </span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={handleAdminSkip}
                  className="w-full py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  {lang === 'ar'
                    ? 'تخطي (تحميل بنسخة الإدارة بدون بيانات طالب)'
                    : 'Admin Skip (Download Academy Copy)'}
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </>
  );
}
