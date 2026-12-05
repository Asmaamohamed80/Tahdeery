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
  return { status: 500, message: raw || 'Failed to evaluate speaking transcript.' };
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body ?? {};
    const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 500) : '';
    const promptQuestions = Array.isArray(body.questions)
      ? body.questions.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 10)
      : [];
    const transcript =
      typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 7000) : '';

    if (transcript.length < 25) {
      return res.status(400).json({
        error: 'يرجى تسجيل إجابتك بالمايك أو كتابة نص المحادثة (25 حرفاً على الأقل) قبل التقييم.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'خدمة تقييم التحدث بالذكاء الاصطناعي غير مفعّلة على السيرفر حالياً (GEMINI_API_KEY).',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const evalPrompt = `You are a certified IELTS Speaking Examiner.
Assess the candidate's spoken transcript based on the official IELTS Speaking Band Descriptors (0.0 to 9.0 in 0.5 steps). Note that transcription came from browser speech-to-text or candidate input, so judge "pronunciationClarity" generously as intelligibility/word choice clarity unless awkward phrasing suggests mispronunciation.

Topic: ${topic || 'IELTS Speaking Part 1-3'}
Examiner Questions:
${promptQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Candidate Transcript:
"""
${transcript}
"""

Return JSON:
- overallBand (0.0-9.0 in 0.5 steps)
- criteria: fluencyCoherence, lexicalResource, grammaticalRange, pronunciationClarity (each 0.0-9.0 in 0.5 steps)
- strengths: 2-4 concise English strengths
- phraseUpgrades: 2-4 spoken phrase upgrades ({ said, band8Alternative, noteAr } where noteAr explains in Arabic why the Band 8 expression scores higher)
- coachingPlanAr: practical Arabic advice to boost Band score
- sampleBand8Response: a natural 4-5 sentence Band 8 sample response addressing the main prompt.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        overallBand: { type: Type.NUMBER },
        criteria: {
          type: Type.OBJECT,
          properties: {
            fluencyCoherence: { type: Type.NUMBER },
            lexicalResource: { type: Type.NUMBER },
            grammaticalRange: { type: Type.NUMBER },
            pronunciationClarity: { type: Type.NUMBER },
          },
          required: [
            'fluencyCoherence',
            'lexicalResource',
            'grammaticalRange',
            'pronunciationClarity',
          ],
        },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        phraseUpgrades: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              said: { type: Type.STRING },
              band8Alternative: { type: Type.STRING },
              noteAr: { type: Type.STRING },
            },
            required: ['said', 'band8Alternative', 'noteAr'],
          },
        },
        coachingPlanAr: { type: Type.STRING },
        sampleBand8Response: { type: Type.STRING },
      },
      required: [
        'overallBand',
        'criteria',
        'strengths',
        'phraseUpgrades',
        'coachingPlanAr',
        'sampleBand8Response',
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
        fluencyCoherence?: number;
        lexicalResource?: number;
        grammaticalRange?: number;
        pronunciationClarity?: number;
      };
      strengths?: string[];
      phraseUpgrades?: Array<{ said?: string; band8Alternative?: string; noteAr?: string }>;
      coachingPlanAr?: string;
      sampleBand8Response?: string;
    };

    const c = parsed.criteria || {};
    const fc = roundHalfBand(c.fluencyCoherence);
    const lr = roundHalfBand(c.lexicalResource);
    const gr = roundHalfBand(c.grammaticalRange);
    const pc = roundHalfBand(c.pronunciationClarity);
    const computedOverall = roundHalfBand((fc + lr + gr + pc) / 4);

    return res.status(200).json({
      overallBand: parsed.overallBand ? roundHalfBand(parsed.overallBand) : computedOverall,
      criteria: {
        fluencyCoherence: fc,
        lexicalResource: lr,
        grammaticalRange: gr,
        pronunciationClarity: pc,
      },
      strengths: (Array.isArray(parsed.strengths) ? parsed.strengths : [])
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .slice(0, 5),
      phraseUpgrades: (Array.isArray(parsed.phraseUpgrades) ? parsed.phraseUpgrades : [])
        .map((item) => ({
          said: String(item.said || '').trim(),
          band8Alternative: String(item.band8Alternative || '').trim(),
          noteAr: String(item.noteAr || '').trim(),
        }))
        .filter((item) => item.said && item.band8Alternative)
        .slice(0, 5),
      coachingPlanAr: String(parsed.coachingPlanAr || '').trim(),
      sampleBand8Response: String(parsed.sampleBand8Response || '').trim(),
    });
  } catch (error) {
    console.error('Vercel AI ielts-evaluate-speaking error:', error);
    const friendly = formatError(error);
    return res.status(friendly.status).json({ error: friendly.message });
  }
}
