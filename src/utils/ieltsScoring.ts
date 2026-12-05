import type {
  IeltsAttemptReport,
  IeltsMistakeRecord,
  IeltsQuestionType,
  IeltsSpeakingAiEvaluation,
  IeltsTest,
  IeltsWritingAiEvaluation,
} from '../types';

export function normalizeIeltsAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]+$/g, '');
}

export function isIeltsAnswerCorrect(studentRaw: string, acceptedAnswers: string[]): boolean {
  const norm = normalizeIeltsAnswer(studentRaw);
  if (!norm) return false;
  return acceptedAnswers.some((ans) => {
    const target = normalizeIeltsAnswer(ans);
    if (norm === target) return true;
    // Allow matching single letter prefix like "B" against "B. Option text"
    const letterMatch = target.match(/^([a-z]|i{1,4}|iv|v)\.\s/i);
    if (letterMatch && norm === letterMatch[1].toLowerCase()) {
      return true;
    }
    const studentLetter = norm.match(/^([a-z]|i{1,4}|iv|v)\.\s/i);
    if (studentLetter && target === studentLetter[1].toLowerCase()) {
      return true;
    }
    return false;
  });
}

export function roundToHalfBand(raw: number): number {
  const clamped = Math.max(0, Math.min(9, raw));
  return Math.round(clamped * 2) / 2;
}

/**
 * Converts scaled accuracy from a section (even when tests have 16–20 focused items instead of 40)
 * onto the official 40-question IELTS Academic/General Band conversion curve.
 */
export function scoreToIeltsBand(correct: number, total: number, isAcademicReading = true): number {
  if (total <= 0) return 0;
  const scaled40 = Math.round((correct / total) * 40);
  if (isAcademicReading) {
    if (scaled40 >= 39) return 9.0;
    if (scaled40 >= 37) return 8.5;
    if (scaled40 >= 35) return 8.0;
    if (scaled40 >= 33) return 7.5;
    if (scaled40 >= 30) return 7.0;
    if (scaled40 >= 27) return 6.5;
    if (scaled40 >= 23) return 6.0;
    if (scaled40 >= 19) return 5.5;
    if (scaled40 >= 15) return 5.0;
    if (scaled40 >= 13) return 4.5;
    if (scaled40 >= 10) return 4.0;
    if (scaled40 >= 6) return 3.5;
    return scaled40 > 0 ? 3.0 : 0;
  }
  // General Reading / Listening scale
  if (scaled40 >= 39) return 9.0;
  if (scaled40 >= 37) return 8.5;
  if (scaled40 >= 35) return 8.0;
  if (scaled40 >= 32) return 7.5;
  if (scaled40 >= 30) return 7.0;
  if (scaled40 >= 26) return 6.5;
  if (scaled40 >= 23) return 6.0;
  if (scaled40 >= 18) return 5.5;
  if (scaled40 >= 16) return 5.0;
  if (scaled40 >= 13) return 4.5;
  if (scaled40 >= 10) return 4.0;
  if (scaled40 >= 6) return 3.5;
  return scaled40 > 0 ? 3.0 : 0;
}

const QUESTION_TYPE_LABELS: Record<IeltsQuestionType, { ar: string; en: string }> = {
  tfng: { ar: 'صح / خطأ / غير مذكور (T/F/NG)', en: 'True / False / Not Given' },
  ynng: { ar: 'موافق / غير موافق / غير مذكور (Y/N/NG)', en: 'Yes / No / Not Given' },
  matching: { ar: 'تطابق العناوين والفقرات (Matching)', en: 'Matching Headings & Features' },
  gap_fill: { ar: 'أكمل الفراغ من النص/الاستماع (Gap-Fill)', en: 'Summary & Form Gap-Fill' },
  mcq: { ar: 'الاختيار من متعدد (MCQ)', en: 'Multiple Choice' },
};

export function getQuestionTypeLabel(qt: IeltsQuestionType, lang: 'ar' | 'en'): string {
  return QUESTION_TYPE_LABELS[qt]?.[lang] || qt;
}

