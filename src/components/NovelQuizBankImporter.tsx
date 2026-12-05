import { useState } from 'react';
import { FileText, Loader2, Plus, Trash2, Upload, Wand2 } from 'lucide-react';
import type { Lang, SimpleQuizQuestion } from '../types';
import {
  parseStructuredMcqsLocally,
  splitPdfIntoBase64Chunks,
  type PdfChunkPayload,
} from '../utils/questionBankImporter';

interface NovelQuizBankImporterProps {
  lang: Lang;
  headingAr: string;
  headingEn: string;
  workTitle: string;
  gradeLabel?: string;
  allowAudioText?: boolean;
  externalUrl?: string;
  questions: SimpleQuizQuestion[];
  onChange: (next: SimpleQuizQuestion[]) => void;
  onStatusMessage?: (msg: string) => void;
}

export function NovelQuizBankImporter({
  lang,
  headingAr,
  headingEn,
  workTitle,
  gradeLabel = 'English Literature & Novels',
  allowAudioText = false,
  externalUrl,
  questions,
  onChange,
  onStatusMessage,
}: NovelQuizBankImporterProps) {
  const [pdfName, setPdfName] = useState('');
  const [pdfChunks, setPdfChunks] = useState<PdfChunkPayload[]>([]);
  const [rawText, setRawText] = useState('');
  const [preparingPdf, setPreparingPdf] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [progressNote, setProgressNote] = useState('');

  // Quick manual single-question inputs
  const [newPrompt, setNewPrompt] = useState('');
  const [newAudioText, setNewAudioText] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [expl, setExpl] = useState('');

  const appendExtractedQuestions = (
    items: Array<{
      prompt: string;
      options: string[];
      correctIndex: number;
      explanation?: string;
    }>
  ) => {
    const existingPrompts = new Set(questions.map((q) => q.prompt.trim().toLowerCase()));
    const mapped: SimpleQuizQuestion[] = [];
    const baseTs = Date.now();
    items.forEach((item, idx) => {
      const cleanPrompt = (item.prompt || '').trim();
      if (!cleanPrompt || existingPrompts.has(cleanPrompt.toLowerCase())) return;
      existingPrompts.add(cleanPrompt.toLowerCase());
      const cleanOpts = item.options.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 4);
      if (cleanOpts.length < 2) return;
      mapped.push({
        id: `nq_${baseTs}_${questions.length + mapped.length + idx + 1}`,
        prompt: cleanPrompt.slice(0, 450),
        options: cleanOpts.map((o) => o.slice(0, 180)),
        correctIndex: Math.max(0, Math.min(cleanOpts.length - 1, Number(item.correctIndex) || 0)),
        ...(item.explanation?.trim()
          ? { explanationAr: item.explanation.trim().slice(0, 400) }
          : {}),
      });
    });

    if (mapped.length > 0) {
      // Keep within ~70 questions so quizJson comfortably stays inside Firestore limit
      const combined = [...questions, ...mapped].slice(0, 70);
      onChange(combined);
    }
    return mapped.length;
  };

  const handlePickQuestionPdf = async (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (
      file.type.startsWith('text/') ||
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.csv')
    ) {
      const txt = await file.text();
      setRawText(txt.slice(0, 30000));
      onStatusMessage?.(
        lang === 'ar'
          ? `تمت قراءة الملف النصي (${file.name}). اضغطي «استيراد فوري» أو «تحويل بالـ AI» لتحويله إلى امتحان.`
          : `Loaded ${file.name}. Click Import or AI Convert to build the exam.`
      );
      return;
    }

    setPreparingPdf(true);
    setProgressNote('');
    try {
      const { totalPages, chunks } = await splitPdfIntoBase64Chunks(file);
      if (chunks.length === 0) {
        onStatusMessage?.(
          lang === 'ar'
            ? 'صفحات الملف كبيرة جداً، انسخي الأسئلة نصياً والصقيها في المربع.'
            : 'PDF pages too large; paste question text in the box.'
        );
        return;
      }
      setPdfName(file.name);
      setPdfChunks(chunks);
      onStatusMessage?.(
        lang === 'ar'
          ? `تم تجهيز ملف الأسئلة (${file.name} · ${totalPages} صفحة). اضغطي «تحويل الأسئلة لكويز الآن» لاستخراجها تلقائياً.`
          : `Prepared ${file.name} (${totalPages} pages). Click Convert to Quiz now.`
      );
    } catch {
      onStatusMessage?.(
        lang === 'ar'
          ? 'تعذر قراءة هذا الملف (قد يكون محمياً بكلمة سر). الصقي الأسئلة في المربع النصي.'
          : 'Could not read PDF; paste question text below.'
      );
    } finally {
      setPreparingPdf(false);
    }
  };

  const handleLocalStructuredImport = () => {
    if (!rawText.trim()) {
      onStatusMessage?.(
        lang === 'ar' ? 'الصقي نص الأسئلة أولاً في المربع.' : 'Paste question text first.'
      );
      return;
    }
    const parsed = parseStructuredMcqsLocally(rawText, workTitle || 'Novel Exam');
    if (parsed.length === 0) {
      onStatusMessage?.(
        lang === 'ar'
          ? 'لم يتعرف الاستيراد النصي المباشر على صيغة الخيارات — اضغطي زر «استخراج بالذكاء الاصطناعي» ليحول أي نص أسئلة لكويز تلقائياً.'
          : 'No structured A/B/C/D pattern found — use AI Convert instead.'
      );
      return;
    }
    const added = appendExtractedQuestions(parsed);
    setRawText('');
    onStatusMessage?.(
      lang === 'ar'
        ? `تمت إضافة ${added} سؤال فوراً من النص بنجاح! اضغطي حفظ الرواية لتفعيل الامتحان.`
        : `Added ${added} questions immediately! Save the work to publish.`
    );
  };

  const handleAiConvertToQuiz = async (fromDriveLink = false) => {
    const cleanUrl = (externalUrl || '').trim();
    if (!fromDriveLink && pdfChunks.length === 0 && !rawText.trim()) {
      onStatusMessage?.(
        lang === 'ar'
          ? 'ارفعي ملف PDF للأسئلة أو الصقي نص الأسئلة أولاً.'
          : 'Attach a question PDF or paste text first.'
      );
      return;
    }

    setExtracting(true);
    setProgressNote('');
    let totalAdded = 0;

    try {
      if (fromDriveLink && cleanUrl.startsWith('https://')) {
        setProgressNote(lang === 'ar' ? 'جاري قراءة الأسئلة من رابط Drive...' : 'Reading Drive link...');
        const resp = await fetch('/api/ai/extract-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            externalUrl: cleanUrl,
            gradeLabel,
            defaultUnit: workTitle || 'Exam',
            maxQuestions: 35,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          questions?: Array<{
            prompt: string;
            options: string[];
            correctIndex: number;
            explanation?: string;
          }>;
          error?: string;
        };
        if (!resp.ok) throw new Error(data.error || 'Extraction failed');
        totalAdded = appendExtractedQuestions(data.questions || []);
      } else if (pdfChunks.length > 0) {
        const collected: Array<{
          prompt: string;
          options: string[];
          correctIndex: number;
          explanation?: string;
        }> = [];
        for (let i = 0; i < Math.min(pdfChunks.length, 4); i += 1) {
          const chunk = pdfChunks[i];
          setProgressNote(
            lang === 'ar'
              ? `جاري تحويل صفحات ${chunk.label} (${i + 1}/${Math.min(pdfChunks.length, 4)})...`
              : `Converting pages ${chunk.label}...`
          );
          const resp = await fetch('/api/ai/extract-questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              pdfBase64: chunk.base64,
              mimeType: 'application/pdf',
              gradeLabel,
              defaultUnit: workTitle || 'Exam',
              maxQuestions: 25,
            }),
          });
          const data = (await resp.json().catch(() => ({}))) as {
            questions?: Array<{
              prompt: string;
              options: string[];
              correctIndex: number;
              explanation?: string;
            }>;
            error?: string;
          };
          if (!resp.ok) throw new Error(data.error || 'PDF extraction failed');
          if (Array.isArray(data.questions)) {
            collected.push(...data.questions);
          }
        }
        totalAdded = appendExtractedQuestions(collected);
        setPdfChunks([]);
        setPdfName('');
      } else if (rawText.trim()) {
        setProgressNote(
          lang === 'ar' ? 'جاري تحويل النص إلى أسئلة وتجهيز التصحيح...' : 'Converting text to quiz...'
        );
        const resp = await fetch('/api/ai/extract-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: rawText.trim(),
            gradeLabel,
            defaultUnit: workTitle || 'Exam',
            maxQuestions: 35,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          questions?: Array<{
            prompt: string;
            options: string[];
            correctIndex: number;
            explanation?: string;
          }>;
          error?: string;
        };
        if (!resp.ok) throw new Error(data.error || 'Text extraction failed');
        totalAdded = appendExtractedQuestions(data.questions || []);
        setRawText('');
      }

      onStatusMessage?.(
        totalAdded > 0
          ? lang === 'ar'
            ? `✓ تم تحويل ${totalAdded} سؤال إلى امتحان تفاعلي بالإجابات الصحيحة والتصحيح! لا تنسي الضغط على زر الحفظ بالأسفل.`
            : `✓ Converted ${totalAdded} questions into an interactive exam! Click Save below.`
          : lang === 'ar'
          ? 'لم يتم العثور على أسئلة جديدة في المصدر المرفق.'
          : 'No new questions found in source.'
      );
    } catch (err) {
      if (rawText.trim()) {
        const localFallback = parseStructuredMcqsLocally(rawText, workTitle || 'Novel Exam');
        if (localFallback.length > 0) {
          const added = appendExtractedQuestions(localFallback);
          setRawText('');
          onStatusMessage?.(
            lang === 'ar'
              ? `تم استيراد ${added} سؤال من النص المنسق بنجاح!`
              : `Imported ${added} questions locally!`
          );
          return;
        }
      }
      onStatusMessage?.(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر استخراج الأسئلة حالياً، حاولي مرة أخرى.'
          : 'Could not extract questions.'
      );
    } finally {
      setExtracting(false);
      setProgressNote('');
    }
  };

  const handleAddSingleQuestion = () => {
    const opts = [opt0, opt1, opt2, opt3].map((x) => x.trim()).filter(Boolean);
    if (!newPrompt.trim() || opts.length < 2) {
      onStatusMessage?.(
        lang === 'ar'
          ? 'اكتبي نص السؤال وخيارين على الأقل.'
          : 'Enter a question prompt and at least 2 options.'
      );
      return;
    }
    const q: SimpleQuizQuestion = {
      id: `nq_${Date.now()}_${questions.length + 1}`,
      prompt: newPrompt.trim().slice(0, 450),
      ...(newAudioText.trim() ? { audioText: newAudioText.trim().slice(0, 240) } : {}),
      options: opts.map((o) => o.slice(0, 180)),
      correctIndex: Math.max(0, Math.min(opts.length - 1, correctIdx)),
      ...(expl.trim() ? { explanationAr: expl.trim().slice(0, 400) } : {}),
    };
    onChange([...questions, q]);
    setNewPrompt('');
    setNewAudioText('');
    setOpt0('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setCorrectIdx(0);
    setExpl('');
  };

  return (
    <div className="bg-white border border-sky-200 rounded-xl p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-sky-950">
          {lang === 'ar' ? `${headingAr} (${questions.length} سؤال)` : `${headingEn} (${questions.length} Qs)`}
        </span>
        {questions.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] font-semibold text-rose-700 hover:underline"
          >
            {lang === 'ar' ? 'مسح كل الأسئلة' : 'Clear All'}
          </button>
        )}
      </div>

      {/* Bulk Upload PDF or Paste Question Bank */}
      <div className="bg-sky-50/70 border border-sky-200 rounded-lg p-3 space-y-2.5">
        <p className="text-[11px] font-bold text-sky-900">
          {lang === 'ar'
            ? 'ارفع ملف بنك الأسئلة (PDF أو نص) ليُحوَّل تلقائياً إلى كويز تفاعلي بالنتيجة وحل الأخطاء:'
            : 'Bulk upload a question bank PDF or paste questions to build the interactive exam:'}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-sky-950 bg-white border border-sky-300 rounded-lg cursor-pointer hover:bg-sky-100">
            {preparingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate max-w-[200px]">
              {pdfName || (lang === 'ar' ? 'اختاري ملف PDF للأسئلة' : 'Pick Questions PDF / TXT')}
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf,.txt,.md"
              disabled={preparingPdf || extracting}
              className="hidden"
              onChange={(e) => {
                void handlePickQuestionPdf(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>

          {(externalUrl || '').trim().startsWith('https://') && (
            <button
              type="button"
              disabled={extracting}
              onClick={() => void handleAiConvertToQuiz(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 disabled:opacity-60"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'ar' ? 'استخراج أسئلة من رابط Drive' : 'Extract from Drive Link'}
              </span>
            </button>
          )}
        </div>

        <textarea
          rows={3}
          dir="auto"
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={
            lang === 'ar'
              ? 'أو الصقي هنا مجموعة أسئلة الرواية (اختيارات أو أسئلة امتحانات مباشرة) ثم اضغطي تحويل...'
              : 'Or paste a list of novel questions / MCQs here...'
          }
          className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={extracting || (pdfChunks.length === 0 && !rawText.trim())}
            onClick={() => void handleAiConvertToQuiz(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-sky-900 rounded-lg hover:bg-sky-800 disabled:opacity-50"
          >
            {extracting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Wand2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {extracting
                ? progressNote || (lang === 'ar' ? 'جاري التحويل...' : 'Converting...')
                : lang === 'ar'
                ? 'تحويل الأسئلة لكويز تلقائياً (بالـ AI)'
                : 'Convert Questions to Quiz (AI)'}
            </span>
          </button>

          {rawText.trim() && (
            <button
              type="button"
              disabled={extracting}
              onClick={handleLocalStructuredImport}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 rounded-lg hover:bg-emerald-200"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'استيراد فوري للنص المرقم' : 'Instant Parse'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Existing Quiz Questions Preview & Quick Edit */}
      {questions.length > 0 && (
        <div className="space-y-1.5 max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2 bg-slate-50">
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="p-2 bg-white border border-slate-200 rounded-lg text-[11px] space-y-1"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-slate-900 leading-snug" dir="auto">
                  {idx + 1}. {q.prompt}
                </p>
                <button
                  type="button"
                  onClick={() => onChange(questions.filter((x) => x.id !== q.id))}
                  className="text-rose-600 hover:bg-rose-50 p-1 rounded shrink-0"
                  title={lang === 'ar' ? 'حذف السؤال' : 'Delete question'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-emerald-800 font-semibold" dir="auto">
                ✓ {q.options[q.correctIndex] || ''}
              </p>
              {q.explanationAr && (
                <p className="text-slate-600" dir="auto">
                  {q.explanationAr}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Manual Quick Add Single Question */}
      <details className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
        <summary className="text-[11px] font-bold text-slate-700 cursor-pointer select-none">
          + {lang === 'ar' ? 'إضافة سؤال فردي يدوياً' : 'Add Single Question Manually'}
        </summary>
        <div className="pt-2.5 space-y-2">
          <input
            type="text"
            dir="auto"
            placeholder={lang === 'ar' ? 'نص السؤال...' : 'Question prompt...'}
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
          />
          {allowAudioText && (
            <input
              type="text"
              dir="ltr"
              placeholder={lang === 'ar' ? 'جملة النطق الصوتي للسؤال (اختياري)' : 'Spoken phrase (optional)'}
              value={newAudioText}
              onChange={(e) => setNewAudioText(e.target.value)}
              className="w-full px-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
            />
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              placeholder="Option A"
              value={opt0}
              onChange={(e) => setOpt0(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              placeholder="Option B"
              value={opt1}
              onChange={(e) => setOpt1(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              placeholder="Option C"
              value={opt2}
              onChange={(e) => setOpt2(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
            />
            <input
              type="text"
              placeholder="Option D"
              value={opt3}
              onChange={(e) => setOpt3(e.target.value)}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={correctIdx}
              onChange={(e) => setCorrectIdx(Number(e.target.value))}
              className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
            >
              <option value={0}>A</option>
              <option value={1}>B</option>
              <option value={2}>C</option>
              <option value={3}>D</option>
            </select>
            <input
              type="text"
              dir="auto"
              placeholder={lang === 'ar' ? 'شرح الإجابة الصحيحة (اختياري)' : 'Explanation'}
              value={expl}
              onChange={(e) => setExpl(e.target.value)}
              className="flex-1 min-w-[140px] px-2 py-1 text-xs bg-white border border-slate-300 rounded"
            />
            <button
              type="button"
              onClick={handleAddSingleQuestion}
              className="px-3 py-1 text-xs font-bold text-white bg-sky-800 rounded hover:bg-sky-700"
            >
              + {lang === 'ar' ? 'إضافة' : 'Add'}
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
