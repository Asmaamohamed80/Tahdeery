import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  Headphones,
  Highlighter,
  Loader2,
  Mic,
  MicOff,
  Pause,
  PenTool,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  IeltsAttemptReport,
  IeltsQuestion,
  IeltsSpeakingAiEvaluation,
  IeltsTest,
  IeltsWritingAiEvaluation,
  Lang,
} from '../../types';
import {
  consumeIeltsAiQuota,
  getIeltsAiQuotaStatus,
  trackAnalyticsEvent,
  type UnlockedState,
} from '../../utils/analyticsAndUnlock';
import { computeIeltsReport, getQuestionTypeLabel } from '../../utils/ieltsScoring';
import { IeltsChartSvg } from './IeltsChartSvg';
import { IeltsPerformanceReport } from './IeltsPerformanceReport';

interface IeltsExamRunnerProps {
  test: IeltsTest;
  lang: Lang;
  unlockedState: UnlockedState;
  academyName: string;
  logoDataUrl?: string;
  onJumpToDrills: () => void;
  onAttemptSaved: (report: IeltsAttemptReport) => void;
  onExit: () => void;
}

type ExamSkillTab = 'reading' | 'listening' | 'writing' | 'speaking';

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function playSoftBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, 180);
  } catch {
    // Ignore audio context restriction
  }
}

