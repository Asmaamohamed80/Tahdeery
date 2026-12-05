import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface Req {
  method?: string;
  body?: Record<string, unknown>;
}

interface Res {
  status: (code: number) => { json: (data: unknown) => void };
}

function roundHalfBand(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 5.5;
  const clamped = Math.max(0, Math.min(9, n));
  return Math.round(clamped * 2) / 2;
}

function formatError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'الذكاء الاصطناعي عليه ضغط مؤقت الآن، يرجى المحاولة بعد ثوانٍ.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'تم تجاوز حد الطلبات المؤقت، يرجى الانتظار لحظة ثم المحاولة مجدداً.',
    };
  }
  return { status: 500, message: raw || 'Failed to evaluate writing response.' };
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body ?? {};
    const moduleType = body.moduleType === 'general' ? 'general' : 'academic';
    const taskNumber = body.taskNumber === 1 ? 1 : 2;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2500) : '';
    const essay = typeof body.essay === 'string' ? body.essay.trim().slice(0, 8000) : '';
    const minWords = typeof body.minWords === 'number' ? body.minWords : taskNumber === 1 ? 150 : 250;

    if (!prompt || essay.length < 30) {
      return res.status(400).json({
        error: 'يرجى كتابة إجابتك أولاً (30 حرفاً على الأقل) ليتمكن المصحح من تقييمها.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'خدمة التقييم بالذكاء الاصطناعي غير مفعّلة على السيرفر حالياً (GEMINI_API_KEY).',
      });
    }

    const wordCount = essay.split(/\s+/).filter(Boolean).length;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const evalPrompt = `You are a strict, certified IELTS Senior Writing Examiner.
Evaluate the student's IELTS ${moduleType === 'academic' ? 'Academic' : 'General Training'} Writing Task ${taskNumber} essay against official IELTS Band Descriptors (0.0 to 9.0 in 0.5 steps).

Task Prompt:
"${prompt}"

Minimum Word Requirement: ${minWords} words
Student Word Count: ${wordCount} words
Student Essay:
"""
${essay}
"""

Scoring rules:
- Grade fairly and realistically (do NOT inflate scores; penalize under-length essays, missing overview in Task 1, or off-topic paragraphs).
- Return all 4 IELTS criteria scores in 0.5 increments.
- Provide specific Strengths in clear English.
- Provide 2-4 exact sentence Corrections (quote "original" verbatim from the essay, write "improved" Band 8 version, and explain "reasonAr" clearly in Arabic).
- Provide "coachingPlanAr" in warm, practical Arabic coaching the student on how to jump +1.0 Band.
- Provide "band8ModelExcerpt": a concise 3-4 sentence Band 8 model paragraph showing ideal tone and cohesion for this exact prompt.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        overallBand: { type: Type.NUMBER },
        criteria: {
          type: Type.OBJECT,
          properties: {
            taskAchievement: { type: Type.NUMBER },
            coherenceCohesion: { type: Type.NUMBER },
            lexicalResource: { type: Type.NUMBER },
            grammaticalRange: { type: Type.NUMBER },
          },
          required: ['taskAchievement', 'coherenceCohesion', 'lexicalResource', 'grammaticalRange'],
        },
        wordCountAssessment: { type: Type.STRING },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        corrections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              original: { type: Type.STRING },
              improved: { type: Type.STRING },
              reasonAr: { type: Type.STRING },
            },
            required: ['original', 'improved', 'reasonAr'],
          },
        },
        coachingPlanAr: { type: Type.STRING },
        band8ModelExcerpt: { type: Type.STRING },
      },
      required: [
        'overallBand',
        'criteria',
        'wordCountAssessment',
        'strengths',
        'corrections',
        'coachingPlanAr',
        'band8ModelExcerpt',
      ],
    };

    const attempts: Array<{ model: string; delayMs: number; useLowThinking: boolean }> = [
      { model: 'gemini-4-hydrogen', delayMs: 0, useLowThinking: true },
      { model: 'gemini-3.1-flash-lite', delayMs: 600, useLowThinking: false },
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | undefined;
    let lastError: unknown;

    for (const step of attempts) {
      if (step.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      try {
        response = await ai.models.generateContent({
          model: step.model,
          contents: evalPrompt,
          config: {
            ...(step.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err || '');
        const transient =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('404') ||
          msg.includes('NOT_FOUND');
        if (!transient) throw err;
      }
    }

    if (!response) throw lastError;

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      overallBand?: number;
      criteria?: {
        taskAchievement?: number;
        coherenceCohesion?: number;
        lexicalResource?: number;
        grammaticalRange?: number;
      };
      wordCountAssessment?: string;
      strengths?: string[];
      corrections?: Array<{ original?: string; improved?: string; reasonAr?: string }>;
      coachingPlanAr?: string;
      band8ModelExcerpt?: string;
    };

    const c = parsed.criteria || {};
    const ta = roundHalfBand(c.taskAchievement);
    const cc = roundHalfBand(c.coherenceCohesion);
    const lr = roundHalfBand(c.lexicalResource);
    const gr = roundHalfBand(c.grammaticalRange);
    const computedOverall = roundHalfBand((ta + cc + lr + gr) / 4);

    return res.status(200).json({
      overallBand: parsed.overallBand ? roundHalfBand(parsed.overallBand) : computedOverall,
      criteria: {
        taskAchievement: ta,
        coherenceCohesion: cc,
        lexicalResource: lr,
        grammaticalRange: gr,
      },
      wordCountAssessment:
        String(parsed.wordCountAssessment || '').trim() ||
        `${wordCount} / ${minWords} words`,
      strengths: (Array.isArray(parsed.strengths) ? parsed.strengths : [])
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .slice(0, 5),
      corrections: (Array.isArray(parsed.corrections) ? parsed.corrections : [])
        .map((item) => ({
          original: String(item.original || '').trim(),
          improved: String(item.improved || '').trim(),
          reasonAr: String(item.reasonAr || '').trim(),
        }))
        .filter((item) => item.original && item.improved)
        .slice(0, 5),
      coachingPlanAr: String(parsed.coachingPlanAr || '').trim(),
      band8ModelExcerpt: String(parsed.band8ModelExcerpt || '').trim(),
    });
  } catch (error) {
    console.error('Vercel AI ielts-evaluate-writing error:', error);
    const friendly = formatError(error);
    return res.status(friendly.status).json({ error: friendly.message });
  }
}
