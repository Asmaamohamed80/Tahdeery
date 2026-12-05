import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const ADMIN_EMAIL = 'lailafarag210@gmail.com';

interface Req {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown>;
}

interface Res {
  status: (code: number) => { json: (data: unknown) => void };
}

function getFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: string };
      if (parsed.apiKey) return parsed.apiKey;
    }
  } catch {
    // Fallback below
  }
  return process.env.VITE_FIREBASE_API_KEY || null;
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const rawAuth = req.headers?.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return res.status(401).json({ error: 'Admin sign-in token required.' });
    }

    const fbApiKey = getFirebaseApiKey();
    if (!fbApiKey) {
      return res.status(500).json({ error: 'Firebase configuration missing on server.' });
    }

    const verifyResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${fbApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyResp.ok) {
      return res.status(401).json({ error: 'Invalid authentication token.' });
    }

    const verifyData = (await verifyResp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const account = verifyData.users?.[0];
    if (!account || !account.emailVerified || account.email !== ADMIN_EMAIL) {
      return res.status(403).json({ error: 'Admin privileges required to generate tests.' });
    }

    const body = req.body ?? {};
    const moduleType = body.moduleType === 'general' ? 'general' : 'academic';
    const topicTheme =
      typeof body.topicTheme === 'string' && body.topicTheme.trim()
        ? body.topicTheme.trim().slice(0, 160)
        : moduleType === 'academic'
        ? 'Sustainable Urban Water Management & Cognitive Ergonomics'
        : 'Workplace Flexible Hours & Community Library Membership';
    const testNumber =
      typeof body.testNumber === 'number' && body.testNumber > 0
        ? Math.round(body.testNumber)
        : 7;
    const priceEgp =
      typeof body.priceEgp === 'number' && body.priceEgp >= 0 ? Math.round(body.priceEgp) : 60;

    const aiKey = process.env.GEMINI_API_KEY;
    if (!aiKey || aiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const ai = new GoogleGenAI({
      apiKey: aiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const genPrompt = `You are a Principal IELTS Assessment Author creating a 100% ORIGINAL, non-copyrighted ${
      moduleType === 'academic' ? 'IELTS Academic' : 'IELTS General Training'
    } Full Practice Simulation Test on theme: "${topicTheme}".

CRITICAL ORIGINALITY & QUALITY RULES:
- Write 100% fresh prose, statistics, names, and dialogues—never reproduce published Cambridge or British Council texts.
- Generate 2 rich Reading sections (each with 3-4 lettered paragraphs A-D, ~280-360 words total per passage, and 5 varied IELTS questions: tfng, ynng, matching, gap_fill, mcq). Total 10 Reading questions.
- Generate 2 Listening parts (Part 1 everyday dialogue with distractor/self-correction traps; Part 3/4 academic or workplace monologue/discussion with 6-10 dialogue lines and 5 varied questions each). Total 10 Listening questions.
- Every single Reading & Listening question MUST include:
  * "acceptedAnswers": array of accepted normalized strings (e.g., ["TRUE"], ["NOT GIVEN"], or exact gap words)
  * "evidenceQuote": exact verbatim sentence from the passage/dialogue proving the answer
  * "explanationAr": clear Egyptian/Modern Arabic explanation telling the student WHY the answer is right and why the distractor is wrong
  * "explanationEn": crisp English coaching explanation
  * "strategyTipAr": 1 practical Arabic exam tip
- Generate 2 Writing tasks:
  * Task 1 (${moduleType === 'academic' ? 'Data chart summary with structured chartSpec bar/line data' : 'Formal/semi-formal letter with 3 bullet instructions'})
  * Task 2 (Opinion/Discussion/Advantage-Disadvantage essay, minWords 250)
- Generate 3 Speaking parts (Part 1 interview questions, Part 2 Cue Card with 4 bullets + 60s prep + 120s speak, Part 3 abstract discussion questions) with Arabic Band 8 coaching tips.`;

    const questionSchema = {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING },
        questionType: { type: Type.STRING, enum: ['mcq', 'tfng', 'ynng', 'gap_fill', 'matching'] },
        prompt: { type: Type.STRING },
        options: { type: Type.ARRAY, items: { type: Type.STRING } },
        acceptedAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
        wordLimitHint: { type: Type.STRING },
        evidenceQuote: { type: Type.STRING },
        explanationAr: { type: Type.STRING },
        explanationEn: { type: Type.STRING },
        strategyTipAr: { type: Type.STRING },
      },
      required: [
        'id',
        'questionType',
        'prompt',
        'acceptedAnswers',
        'evidenceQuote',
        'explanationAr',
        'explanationEn',
      ],
    };

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        titleEn: { type: Type.STRING },
        titleAr: { type: Type.STRING },
        levelBandHint: { type: Type.STRING },
        summaryEn: { type: Type.STRING },
        summaryAr: { type: Type.STRING },
        readingSections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              sectionNumber: { type: Type.INTEGER },
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              timeRecommendationMinutes: { type: Type.INTEGER },
              paragraphs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    text: { type: Type.STRING },
                  },
                  required: ['label', 'text'],
                },
              },
              questions: { type: Type.ARRAY, items: questionSchema },
            },
            required: [
              'id',
              'sectionNumber',
              'title',
              'timeRecommendationMinutes',
              'paragraphs',
              'questions',
            ],
          },
        },
        listeningParts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              partNumber: { type: Type.INTEGER },
              title: { type: Type.STRING },
              contextNote: { type: Type.STRING },
              dialogue: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    speaker: { type: Type.STRING },
                    text: { type: Type.STRING },
                    accent: { type: Type.STRING, enum: ['en-GB', 'en-US', 'en-AU'] },
                  },
                  required: ['speaker', 'text'],
                },
              },
              questions: { type: Type.ARRAY, items: questionSchema },
            },
            required: ['id', 'partNumber', 'title', 'contextNote', 'dialogue', 'questions'],
          },
        },
        writingTasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              taskNumber: { type: Type.INTEGER },
              title: { type: Type.STRING },
              prompt: { type: Type.STRING },
              minWords: { type: Type.INTEGER },
              recommendedMinutes: { type: Type.INTEGER },
              chartSpec: {
                type: Type.OBJECT,
                properties: {
                  chartType: { type: Type.STRING, enum: ['line', 'bar', 'table'] },
                  title: { type: Type.STRING },
                  unitLabel: { type: Type.STRING },
                  categories: { type: Type.ARRAY, items: { type: Type.STRING } },
                  series: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        color: { type: Type.STRING },
                        values: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                      },
                      required: ['name', 'color', 'values'],
                    },
                  },
                },
                required: ['chartType', 'title', 'unitLabel', 'categories', 'series'],
              },
              modelOutlinePoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              usefulPhrases: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'taskNumber',
              'title',
              'prompt',
              'minWords',
              'recommendedMinutes',
              'modelOutlinePoints',
              'usefulPhrases',
            ],
          },
        },
        speakingParts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              partNumber: { type: Type.INTEGER },
              title: { type: Type.STRING },
              topic: { type: Type.STRING },
              prepSeconds: { type: Type.INTEGER },
              speakSeconds: { type: Type.INTEGER },
              questions: { type: Type.ARRAY, items: { type: Type.STRING } },
              cueCardBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
              band8TipAr: { type: Type.STRING },
            },
            required: ['partNumber', 'title', 'topic', 'speakSeconds', 'questions', 'band8TipAr'],
          },
        },
      },
      required: [
        'titleEn',
        'titleAr',
        'levelBandHint',
        'summaryEn',
        'summaryAr',
        'readingSections',
        'listeningParts',
        'writingTasks',
        'speakingParts',
      ],
    };

    const attempts: Array<{ model: string; delayMs: number }> = [
      { model: 'gemini-4-hydrogen', delayMs: 0 },
      { model: 'gemini-3.1-flash-lite', delayMs: 800 },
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
          contents: genPrompt,
          config: {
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

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const testId = `ielts_${moduleType}_ai_${testNumber}_${Date.now().toString(36)}`;

    return res.status(200).json({
      id: testId,
      testNumber,
      moduleType,
      titleEn: String(parsed.titleEn || `Original ${moduleType} Mock Test ${testNumber}`).slice(0, 140),
      titleAr: String(parsed.titleAr || `اختبار محاكاة أيلتس رقم ${testNumber}`).slice(0, 140),
      levelBandHint: String(parsed.levelBandHint || 'Band 5.5 – 8.5').slice(0, 60),
      summaryEn: String(parsed.summaryEn || topicTheme).slice(0, 400),
      summaryAr: String(parsed.summaryAr || topicTheme).slice(0, 400),
      isPaid: priceEgp > 0,
      priceEgp,
      readingSections: Array.isArray(parsed.readingSections) ? parsed.readingSections : [],
      listeningParts: Array.isArray(parsed.listeningParts) ? parsed.listeningParts : [],
      writingTasks: Array.isArray(parsed.writingTasks) ? parsed.writingTasks : [],
      speakingParts: Array.isArray(parsed.speakingParts) ? parsed.speakingParts : [],
    });
  } catch (error) {
    console.error('Vercel AI ielts-generate-test error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to generate IELTS test.',
    });
  }
}