export function IeltsExamRunner({
  test,
  lang,
  unlockedState,
  academyName,
  logoDataUrl,
  onJumpToDrills,
  onAttemptSaved,
  onExit,
}: IeltsExamRunnerProps) {
  const [activeSkill, setActiveSkill] = useState<ExamSkillTab>('reading');
  const [readingSectionIdx, setReadingSectionIdx] = useState(0);
  const [listeningPartIdx, setListeningPartIdx] = useState(0);
  const [writingTaskIdx, setWritingTaskIdx] = useState(0);
  const [speakingPartIdx, setSpeakingPartIdx] = useState(0);

  // Answers & Highlights
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [highlightMode, setHighlightMode] = useState(false);
  const [highlightedParagraphs, setHighlightedParagraphs] = useState<Record<string, boolean>>({});

  // Countdown Timer (starts at 60 mins for Reading/Full focus, pauseable)
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);

  // Listening Audio Playback State (Web Speech API)
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [currentDialogueIdx, setCurrentDialogueIdx] = useState<number>(-1);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [showTranscript, setShowTranscript] = useState(false);
  const playbackCancelRef = useRef(false);

  // Writing Essays & AI Evaluations
  const [essays, setEssays] = useState<Record<number, string>>({ 1: '', 2: '' });
  const [showWritingAid, setShowWritingAid] = useState(false);
  const [evaluatingWritingTask, setEvaluatingWritingTask] = useState<number | null>(null);
  const [writingEvaluations, setWritingEvaluations] = useState<Record<number, IeltsWritingAiEvaluation>>({});
  const [writingError, setWritingError] = useState('');

  // Speaking Simulator & AI Evaluation
  const [speakingTranscript, setSpeakingTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [prepCountdown, setPrepCountdown] = useState<number | null>(null);
  const [speakCountdown, setSpeakCountdown] = useState<number | null>(null);
  const [evaluatingSpeaking, setEvaluatingSpeaking] = useState(false);
  const [speakingEvaluation, setSpeakingEvaluation] = useState<IeltsSpeakingAiEvaluation | null>(null);
  const [speakingError, setSpeakingError] = useState('');
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // Submitted Diagnostic Report
  const [submittedReport, setSubmittedReport] = useState<IeltsAttemptReport | null>(null);
  const [quotaTick, setQuotaTick] = useState(0);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const quotaStatus = useMemo(
    () => getIeltsAiQuotaStatus(unlockedState),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unlockedState, quotaTick]
  );

  useEffect(() => {
    void trackAnalyticsEvent({
      eventType: 'interactive_start',
      section: 'ielts',
      itemTitle: test.titleEn,
      itemId: test.id,
      lang,
    });
  }, [test.id, test.titleEn, lang]);

  // Elapsed timer
  useEffect(() => {
    if (!timerRunning || submittedReport) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, submittedReport]);

  // Speaking prep countdown
  useEffect(() => {
    if (prepCountdown === null) return;
    if (prepCountdown <= 0) {
      playSoftBeep();
      setPrepCountdown(null);
      const activePart = test.speakingParts[speakingPartIdx];
      if (activePart) {
        setSpeakCountdown(activePart.speakSeconds || 120);
      }
      return;
    }
    const id = window.setTimeout(() => setPrepCountdown((p) => (p !== null ? p - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [prepCountdown, speakingPartIdx, test.speakingParts]);

  // Speaking speak countdown
  useEffect(() => {
    if (speakCountdown === null) return;
    if (speakCountdown <= 0) {
      playSoftBeep();
      setSpeakCountdown(null);
      return;
    }
    const id = window.setTimeout(() => setSpeakCountdown((p) => (p !== null ? p - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [speakCountdown]);

  // Stop speech synthesis & recognition cleanly on unmount
  useEffect(() => {
    return () => {
      playbackCancelRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop error
        }
      }
    };
  }, []);

  const stopAudio = () => {
    playbackCancelRef.current = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
    setCurrentDialogueIdx(-1);
  };

  const playListeningPart = () => {
    const part = test.listeningParts[listeningPartIdx];
    if (!part || !part.dialogue.length) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    stopAudio();
    playbackCancelRef.current = false;
    setIsPlayingAudio(true);

    const voices = window.speechSynthesis.getVoices();
    const lines = part.dialogue;

    const speakIndex = (idx: number) => {
      if (playbackCancelRef.current || idx >= lines.length) {
        setIsPlayingAudio(false);
        setCurrentDialogueIdx(-1);
        return;
      }
      setCurrentDialogueIdx(idx);
      const line = lines[idx];
      const utter = new SpeechSynthesisUtterance(line.text);
      utter.lang = line.accent || 'en-GB';
      utter.rate = playbackRate;
      const matchingVoices = voices.filter((v) => v.lang.startsWith('en'));
      if (matchingVoices.length > 0) {
        const speakerHash = line.speaker
          .split('')
          .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        utter.voice = matchingVoices[speakerHash % matchingVoices.length];
        utter.pitch = speakerHash % 2 === 0 ? 1.03 : 0.94;
      }
      utter.onend = () => {
        if (!playbackCancelRef.current) {
          setTimeout(() => speakIndex(idx + 1), 350);
        }
      };
      utter.onerror = () => {
        setIsPlayingAudio(false);
        setCurrentDialogueIdx(-1);
      };
      window.speechSynthesis.speak(utter);
    };

    speakIndex(0);
  };

  const speakSimpleText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-GB';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  };

  const handleToggleMic = () => {
    if (isRecording) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop error
      }
      setIsRecording(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeakingError(
        lang === 'ar'
          ? 'متصفحك لا يدعم التقاط المايك تلقائياً — يمكنك كتابة إجابتك في المربع بالأسفل وتقييمها بالذكاء الاصطناعي.'
          : 'Your browser does not support SpeechRecognition — please type your spoken response below.'
      );
      return;
    }

    setSpeakingError('');
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = false;

    rec.onresult = (event) => {
      let appended = '';
      for (let i = 0; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) {
          appended += `${event.results[i][0].transcript} `;
        }
      }
      if (appended.trim()) {
        setSpeakingTranscript((prev) => `${prev ? `${prev.trim()} ` : ''}${appended.trim()}`);
      }
    };
    rec.onerror = () => {
      setIsRecording(false);
    };
    rec.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  };

  const handleEvaluateWriting = async () => {
    const task = test.writingTasks[writingTaskIdx];
    if (!task) return;
    const essay = (essays[task.taskNumber] || '').trim();
    if (essay.length < 30) {
      setWritingError(
        lang === 'ar'
          ? 'اكتب فقرة واضحة أولاً (30 حرفاً على الأقل) ليقوم المصحح بتقييمها.'
          : 'Please write at least 30 characters before requesting AI grading.'
      );
      return;
    }

    if (quotaStatus.writingUsedToday >= quotaStatus.writingLimitToday) {
      setWritingError(
        lang === 'ar'
          ? `وصلت للحد اليومي للتصحيح المجاني للكتابة (${quotaStatus.writingLimitToday} محاولة اليوم). اشترك في باقة IELTS Pass لرفع الحد إلى 6 تقييمات يومياً.`
          : `Daily AI writing grading quota reached (${quotaStatus.writingLimitToday}/day). Upgrade to IELTS Pass for 6/day.`
      );
      return;
    }

    setWritingError('');
    setEvaluatingWritingTask(task.taskNumber);
    try {
      const resp = await fetch('/api/ai/ielts-evaluate-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleType: test.moduleType,
          taskNumber: task.taskNumber,
          prompt: task.prompt,
          essay,
          minWords: task.minWords,
        }),
      });
      const data = (await resp.json()) as IeltsWritingAiEvaluation & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to evaluate writing.');
      }
      consumeIeltsAiQuota('writing');
      setQuotaTick((n) => n + 1);
      setWritingEvaluations((prev) => ({
        ...prev,
        [task.taskNumber]: data,
      }));
    } catch (err) {
      setWritingError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر تقييم الكتابة حالياً.'
          : 'Could not evaluate writing right now.'
      );
    } finally {
      setEvaluatingWritingTask(null);
    }
  };

  const handleEvaluateSpeaking = async () => {
    const part = test.speakingParts[speakingPartIdx];
    const clean = speakingTranscript.trim();
    if (clean.length < 25) {
      setSpeakingError(
        lang === 'ar'
          ? 'تحدث بالمايك أو اكتب نص إجابتك أولاً (25 حرفاً على الأقل) قبل التقييم.'
          : 'Please record or type at least 25 characters of your response first.'
      );
      return;
    }

    if (quotaStatus.speakingUsedToday >= quotaStatus.speakingLimitToday) {
      setSpeakingError(
        lang === 'ar'
          ? `وصلت للحد اليومي للتقييم المجاني للتحدث (${quotaStatus.speakingLimitToday} محاولة اليوم). باقة IELTS Pass ترفع الحد إلى 6 تقييمات يومياً.`
          : `Daily AI speaking grading quota reached (${quotaStatus.speakingLimitToday}/day).`
      );
      return;
    }

    setSpeakingError('');
    setEvaluatingSpeaking(true);
    try {
      const resp = await fetch('/api/ai/ielts-evaluate-speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: part ? `${part.title} — ${part.topic}` : test.titleEn,
          questions: part ? part.questions : [],
          transcript: clean,
        }),
      });
      const data = (await resp.json()) as IeltsSpeakingAiEvaluation & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to evaluate speaking.');
      }
      consumeIeltsAiQuota('speaking');
      setQuotaTick((n) => n + 1);
      setSpeakingEvaluation(data);
    } catch (err) {
      setSpeakingError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر تقييم التحدث حالياً.'
          : 'Could not evaluate speaking right now.'
      );
    } finally {
      setEvaluatingSpeaking(false);
    }
  };

  const handleSubmitAndScore = () => {
    stopAudio();
    const report = computeIeltsReport({
      test,
      answers,
      writingEvaluations,
      speakingEvaluation,
    });
    setSubmittedReport(report);
    onAttemptSaved(report);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetake = () => {
    setSubmittedReport(null);
    setAnswers({});
    setElapsedSeconds(0);
    setTimerRunning(true);
    setActiveSkill('reading');
    setReadingSectionIdx(0);
    setListeningPartIdx(0);
    setWritingTaskIdx(0);
    setSpeakingPartIdx(0);
  };

  if (submittedReport) {
    return (
      <IeltsPerformanceReport
        report={submittedReport}
        lang={lang}
        academyName={academyName}
        logoDataUrl={logoDataUrl}
        onJumpToDrills={onJumpToDrills}
        onRetakeTest={handleRetake}
        onBackToCatalog={onExit}
      />
    );
  }

  const totalObjectiveQuestions =
    test.readingSections.reduce((s, sec) => s + sec.questions.length, 0) +
    test.listeningParts.reduce((s, p) => s + p.questions.length, 0);
  const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length;

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const renderQuestionCard = (q: IeltsQuestion, idx: number) => {
    const currentAnswer = answers[q.id] || '';
    const tfChoices =
      q.questionType === 'tfng'
        ? ['TRUE', 'FALSE', 'NOT GIVEN']
        : q.questionType === 'ynng'
        ? ['YES', 'NO', 'NOT GIVEN']
        : null;

    return (
      <div
        key={q.id}
        dir="ltr"
        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
          <span className="font-mono-num font-extrabold text-sky-900">Q{idx + 1}</span>
          <span>{getQuestionTypeLabel(q.questionType, 'en')}</span>
        </div>

        <p className="text-sm font-bold text-slate-900 leading-relaxed">{q.prompt}</p>

        {tfChoices ? (
          <div className="grid grid-cols-3 gap-2">
            {tfChoices.map((opt) => {
              const selected = currentAnswer === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                  className={`min-h-[42px] px-2.5 py-2 text-xs font-extrabold rounded-xl border transition-colors ${
                    selected
                      ? 'bg-sky-900 text-white border-sky-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : q.options && q.options.length > 0 ? (
          <div className="space-y-2">
            {q.options.map((opt) => {
              const selected = currentAnswer === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                  className={`w-full min-h-[42px] text-left px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors ${
                    selected
                      ? 'bg-sky-50 text-sky-950 border-sky-800 ring-1 ring-sky-800'
                      : 'bg-slate-50/70 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1.5">
            {q.wordLimitHint && (
              <p className="text-[11px] font-semibold text-amber-800">{q.wordLimitHint}</p>
            )}
            <input
              type="text"
              value={currentAnswer}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
              placeholder="Type your exact answer here..."
              className="w-full min-w-0 min-h-[44px] px-3.5 py-2 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900 focus:bg-white"
            />
          </div>
        )}
      </div>
    );
  };

  const activeReadingSection = test.readingSections[readingSectionIdx];
  const activeListeningPart = test.listeningParts[listeningPartIdx];
  const activeWritingTask = test.writingTasks[writingTaskIdx];
  const activeSpeakingPart = test.speakingParts[speakingPartIdx];

  return (
    <div className="space-y-5">
      {/* Exam Workspace Top Control Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onExit();
              }}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0"
              aria-label={lang === 'ar' ? 'خروج من الاختبار' : 'Exit test'}
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-bold text-sky-900">
                {test.moduleType === 'academic' ? 'IELTS Academic Simulation' : 'IELTS General Training Simulation'}
                {' · '}
                <span className="font-mono-num">{test.levelBandHint}</span>
              </p>
              <h2 className="text-base sm:text-xl font-extrabold text-slate-900 truncate">
                {lang === 'ar' ? test.titleAr : test.titleEn}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-200 font-mono-num"
            >
              <Clock className="w-4 h-4 text-sky-900 shrink-0" />
              <span>{formatTimer(elapsedSeconds)}</span>
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <span className="px-3.5 py-2 min-h-[44px] inline-flex items-center bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 font-mono-num">
              {answeredCount}/{totalObjectiveQuestions}{' '}
              {lang === 'ar' ? 'سؤال مُجاب' : 'Answered'}
            </span>

            <button
              type="button"
              onClick={handleSubmitAndScore}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-extrabold text-white bg-emerald-700 rounded-xl shadow-[0_3px_0_0_#065f46] hover:bg-emerald-600 active:translate-y-px transition-all"
            >
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>{lang === 'ar' ? 'إنهاء وعرض تقرير الدرجة والأخطاء' : 'Submit & View Band Report'}</span>
            </button>
          </div>
        </div>

        {/* 4 Skill Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {(
            [
              {
                key: 'reading',
                icon: BookOpen,
                ar: `القراءة (${test.readingSections.reduce((s, x) => s + x.questions.length, 0)})`,
                en: `Reading (${test.readingSections.reduce((s, x) => s + x.questions.length, 0)})`,
              },
              {
                key: 'listening',
                icon: Headphones,
                ar: `الاستماع (${test.listeningParts.reduce((s, x) => s + x.questions.length, 0)})`,
                en: `Listening (${test.listeningParts.reduce((s, x) => s + x.questions.length, 0)})`,
              },
              {
                key: 'writing',
                icon: PenTool,
                ar: `الكتابة (${test.writingTasks.length})`,
                en: `Writing (${test.writingTasks.length})`,
              },
              {
                key: 'speaking',
                icon: Mic,
                ar: `التحدث (${test.speakingParts.length})`,
                en: `Speaking (${test.speakingParts.length})`,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSkill === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  if (tab.key !== 'listening') stopAudio();
                  setActiveSkill(tab.key);
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 border transition-colors ${
                  active
                    ? 'bg-sky-900 text-white border-sky-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{lang === 'ar' ? tab.ar : tab.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. READING WORKSPACE */}
      {activeSkill === 'reading' && activeReadingSection && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {test.readingSections.map((sec, idx) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setReadingSectionIdx(idx)}
                  className={`min-h-[42px] px-4 py-2 text-xs font-extrabold rounded-xl border transition-colors ${
                    readingSectionIdx === idx
                      ? 'bg-sky-900 text-white border-sky-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Passage {sec.sectionNumber} · {sec.questions.length} Qs
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setHighlightMode((m) => !m)}
              className={`min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors ${
                highlightMode
                  ? 'bg-amber-200 text-amber-950 border-amber-400'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Highlighter className="w-4 h-4 shrink-0" />
              <span>
                {highlightMode
                  ? lang === 'ar'
                    ? 'وضع التظليل مفعّل (اضغط على أي فقرة)'
                    : 'Highlight Mode ON (Click paragraphs)'
                  : lang === 'ar'
                  ? 'تظليل فقرات النص'
                  : 'Highlight Paragraphs'}
              </span>
            </button>
          </div>

          {/* Computer-Delivered Split Screen */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <article
              dir="ltr"
              className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-4 lg:max-h-[72vh] lg:overflow-y-auto"
            >
              <div className="border-b border-slate-200 pb-3 space-y-1">
                <p className="text-xs font-bold text-sky-900 uppercase tracking-wide">
                  Reading Passage {activeReadingSection.sectionNumber} · Recommended{' '}
                  {activeReadingSection.timeRecommendationMinutes} min
                </p>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {activeReadingSection.title}
                </h3>
                {activeReadingSection.subtitle && (
                  <p className="text-xs text-slate-600 italic">{activeReadingSection.subtitle}</p>
                )}
              </div>

              <div className="space-y-4">
                {activeReadingSection.paragraphs.map((para) => {
                  const pKey = `${activeReadingSection.id}_${para.label}`;
                  const isHighlighted = Boolean(highlightedParagraphs[pKey]);
                  return (
                    <div
                      key={para.label}
                      onClick={() => {
                        if (!highlightMode) return;
                        setHighlightedParagraphs((prev) => ({
                          ...prev,
                          [pKey]: !prev[pKey],
                        }));
                      }}
                      className={`rounded-xl p-3.5 transition-colors ${
                        highlightMode ? 'cursor-pointer hover:bg-amber-50' : ''
                      } ${isHighlighted ? 'bg-amber-100/80 ring-1 ring-amber-300' : 'bg-slate-50/60'}`}
                    >
                      <p className="text-sm text-slate-800 leading-relaxed">
                        <strong className="inline-block me-2 px-2 py-0.5 bg-sky-900 text-white rounded text-xs font-mono-num">
                          {para.label}
                        </strong>
                        {para.text}
                      </p>
                    </div>
                  );
                })}
              </div>
            </article>

            <div className="lg:col-span-5 space-y-3 lg:max-h-[72vh] lg:overflow-y-auto">
              {activeReadingSection.questions.map((q, idx) => renderQuestionCard(q, idx))}
            </div>
          </div>
        </div>
      )}

      {/* 2. LISTENING WORKSPACE */}
      {activeSkill === 'listening' && activeListeningPart && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {test.listeningParts.map((part, idx) => (
              <button
                key={part.id}
                type="button"
                onClick={() => {
                  stopAudio();
                  setListeningPartIdx(idx);
                }}
                className={`min-h-[42px] px-4 py-2 text-xs font-extrabold rounded-xl border transition-colors ${
                  listeningPartIdx === idx
                    ? 'bg-sky-900 text-white border-sky-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Part {part.partNumber} · {part.questions.length} Qs
              </button>
            ))}
          </div>

          {/* Audio Player Control Card */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-amber-300">
                  Listening Part {activeListeningPart.partNumber}
                </p>
                <h3 className="text-lg font-extrabold">{activeListeningPart.title}</h3>
                <p className="text-xs text-slate-300">{activeListeningPart.contextNote}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex bg-white/10 p-1 rounded-xl text-xs font-bold">
                  {[0.85, 1.0, 1.15].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setPlaybackRate(rate)}
                      className={`px-2.5 py-1.5 rounded-lg font-mono-num transition-colors ${
                        playbackRate === rate
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>

                {!isPlayingAudio ? (
                  <button
                    type="button"
                    onClick={playListeningPart}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors"
                  >
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>{lang === 'ar' ? 'تشغيل المقطع الصوتي' : 'Play Listening Audio'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopAudio}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition-colors"
                  >
                    <Square className="w-4 h-4 shrink-0" />
                    <span>{lang === 'ar' ? 'إيقاف الصوت' : 'Stop Audio'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Audio Progress Strip */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono-num">
                <span>
                  {isPlayingAudio && currentDialogueIdx >= 0
                    ? `Speaking: ${activeListeningPart.dialogue[currentDialogueIdx]?.speaker} (${
                        currentDialogueIdx + 1
                      }/${activeListeningPart.dialogue.length})`
                    : lang === 'ar'
                    ? 'اضغط تشغيل للاستماع بلكنات مختلفة وحل الأسئلة في نفس الوقت'
                    : 'Press Play to listen with speaker changes and answer below'}
                </span>
                <span>{activeListeningPart.dialogue.length} lines</span>
              </div>
              <div className="h-2 w-full bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{
                    width:
                      isPlayingAudio && currentDialogueIdx >= 0
                        ? `${Math.round(
                            ((currentDialogueIdx + 1) / activeListeningPart.dialogue.length) * 100
                          )}%`
                        : '0%',
                  }}
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowTranscript((s) => !s)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200 hover:text-white"
              >
                {showTranscript ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                <span>
                  {showTranscript
                    ? lang === 'ar'
                      ? 'إخفاء النص الصوتي (وضع الامتحان الحقيقي)'
                      : 'Hide Transcript (Exam Mode)'
                    : lang === 'ar'
                    ? 'عرض النص الصوتي للمذاكرة والمراجعة'
                    : 'Show Audio Transcript (Study Mode)'}
                </span>
              </button>

              {showTranscript && (
                <div
                  dir="ltr"
                  className="mt-3 bg-slate-800/90 border border-slate-700 rounded-xl p-4 space-y-2 max-h-60 overflow-y-auto text-xs"
                >
                  {activeListeningPart.dialogue.map((line, i) => (
                    <p
                      key={i}
                      className={`leading-relaxed ${
                        currentDialogueIdx === i ? 'text-amber-300 font-semibold' : 'text-slate-200'
                      }`}
                    >
                      <strong className="text-white">{line.speaker}:</strong> {line.text}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeListeningPart.questions.map((q, idx) => renderQuestionCard(q, idx))}
          </div>
        </div>
      )}

      {/* 3. WRITING WORKSPACE */}
      {activeSkill === 'writing' && activeWritingTask && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {test.writingTasks.map((task, idx) => (
                <button
                  key={task.taskNumber}
                  type="button"
                  onClick={() => setWritingTaskIdx(idx)}
                  className={`min-h-[42px] px-4 py-2 text-xs font-extrabold rounded-xl border transition-colors ${
                    writingTaskIdx === idx
                      ? 'bg-sky-900 text-white border-sky-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Writing Task {task.taskNumber} ({task.minWords}+ words)
                </button>
              ))}
            </div>

            <span className="text-xs font-semibold text-slate-600 font-mono-num">
              {lang === 'ar' ? 'التصحيح بالذكاء الاصطناعي اليوم:' : 'AI Grading Quota Today:'}{' '}
              {quotaStatus.writingUsedToday}/{quotaStatus.writingLimitToday}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Prompt & Chart */}
            <div className="lg:col-span-5 space-y-4">
              <div dir="ltr" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <p className="text-xs font-bold text-sky-900">
                  Writing Task {activeWritingTask.taskNumber} · Recommended{' '}
                  {activeWritingTask.recommendedMinutes} minutes · Min {activeWritingTask.minWords} words
                </p>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {activeWritingTask.title}
                </h3>
                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {activeWritingTask.prompt}
                </p>

                <button
                  type="button"
                  onClick={() => setShowWritingAid((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900 hover:underline pt-1"
                >
                  {showWritingAid ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  <span>
                    {showWritingAid
                      ? lang === 'ar'
                        ? 'إخفاء خطة الحل وعبارات Band 8'
                        : 'Hide Outline & Band 8 Phrases'
                      : lang === 'ar'
                      ? 'عرض خطة التنظيم وعبارات Band 8 المقترحة'
                      : 'Show Outline & Band 8 Phrase Bank'}
                  </span>
                </button>

                {showWritingAid && (
                  <div className="pt-2 border-t border-slate-100 space-y-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 mb-1">Recommended Structure:</p>
                      <ul className="list-disc ps-5 space-y-1 text-slate-700">
                        {activeWritingTask.modelOutlinePoints.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 mb-1">Band 8 Cohesion Phrases:</p>
                      <ul className="list-disc ps-5 space-y-1 text-sky-900 font-medium">
                        {activeWritingTask.usefulPhrases.map((ph, i) => (
                          <li key={i}>{ph}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {activeWritingTask.chartSpec && (
                <IeltsChartSvg spec={activeWritingTask.chartSpec} />
              )}
            </div>

            {/* Writing Area + AI Examiner Feedback */}
            <div className="lg:col-span-7 space-y-4">
              {(() => {
                const text = essays[activeWritingTask.taskNumber] || '';
                const wc = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;
                const metMin = wc >= activeWritingTask.minWords;
                const aiEval = writingEvaluations[activeWritingTask.taskNumber];
                const isBusy = evaluatingWritingTask === activeWritingTask.taskNumber;

                return (
                  <>
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {lang === 'ar' ? 'مساحة الكتابة الرسمية (بالإنجليزية):' : 'Candidate Response Editor:'}
                        </span>
                        <span
                          className={`text-xs font-extrabold font-mono-num inline-flex items-center gap-1 ${
                            metMin ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {metMin && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>
                            {wc} / {activeWritingTask.minWords}{' '}
                            {lang === 'ar' ? 'كلمة' : 'words'}
                          </span>
                        </span>
                      </div>

                      <textarea
                        dir="ltr"
                        rows={12}
                        value={text}
                        onChange={(e) =>
                          setEssays((prev) => ({
                            ...prev,
                            [activeWritingTask.taskNumber]: e.target.value,
                          }))
                        }
                        placeholder="Write your full Task response here in formal/appropriate English..."
                        className="w-full min-w-0 p-4 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900 focus:bg-white leading-relaxed resize-y"
                      />

                      {writingError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 p-3 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl"
                        >
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span>{writingError}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-[11px] text-slate-500">
                          {lang === 'ar'
                            ? 'يقيّم المصحح الذكي معايير IELTS الأربعة (Task, Cohesion, Vocabulary, Grammar).'
                            : 'AI Examiner scores all 4 IELTS criteria and rewrites weak sentences.'}
                        </p>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={handleEvaluateWriting}
                          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <Sparkles className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {isBusy
                              ? lang === 'ar'
                                ? 'جاري التقييم وإخراج التوجيه...'
                                : 'Grading Essay...'
                              : lang === 'ar'
                              ? 'قيّم كتابتي بالذكاء الاصطناعي (Band Score)'
                              : 'Evaluate Writing with AI Examiner'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {aiEval && (
                      <div className="bg-white border-2 border-emerald-300 rounded-2xl p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                          <div className="flex items-center gap-2">
                            <Award className="w-5 h-5 text-emerald-700 shrink-0" />
                            <h4 className="text-base font-extrabold text-slate-900">
                              {lang === 'ar' ? 'تقييم المصحح المعتمد للكتابة' : 'AI Examiner Scorecard'}
                            </h4>
                          </div>
                          <span className="text-xl font-extrabold text-emerald-700 font-mono-num">
                            Band {aiEval.overallBand.toFixed(1)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                          {[
                            ['Task Response', aiEval.criteria.taskAchievement],
                            ['Cohesion', aiEval.criteria.coherenceCohesion],
                            ['Lexical', aiEval.criteria.lexicalResource],
                            ['Grammar', aiEval.criteria.grammaticalRange],
                          ].map(([lbl, val]) => (
                            <div
                              key={String(lbl)}
                              className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center"
                            >
                              <span className="block text-[11px] text-slate-500 font-semibold">{lbl}</span>
                              <span className="text-base font-extrabold text-slate-900 font-mono-num">
                                {Number(val).toFixed(1)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {aiEval.corrections.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-extrabold text-slate-900">
                              {lang === 'ar' ? 'تصحيح الجمل وإعادة صياغتها لرفع الدرجة:' : 'Sentence Corrections:'}
                            </p>
                            {aiEval.corrections.map((c, i) => (
                              <div
                                key={i}
                                className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-xs"
                              >
                                <p dir="ltr" className="text-rose-700 line-through">
                                  {c.original}
                                </p>
                                <p dir="ltr" className="text-emerald-800 font-bold">
                                  → {c.improved}
                                </p>
                                <p className="text-slate-700">{c.reasonAr}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {aiEval.coachingPlanAr && (
                          <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 text-xs text-sky-950 leading-relaxed">
                            <strong>{lang === 'ar' ? 'نصيحة لرفع المستوى:' : 'Coaching Note:'}</strong>{' '}
                            {aiEval.coachingPlanAr}
                          </div>
                        )}

                        {aiEval.band8ModelExcerpt && (
                          <div dir="ltr" className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-1 text-xs">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              Band 8 Model Paragraph Excerpt
                            </span>
                            <p className="leading-relaxed">{aiEval.band8ModelExcerpt}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* 4. SPEAKING SIMULATOR */}
      {activeSkill === 'speaking' && activeSpeakingPart && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {test.speakingParts.map((part, idx) => (
                <button
                  key={part.partNumber}
                  type="button"
                  onClick={() => {
                    setPrepCountdown(null);
                    setSpeakCountdown(null);
                    setSpeakingPartIdx(idx);
                  }}
                  className={`min-h-[42px] px-4 py-2 text-xs font-extrabold rounded-xl border transition-colors ${
                    speakingPartIdx === idx
                      ? 'bg-sky-900 text-white border-sky-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Part {part.partNumber} · {part.topic}
                </button>
              ))}
            </div>

            <span className="text-xs font-semibold text-slate-600 font-mono-num">
              {lang === 'ar' ? 'تقييم التحدث بالذكاء الاصطناعي اليوم:' : 'Speaking AI Quota Today:'}{' '}
              {quotaStatus.speakingUsedToday}/{quotaStatus.speakingLimitToday}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Examiner Cue Card */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-sky-900">
                    Speaking Part {activeSpeakingPart.partNumber}
                  </p>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {activeSpeakingPart.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    speakSimpleText(activeSpeakingPart.questions.join('. '))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-sky-50 text-sky-900 border border-sky-200 rounded-xl hover:bg-sky-100 shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'استمع للمُمتحِن' : 'Hear Examiner'}</span>
                </button>
              </div>

              <div dir="ltr" className="space-y-2.5">
                {activeSpeakingPart.questions.map((q, i) => (
                  <p key={i} className="text-sm font-bold text-slate-900 leading-relaxed">
                    {i + 1}. {q}
                  </p>
                ))}
                {activeSpeakingPart.cueCardBullets && activeSpeakingPart.cueCardBullets.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-slate-700">You should say:</p>
                    <ul className="list-disc ps-5 text-xs sm:text-sm text-slate-800 space-y-1">
                      {activeSpeakingPart.cueCardBullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Prep & Speak Timers */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800">
                  <span>
                    {prepCountdown !== null
                      ? `${lang === 'ar' ? 'وقت التحضير:' : 'Prep:'} ${prepCountdown}s`
                      : speakCountdown !== null
                      ? `${lang === 'ar' ? 'تحدث الآن:' : 'Speak:'} ${speakCountdown}s`
                      : lang === 'ar'
                      ? 'مؤقت الامتحان الرسمي للتحدث'
                      : 'Official Speaking Timer'}
                  </span>
                  <div className="flex items-center gap-2">
                    {activeSpeakingPart.prepSeconds && (
                      <button
                        type="button"
                        onClick={() => {
                          setSpeakCountdown(null);
                          setPrepCountdown(activeSpeakingPart.prepSeconds || 60);
                        }}
                        className="px-3 py-1.5 text-xs font-bold bg-amber-100 text-amber-950 rounded-lg hover:bg-amber-200"
                      >
                        {lang === 'ar'
                          ? `تحضير ${activeSpeakingPart.prepSeconds}ث`
                          : `Prep ${activeSpeakingPart.prepSeconds}s`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPrepCountdown(null);
                        setSpeakCountdown(activeSpeakingPart.speakSeconds || 120);
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-sky-900 text-white rounded-lg hover:bg-sky-800"
                    >
                      {lang === 'ar'
                        ? `تحدث ${activeSpeakingPart.speakSeconds}ث`
                        : `Speak ${activeSpeakingPart.speakSeconds}s`}
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 leading-relaxed">
                <strong>{lang === 'ar' ? 'توجيه Band 8:' : 'Band 8 Tip:'}</strong>{' '}
                {activeSpeakingPart.band8TipAr}
              </div>
            </div>

            {/* Mic Capture + Transcript + AI Evaluation */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-slate-800">
                    {lang === 'ar'
                      ? 'سجّل صوتك بالمايك أو اكتب نص إجابتك لتقييمها:'
                      : 'Speak into microphone or type/edit your transcript:'}
                  </span>

                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold rounded-xl transition-colors ${
                      isRecording
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'bg-emerald-700 text-white hover:bg-emerald-600'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <MicOff className="w-4 h-4 shrink-0" />
                        <span>{lang === 'ar' ? 'إيقاف المايك' : 'Stop Microphone'}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 shrink-0" />
                        <span>{lang === 'ar' ? 'ابدأ التسجيل بالمايك' : 'Start Mic Recording'}</span>
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  dir="ltr"
                  rows={7}
                  value={speakingTranscript}
                  onChange={(e) => setSpeakingTranscript(e.target.value)}
                  placeholder="Your spoken answer appears here automatically when speaking, or you can type/paste your answer directly..."
                  className="w-full min-w-0 p-4 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-900 focus:bg-white leading-relaxed resize-y"
                />

                {speakingError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{speakingError}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={evaluatingSpeaking}
                    onClick={handleEvaluateSpeaking}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-sky-900 rounded-xl hover:bg-sky-800 transition-colors disabled:opacity-60"
                  >
                    {evaluatingSpeaking ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {evaluatingSpeaking
                        ? lang === 'ar'
                          ? 'جاري تقييم التحدث...'
                          : 'Evaluating Speaking...'
                        : lang === 'ar'
                        ? 'قيّم تحدثي بالذكاء الاصطناعي (Band Score)'
                        : 'Evaluate Speaking with AI Examiner'}
                    </span>
                  </button>
                </div>
              </div>

              {speakingEvaluation && (
                <div className="bg-white border-2 border-emerald-300 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <Award className="w-5 h-5 text-emerald-700 shrink-0" />
                      <span>{lang === 'ar' ? 'تقييم المحادثة (Speaking AI)' : 'Speaking AI Evaluation'}</span>
                    </h4>
                    <span className="text-xl font-extrabold text-emerald-700 font-mono-num">
                      Band {speakingEvaluation.overallBand.toFixed(1)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {[
                      ['Fluency', speakingEvaluation.criteria.fluencyCoherence],
                      ['Lexical', speakingEvaluation.criteria.lexicalResource],
                      ['Grammar', speakingEvaluation.criteria.grammaticalRange],
                      ['Clarity', speakingEvaluation.criteria.pronunciationClarity],
                    ].map(([lbl, val]) => (
                      <div
                        key={String(lbl)}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center"
                      >
                        <span className="block text-[11px] text-slate-500 font-semibold">{lbl}</span>
                        <span className="text-base font-extrabold text-slate-900 font-mono-num">
                          {Number(val).toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {speakingEvaluation.phraseUpgrades.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-extrabold text-slate-900">
                        {lang === 'ar' ? 'ترقية تعبيراتك لمستوى Band 8:' : 'Band 8 Phrase Upgrades:'}
                      </p>
                      {speakingEvaluation.phraseUpgrades.map((up, i) => (
                        <div
                          key={i}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-xs"
                        >
                          <p dir="ltr" className="text-slate-600">
                            Said: <em>{up.said}</em>
                          </p>
                          <p dir="ltr" className="text-emerald-800 font-bold">
                            Band 8: {up.band8Alternative}
                          </p>
                          <p className="text-slate-700">{up.noteAr}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {speakingEvaluation.coachingPlanAr && (
                    <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 text-xs text-sky-950 leading-relaxed">
                      <strong>{lang === 'ar' ? 'توجيه المُمتحن:' : 'Coach Tip:'}</strong>{' '}
                      {speakingEvaluation.coachingPlanAr}
                    </div>
                  )}

                  {speakingEvaluation.sampleBand8Response && (
                    <div dir="ltr" className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-1 text-xs">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Band 8 Sample Spoken Answer
                      </span>
                      <p className="leading-relaxed">{speakingEvaluation.sampleBand8Response}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