export function computeIeltsReport(params: {
  test: IeltsTest;
  answers: Record<string, string>;
  writingEvaluations?: Record<number, IeltsWritingAiEvaluation>;
  speakingEvaluation?: IeltsSpeakingAiEvaluation | null;
}): IeltsAttemptReport {
  const { test, answers, writingEvaluations, speakingEvaluation } = params;
  const reviewItems: IeltsMistakeRecord[] = [];
  const typeCounters: Record<IeltsQuestionType, { correct: number; total: number }> = {
    tfng: { correct: 0, total: 0 },
    ynng: { correct: 0, total: 0 },
    matching: { correct: 0, total: 0 },
    gap_fill: { correct: 0, total: 0 },
    mcq: { correct: 0, total: 0 },
  };

  let readingCorrect = 0;
  let readingTotal = 0;
  for (const sec of test.readingSections) {
    for (const q of sec.questions) {
      readingTotal += 1;
      const rawAns = answers[q.id] || '';
      const ok = isIeltsAnswerCorrect(rawAns, q.acceptedAnswers);
      if (ok) readingCorrect += 1;
      typeCounters[q.questionType].total += 1;
      if (ok) typeCounters[q.questionType].correct += 1;
      reviewItems.push({
        questionId: q.id,
        sectionSkill: 'reading',
        sectionTitle: sec.title,
        questionType: q.questionType,
        prompt: q.prompt,
        studentAnswer: rawAns.trim() || '(بدون إجابة / Skipped)',
        correctAnswer: q.acceptedAnswers[0] || '',
        isCorrect: ok,
        evidenceQuote: q.evidenceQuote,
        explanationAr: q.explanationAr,
        explanationEn: q.explanationEn,
        strategyTipAr: q.strategyTipAr,
      });
    }
  }

  let listeningCorrect = 0;
  let listeningTotal = 0;
  for (const part of test.listeningParts) {
    for (const q of part.questions) {
      listeningTotal += 1;
      const rawAns = answers[q.id] || '';
      const ok = isIeltsAnswerCorrect(rawAns, q.acceptedAnswers);
      if (ok) listeningCorrect += 1;
      typeCounters[q.questionType].total += 1;
      if (ok) typeCounters[q.questionType].correct += 1;
      reviewItems.push({
        questionId: q.id,
        sectionSkill: 'listening',
        sectionTitle: part.title,
        questionType: q.questionType,
        prompt: q.prompt,
        studentAnswer: rawAns.trim() || '(بدون إجابة / Skipped)',
        correctAnswer: q.acceptedAnswers[0] || '',
        isCorrect: ok,
        evidenceQuote: q.evidenceQuote,
        explanationAr: q.explanationAr,
        explanationEn: q.explanationEn,
        strategyTipAr: q.strategyTipAr,
      });
    }
  }

  const readingBand =
    readingTotal > 0
      ? scoreToIeltsBand(readingCorrect, readingTotal, test.moduleType === 'academic')
      : null;
  const listeningBand =
    listeningTotal > 0 ? scoreToIeltsBand(listeningCorrect, listeningTotal, false) : null;

  // Task 2 carries 2x weight in real IELTS Writing!
  let writingBand: number | null = null;
  const eval1 = writingEvaluations?.[1];
  const eval2 = writingEvaluations?.[2];
  if (eval1 && eval2) {
    writingBand = roundToHalfBand((eval1.overallBand + eval2.overallBand * 2) / 3);
  } else if (eval2) {
    writingBand = roundToHalfBand(eval2.overallBand);
  } else if (eval1) {
    writingBand = roundToHalfBand(eval1.overallBand);
  }

  const speakingBand = speakingEvaluation ? roundToHalfBand(speakingEvaluation.overallBand) : null;

  const activeBands = [readingBand, listeningBand, writingBand, speakingBand].filter(
    (b): b is number => typeof b === 'number' && b > 0
  );
  const overallBand =
    activeBands.length > 0
      ? roundToHalfBand(activeBands.reduce((a, b) => a + b, 0) / activeBands.length)
      : 0;

  const skillBreakdown = (Object.keys(typeCounters) as IeltsQuestionType[])
    .filter((qt) => typeCounters[qt].total > 0)
    .map((qt) => {
      const { correct, total } = typeCounters[qt];
      return {
        questionType: qt,
        correct,
        total,
        accuracyPct: Math.round((correct / total) * 100),
      };
    })
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  const studyPlanAr: string[] = [];
  const studyPlanEn: string[] = [];

  for (const item of skillBreakdown.filter((s) => s.accuracyPct < 75).slice(0, 3)) {
    if (item.questionType === 'tfng') {
      studyPlanAr.push(
        `دقة أسئلة (True/False/Not Given) لديك ${item.accuracyPct}%: درّب نفسك عبر وحدة التدريب المركّز على عدم الخلط بين المعلومة غير المذكورة والمعلومة المتعارضة.`
      );
      studyPlanEn.push(
        `Your True/False/Not Given accuracy is ${item.accuracyPct}%: complete the T/F/NG Mastery drill to separate contradictions from unstated claims.`
      );
    } else if (item.questionType === 'matching') {
      studyPlanAr.push(
        `دقة أسئلة تطابق العناوين والفقرات ${item.accuracyPct}%: ركّز على قراءة الجملة الأولى والأخيرة في كل فقرة والتقاط كلمات التباين قبل النظر للخيارات.`
      );
      studyPlanEn.push(
        `Matching Headings accuracy is ${item.accuracyPct}%: skim the opening/closing sentences for topic shifts before scanning options.`
      );
    } else if (item.questionType === 'gap_fill') {
      studyPlanAr.push(
        `دقة أسئلة إكمال الفراغ ${item.accuracyPct}%: راجع حد الكلمات المطلوب (مثلاً كلمتان كحد أقصى) وتأكد من نوع الكلمة (اسم/فعل/رقم) ومن التصحيح الذاتي في الاستماع.`
      );
      studyPlanEn.push(
        `Gap-Fill accuracy is ${item.accuracyPct}%: check strict word limits and listen for mid-sentence speaker self-corrections.`
      );
    } else if (item.questionType === 'ynng') {
      studyPlanAr.push(
        `دقة أسئلة رأي الكاتب (Y/N/NG) ${item.accuracyPct}%: ميّز بين آراء الباحثين المقتبسة ورأي الكاتب الحقيقي بعد كلمات التباين.`
      );
      studyPlanEn.push(
        `Yes/No/Not Given accuracy is ${item.accuracyPct}%: separate cited third-party claims from the author's stance.`
      );
    } else {
      studyPlanAr.push(
        `دقة أسئلة الاختيار من متعدد ${item.accuracyPct}%: استبعد الإجابات التي تحتوي على كلمات مبالغة (always / never) وقارن إعادة الصياغة في النص.`
      );
      studyPlanEn.push(
        `Multiple Choice accuracy is ${item.accuracyPct}%: eliminate extreme distractors and match paraphrased meaning.`
      );
    }
  }

  if (studyPlanAr.length === 0) {
    studyPlanAr.push(
      'أداء ممتاز ومتوازن في جميع أنواع الأسئلة! انتقل إلى الاختبار التالي مع تفعيل المؤقت الكامل (Exam Mode) للحفاظ على السرعة.'
    );
    studyPlanEn.push(
      'Strong, balanced accuracy across all question types! Move to the next mock test with strict timing enabled.'
    );
  }

  if (readingBand !== null && listeningBand !== null && Math.abs(readingBand - listeningBand) >= 1.0) {
    if (readingBand < listeningBand) {
      studyPlanAr.push(
        `مستواك في الاستماع (${listeningBand.toFixed(1)}) أعلى من القراءة (${readingBand.toFixed(1)}) — خصّص 20 دقيقة يومياً لتدريبات القراءة السريعة والـ Skimming.`
      );
      studyPlanEn.push(
        `Listening (${listeningBand.toFixed(1)}) currently leads Reading (${readingBand.toFixed(1)}) — practice 20 minutes of timed skimming daily.`
      );
    } else {
      studyPlanAr.push(
        `مستواك في القراءة (${readingBand.toFixed(1)}) أعلى من الاستماع (${listeningBand.toFixed(1)}) — ركّز على تدريب الفخاخ الصوتية ومتابعة التهجئة والأرقام.`
      );
      studyPlanEn.push(
        `Reading (${readingBand.toFixed(1)}) currently leads Listening (${listeningBand.toFixed(1)}) — focus on distractor and spelling drills.`
      );
    }
  }

  return {
    id: `ielts_rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    testId: test.id,
    testTitleEn: test.titleEn,
    testTitleAr: test.titleAr,
    moduleType: test.moduleType,
    completedAtIso: new Date().toISOString(),
    overallBand,
    readingBand,
    listeningBand,
    writingBand,
    speakingBand,
    readingCorrect,
    readingTotal,
    listeningCorrect,
    listeningTotal,
    skillBreakdown,
    reviewItems,
    studyPlanAr,
    studyPlanEn,
    writingEvaluations,
    speakingEvaluation,
  };
}
