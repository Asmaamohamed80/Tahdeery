import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface Req {
  method?: string;
  body?: Record<string, unknown>;
}

interface Res {
  status: (code: number) => { json: (data: unknown) => void };
}

function extractGoogleDriveFileId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'drive.google.com' && parsed.hostname !== 'docs.google.com') {
      return null;
    }
    const pathMatch = parsed.pathname.match(/\/(?:file\/d|document\/d)\/([a-zA-Z0-9_-]{10,80})/);
    if (pathMatch?.[1]) return pathMatch[1];
    const queryId = parsed.searchParams.get('id');
    if (queryId && /^[a-zA-Z0-9_-]{10,80}$/.test(queryId)) return queryId;
    return null;
  } catch {
    return null;
  }
}

async function tryFetchPublicDriveStory(rawUrl: string): Promise<{
  base64?: string;
  mimeType?: string;
  rawText?: string;
} | null> {
  const fileId = extractGoogleDriveFileId(rawUrl);
  if (!fileId) return null;

  const downloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
  try {
    const resp = await fetch(downloadUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return null;

    const finalHost = new URL(resp.url).hostname;
    if (
      !finalHost.endsWith('.google.com') &&
      !finalHost.endsWith('.googleusercontent.com')
    ) {
      return null;
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      return null; // Private or Google Drive interstitial HTML
    }

    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length === 0 || buf.length > 2.5 * 1024 * 1024) {
      return null;
    }

    if (contentType.includes('application/pdf')) {
      return { base64: buf.toString('base64'), mimeType: 'application/pdf' };
    }
    if (contentType.startsWith('text/')) {
      return { rawText: buf.toString('utf8').slice(0, 20000) };
    }
    return null;
  } catch {
    return null;
  }
}

function formatFriendlyAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'الذكاء الاصطناعي عليه ضغط مؤقت الآن، جرّبي مرة أخرى بعد ثوانٍ.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'تم تجاوز حد الطلبات المؤقت للـ API، يرجى الانتظار دقيقة ثم المحاولة مرة أخرى.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'مفتاح Gemini API غير صالح أو يحتاج مراجعة في إعدادات Vercel (GEMINI_API_KEY).',
    };
  }
  if (raw.includes('400') || raw.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      message:
        'تعذر قراءة هذا الملف بالكامل (قد يكون حجمه كبيراً). جرّبي زر «قراءة من PDF كبير» أو ارفعي أول صفحتين.',
    };
  }
  return { status: 500, message: raw || 'Failed to generate story excerpt.' };
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body ?? {};
    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : '';
    const levelLabel = typeof body.levelLabel === 'string' ? body.levelLabel.trim() : '';
    let fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64 : '';
    let mimeType = typeof body.mimeType === 'string' ? body.mimeType : '';
    let rawText = typeof body.rawText === 'string' ? body.rawText : '';
    const externalUrl = typeof body.externalUrl === 'string' ? body.externalUrl.trim() : '';

    if (!fileBase64 && !rawText.trim() && externalUrl) {
      const driveData = await tryFetchPublicDriveStory(externalUrl);
      if (driveData?.base64 && driveData.mimeType) {
        fileBase64 = driveData.base64;
        mimeType = driveData.mimeType;
      } else if (driveData?.rawText) {
        rawText = driveData.rawText;
      }
    }

    if (!fileBase64 && !rawText.trim()) {
      return res.status(400).json({
        error: externalUrl
          ? 'ملف Google Drive خاص أو مقفول بصلاحيات وصول؛ اضغطي «قراءة من PDF كبير على جهازك» لاختيار نفس الملف وقراءة أول 3 صفحات منه تلقائياً.'
          : 'أرفقي ملف القصة أو اختاري ملف PDF من جهازك ليقرأه الذكاء الاصطناعي ويكتب المقتطف تلقائياً.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error:
          'مفتاح الذكاء الاصطناعي (GEMINI_API_KEY) غير مضاف في إعدادات Vercel حالياً.',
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

    const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
    if (fileBase64 && mimeType) {
      parts.push({
        inlineData: {
          data: fileBase64,
          mimeType,
        },
      });
    }

    parts.push({
      text: `You are an educational children's story editor helping a teacher/author prepare a bilingual (Arabic & English) story library.
Read the attached story ${fileBase64 ? 'file' : 'text'} carefully.${titleAr || titleEn ? `\nKnown Title: ${titleAr}${titleAr && titleEn ? ' / ' : ''}${titleEn}` : ''}${levelLabel ? `\nTarget Level: ${levelLabel}` : ''}

Tasks:
1. "previewExcerpt": Write an authentic, engaging free reading excerpt (90 to 160 words, ending cleanly with "..." so the reader wants to unlock the full story).
   - CRITICAL: Write the excerpt in the SAME primary language as the story content itself (if the story is in Arabic, write the excerpt in warm Arabic; if the story is in English, write it in English; if bilingual, start with the story's main language).
   - Quote or faithfully adapt directly from the opening scene/chapter of the story—do not spoil the ending.
2. "summaryAr": A concise, inviting 1-2 sentence Arabic description for parents/teachers (max 220 chars).
3. "summaryEn": A concise, inviting 1-2 sentence English description (max 220 chars).${rawText.trim() ? `\n\nStory text:\n${rawText.slice(0, 24000)}` : ''}`,
    });

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        previewExcerpt: { type: Type.STRING },
        summaryAr: { type: Type.STRING },
        summaryEn: { type: Type.STRING },
      },
      required: ['previewExcerpt', 'summaryAr', 'summaryEn'],
    };

    const attempts: Array<{ model: string; delayMs: number; useLowThinking: boolean }> = [
      { model: 'gemini-4-hydrogen', delayMs: 0, useLowThinking: true },
      { model: 'gemini-3.1-flash-lite', delayMs: 600, useLowThinking: false },
      { model: 'gemini-4-hydrogen', delayMs: 1400, useLowThinking: true },
      { model: 'gemini-3.1-flash-lite', delayMs: 2000, useLowThinking: false },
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
          contents: { parts },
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

    if (!response) {
      throw lastError;
    }

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      previewExcerpt?: string;
      summaryAr?: string;
      summaryEn?: string;
    };

    return res.status(200).json({
      previewExcerpt: String(parsed.previewExcerpt || '').trim().slice(0, 2000),
      summaryAr: String(parsed.summaryAr || '').trim().slice(0, 1000),
      summaryEn: String(parsed.summaryEn || '').trim().slice(0, 1000),
    });
  } catch (error) {
    console.error('Vercel AI story-excerpt error:', error);
    const friendly = formatFriendlyAiError(error);
    return res.status(friendly.status).json({ error: friendly.message });
  }
}
