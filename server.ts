import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'lailafarag210@gmail.com';

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const compressed = zlib.deflateRawSync(uncompressed);
    const crc = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // Deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function collectProjectFiles(rootDir: string, currentDir = rootDir): Array<{ name: string; data: Buffer }> {
  const excludedDirs = new Set(['node_modules', 'dist', 'build', '.git', 'coverage', '.aistudio']);
  const results: Array<{ name: string; data: Buffer }> = [];
  const items = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const item of items) {
    if (item.name.startsWith('.env') && item.name !== '.env.example') continue;
    if (item.name.endsWith('.log')) continue;

    const fullPath = path.join(currentDir, item.name);
    const relPath = path.relative(rootDir, fullPath);
    const normalizedRel = relPath.replace(/\\/g, '/');

    if (item.isDirectory()) {
      if (excludedDirs.has(item.name)) continue;
      if (normalizedRel === 'public/assets/aistudio') continue;
      results.push(...collectProjectFiles(rootDir, fullPath));
    } else if (item.isFile()) {
      results.push({ name: relPath, data: fs.readFileSync(fullPath) });
    }
  }
  return results;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientAiOverloadError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('TIMEOUT') ||
    msg.includes('AbortError') ||
    msg.includes('timed out') ||
    msg.includes('fetch failed')
  );
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    config: Record<string, unknown>;
    preferFastThinking?: boolean;
  }
) {
  const attempts: Array<{ model: string; delayMs: number; useLowThinking: boolean }> = params.preferFastThinking
    ? [
        { model: 'gemini-3.1-flash-lite', delayMs: 0, useLowThinking: false },
        { model: 'gemini-4-hydrogen', delayMs: 400, useLowThinking: true },
        { model: 'gemini-3.1-flash-lite', delayMs: 900, useLowThinking: false },
        { model: 'gemini-4-hydrogen', delayMs: 1400, useLowThinking: true },
      ]
    : [
        { model: 'gemini-4-hydrogen', delayMs: 0, useLowThinking: false },
        { model: 'gemini-3.1-flash-lite', delayMs: 600, useLowThinking: false },
        { model: 'gemini-4-hydrogen', delayMs: 1400, useLowThinking: true },
        { model: 'gemini-3.1-flash-lite', delayMs: 1800, useLowThinking: false },
      ];

  let lastError: unknown;
  for (const step of attempts) {
    if (step.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    try {
      const stepConfig = step.useLowThinking
        ? {
            ...params.config,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : params.config;

      const callPromise = ai.models.generateContent({
        model: step.model,
        contents: params.contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
        config: stepConfig as Parameters<typeof ai.models.generateContent>[0]['config'],
      });

      const timeoutMs = params.preferFastThinking ? 26000 : 45000;
      return await Promise.race([
        callPromise,
        new Promise<never>((_resolve, reject) =>
          setTimeout(() => reject(new Error('TIMEOUT: AI generation timed out')), timeoutMs)
        ),
      ]);
    } catch (err) {
      lastError = err;
      if (!isTransientAiOverloadError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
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

async function slicePdfBufferOpeningPages(
  buf: Buffer,
  maxPages = 3,
  maxRawBytes = 1.4 * 1024 * 1024
): Promise<string | null> {
  try {
    if (buf.length <= maxRawBytes) {
      const checkDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
      if (checkDoc.getPageCount() <= maxPages) {
        return buf.toString('base64');
      }
    }
    const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const totalPages = Math.max(1, srcDoc.getPageCount());
    let count = Math.min(maxPages, totalPages);
    while (count >= 1) {
      const subDoc = await PDFDocument.create();
      const indices = Array.from({ length: count }, (_, i) => i);
      const copied = await subDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => subDoc.addPage(p));
      const candidate = await subDoc.save();
      if (candidate.length <= maxRawBytes) {
        return Buffer.from(candidate).toString('base64');
      }
      count -= 1;
    }

    // Fallback: skip oversized cover scans (e.g. page 1 > 1.8MB) and pick lightweight pages 1..10
    const scanLimit = Math.min(10, totalPages);
    const pickedDoc = await PDFDocument.create();
    let pickedCount = 0;
    for (let i = 0; i < scanLimit && pickedCount < maxPages; i += 1) {
      const singleDoc = await PDFDocument.create();
      const [singlePage] = await singleDoc.copyPages(srcDoc, [i]);
      singleDoc.addPage(singlePage);
      const singleBytes = await singleDoc.save();
      if (singleBytes.length > 1.8 * 1024 * 1024) continue;
      const [copiedIntoPicked] = await pickedDoc.copyPages(srcDoc, [i]);
      pickedDoc.addPage(copiedIntoPicked);
      pickedCount += 1;
      const merged = await pickedDoc.save();
      if (merged.length >= maxRawBytes) {
        if (merged.length <= 2.4 * 1024 * 1024) {
          return Buffer.from(merged).toString('base64');
        }
        break;
      }
    }
    if (pickedCount > 0) {
      const finalBytes = await pickedDoc.save();
      if (finalBytes.length <= 2.4 * 1024 * 1024) {
        return Buffer.from(finalBytes).toString('base64');
      }
    }
  } catch {
    if (buf.length <= maxRawBytes) {
      return buf.toString('base64');
    }
  }
  return null;
}

async function tryFetchPublicDriveStory(rawUrl: string): Promise<{
  base64?: string;
  mimeType?: string;
  rawText?: string;
} | null> {
  const fileId = extractGoogleDriveFileId(rawUrl);
  if (!fileId) return null;

  const isGoogleUrl = (urlStr: string) => {
    try {
      const h = new URL(urlStr).hostname;
      return h.endsWith('.google.com') || h.endsWith('.googleusercontent.com');
    } catch {
      return false;
    }
  };

  try {
    let resp = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok || !isGoogleUrl(resp.url)) return null;

    let contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      const html = await resp.text();
      if (resp.url.includes('accounts.google.com') || html.includes('ServiceLogin')) {
        return null;
      }
      const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/i);
      const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
      const atMatch = html.match(/name="at"\s+value="([^"]+)"/i);
      const legacyConfirm = html.match(/confirm=([0-9A-Za-z_-]+)/);
      const params = new URLSearchParams();
      params.set('id', fileId);
      params.set('export', 'download');
      params.set('confirm', confirmMatch?.[1] || legacyConfirm?.[1] || 't');
      if (uuidMatch?.[1]) params.set('uuid', uuidMatch[1]);
      if (atMatch?.[1]) params.set('at', atMatch[1]);

      resp = await fetch(`https://drive.usercontent.google.com/download?${params.toString()}`, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      if (!resp.ok || !isGoogleUrl(resp.url)) return null;
      contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) return null;
    }

    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length === 0 || buf.length > 35 * 1024 * 1024) {
      return null;
    }

    const looksPdf =
      contentType.includes('application/pdf') ||
      buf.subarray(0, 5).toString('ascii') === '%PDF-';
    if (looksPdf) {
      const slicedBase64 = await slicePdfBufferOpeningPages(buf, 3);
      if (slicedBase64) {
        return { base64: slicedBase64, mimeType: 'application/pdf' };
      }
      return null;
    }
    if (contentType.startsWith('text/')) {
      return { rawText: buf.toString('utf8').slice(0, 24000) };
    }
    return null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/download-drive', async (req, res) => {
    const rawId = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
    const rawName = typeof req.query?.name === 'string' ? req.query.name.trim() : 'document.pdf';

    if (!/^[a-zA-Z0-9_-]{10,80}$/.test(rawId)) {
      return res.status(400).json({ error: 'Invalid Google Drive file id.' });
    }

    const cleanName = rawName.replace(/[\r\n"\\/:*?<>|]+/g, '_').slice(0, 140) || 'document.pdf';
    const asciiFallback = cleanName.replace(/[^\x20-\x7E]/g, '_') || 'document.pdf';
    const encodedFilename = encodeURIComponent(cleanName);

    const isGoogleUrl = (urlStr: string) => {
      try {
        const u = new URL(urlStr);
        return (
          u.protocol === 'https:' &&
          (u.hostname === 'drive.google.com' ||
            u.hostname === 'docs.google.com' ||
            u.hostname.endsWith('.googleusercontent.com') ||
            u.hostname.endsWith('.google.com'))
        );
      } catch {
        return false;
      }
    };

    try {
      let upstream = await fetch(
        `https://drive.google.com/uc?export=download&id=${encodeURIComponent(rawId)}`,
        {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(35000),
        }
      );

      if (!isGoogleUrl(upstream.url)) {
        return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(rawId)}/view`);
      }

      let contentType = (upstream.headers.get('content-type') || '').toLowerCase();

      if (contentType.includes('text/html')) {
        const html = await upstream.text();
        if (upstream.url.includes('accounts.google.com') || html.includes('ServiceLogin')) {
          return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(rawId)}/view`);
        }

        const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/i);
        const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
        const atMatch = html.match(/name="at"\s+value="([^"]+)"/i);
        const legacyConfirm = html.match(/confirm=([0-9A-Za-z_-]+)/);

        const params = new URLSearchParams();
        params.set('id', rawId);
        params.set('export', 'download');
        params.set('confirm', confirmMatch?.[1] || legacyConfirm?.[1] || 't');
        if (uuidMatch?.[1]) params.set('uuid', uuidMatch[1]);
        if (atMatch?.[1]) params.set('at', atMatch[1]);

        const confirmedUrl = `https://drive.usercontent.google.com/download?${params.toString()}`;
        if (!confirmMatch && !uuidMatch && !legacyConfirm && !html.includes('download-form')) {
          return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(rawId)}/view`);
        }

        upstream = await fetch(confirmedUrl, {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(35000),
        });
        contentType = (upstream.headers.get('content-type') || '').toLowerCase();
        if (!upstream.ok || contentType.includes('text/html') || !isGoogleUrl(upstream.url)) {
          return res.redirect(302, confirmedUrl);
        }
      }

      if (!upstream.ok) {
        return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(rawId)}/view`);
      }

      const buffer = Buffer.from(await upstream.arrayBuffer());
      const lowerName = cleanName.toLowerCase();
      const fallbackMime = lowerName.endsWith('.mp3')
        ? 'audio/mpeg'
        : lowerName.endsWith('.wav')
        ? 'audio/wav'
        : lowerName.endsWith('.m4a')
        ? 'audio/mp4'
        : 'application/pdf';
      const resolvedMime =
        contentType && !contentType.includes('octet-stream') ? contentType : fallbackMime;

      res.setHeader('Content-Type', resolvedMime);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedFilename}`
      );
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.status(200).send(buffer);
    } catch (err) {
      console.error('Drive proxy error:', err);
      return res.redirect(
        302,
        `https://drive.usercontent.google.com/download?id=${encodeURIComponent(rawId)}&export=download&confirm=t`
      );
    }
  });

  app.post('/api/admin/export-zip', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        return res.status(401).json({ error: 'Authentication required.' });
      }

      const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
      const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
      const verifyResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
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
        return res.status(403).json({ error: 'Admin privileges required.' });
      }

      const files = collectProjectFiles(__dirname);
      const zipBuf = buildZipBuffer(files);

      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="tahdeery-linguacraft.zip"');
      return res.send(zipBuf);
    } catch (error) {
      console.error('Export ZIP error:', error);
      return res.status(500).json({ error: 'Failed to build project ZIP archive.' });
    }
  });

  app.post('/api/ai/certificate', async (req, res) => {
    try {
      const {
        studentName,
        grade,
        achievement,
        teacherName,
        theme,
        photoBase64,
        photoMimeType,
      } = req.body ?? {};

      if (!studentName || !achievement) {
        return res.status(400).json({ error: 'Student name and achievement are required.' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
        });
      }

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];

      if (photoBase64 && photoMimeType) {
        parts.push({
          inlineData: {
            data: photoBase64,
            mimeType: photoMimeType,
          },
        });
      }

      parts.push({
        text: `You are an experienced English Language Academic Director crafting a formal, warm, and inspiring Appreciation Certificate for a student.
Student Name: ${studentName}
Grade Level: ${grade || 'English Learner'}
Achievement: ${achievement}
Teacher / School: ${teacherName || 'LinguaCraft Academy'}
Certificate Theme: ${theme || 'Royal Sapphire'}
${photoBase64 ? 'A portrait photo of the student is attached. Briefly note how to crop/frame it warmly (e.g. centered head-and-shoulders oval frame) and tailor the tone positively.' : 'No photo attached yet.'}

Return a JSON object with:
- honorTitle: Short prestigious English title (3-6 words, e.g. "Certificate of Outstanding English Excellence")
- citationEn: Inspiring 2-sentence English certificate body mentioning the student's name and achievement naturally.
- citationAr: Natural, warm Arabic translation of the citation.
- portraitFramingNote: Short helpful tip (1 sentence) for how the student photo integrates into the certificate seal frame.
- badgeMotto: Short 2-4 word English motto (e.g. "Fluency & Bright Minds").`,
      });

      const response = await generateWithRetryAndFallback(ai, {
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              honorTitle: { type: Type.STRING },
              citationEn: { type: Type.STRING },
              citationAr: { type: Type.STRING },
              portraitFramingNote: { type: Type.STRING },
              badgeMotto: { type: Type.STRING },
            },
            required: ['honorTitle', 'citationEn', 'citationAr', 'portraitFramingNote', 'badgeMotto'],
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text);
      return res.json(parsed);
    } catch (error) {
      console.error('AI certificate generation error:', error);
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate AI certificate details.',
      });
    }
  });

  app.post('/api/ai/lesson-prep', async (req, res) => {
    try {
      const { gradeLabel, unitTitle, lessonTitle } = req.body ?? {};
      if (!lessonTitle) {
        return res.status(400).json({ error: 'Lesson title is required.' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
        });
      }

      const response = await generateWithRetryAndFallback(ai, {
        contents: `Create a structured, classroom-ready English Language electronic lesson preparation plan for an Egyptian/Arab school teacher.
Grade: ${gradeLabel || 'Primary 4'}
Unit: ${unitTitle || 'Unit 1'}
Lesson Topic: ${lessonTitle}

Keep each section practical, concise, and written in clear pedagogical English.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              objectives: { type: Type.STRING, description: '3 measurable learning objectives (By the end of the lesson, students will be able to...)' },
              warmUp: { type: Type.STRING, description: '5-minute engaging warm-up activity' },
              vocabulary: { type: Type.STRING, description: 'Key target vocabulary and structures' },
              procedures: { type: Type.STRING, description: 'Step-by-step presentation and practice stages' },
              assessment: { type: Type.STRING, description: 'Quick formative assessment / exit ticket questions' },
              homework: { type: Type.STRING, description: 'Meaningful homework task' },
            },
            required: ['objectives', 'warmUp', 'vocabulary', 'procedures', 'assessment', 'homework'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (error) {
      console.error('AI lesson prep error:', error);
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to draft lesson prep.',
      });
    }
  });

  app.post('/api/ai/extract-questions', async (req, res) => {
    try {
      const { pdfBase64, mimeType, rawText, externalUrl, gradeLabel, defaultUnit, maxQuestions } =
        req.body ?? {};
      let cleanRawText = typeof rawText === 'string' ? rawText : '';
      let cleanPdfBase64 = typeof pdfBase64 === 'string' ? pdfBase64 : '';
      let resolvedMime = typeof mimeType === 'string' && mimeType ? mimeType : 'application/pdf';
      const cleanExternalUrl = typeof externalUrl === 'string' ? externalUrl.trim() : '';

      if (!cleanPdfBase64 && !cleanRawText.trim() && cleanExternalUrl) {
        const driveData = await tryFetchPublicDriveStory(cleanExternalUrl);
        if (driveData?.base64 && driveData.mimeType) {
          cleanPdfBase64 = driveData.base64;
          resolvedMime = driveData.mimeType;
        } else if (driveData?.rawText) {
          cleanRawText = driveData.rawText;
        }
      }

      if (!cleanPdfBase64 && !cleanRawText.trim()) {
        return res.status(400).json({ error: 'Please attach a PDF file or paste question text.' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
        });
      }

      const limit = Math.min(40, Math.max(1, typeof maxQuestions === 'number' ? maxQuestions : 25));
      const fallbackUnit = typeof defaultUnit === 'string' && defaultUnit.trim() ? defaultUnit.trim() : 'General';
      const targetGrade = typeof gradeLabel === 'string' && gradeLabel.trim() ? gradeLabel.trim() : 'Primary 4';

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (cleanPdfBase64) {
        parts.push({
          inlineData: {
            data: cleanPdfBase64,
            mimeType: resolvedMime,
          },
        });
      }

      parts.push({
        text: `You are an expert English curriculum and literature specialist for Egyptian & Arab students.
Extract up to ${limit} multiple-choice questions from the provided ${cleanPdfBase64 ? 'PDF document' : 'text'} for "${targetGrade}" (topic/novel: "${fallbackUnit}").

Rules:
1. Preserve the exact multiple-choice questions and options if they already exist in the document. If the source contains open-ended novel/literature comprehension questions, character questions, quotations ("Who said this?"), fill-in-the-blank, or past-exam exercises without full options, convert each one cleanly into a well-crafted 4-option MCQ with plausible distractors.
2. Each question must have between 2 and 4 clear options (never empty strings).
3. Determine correctIndex (0-based integer) accurately using any answer key in the document or accurate literary/grammatical knowledge.
4. Keep unitLabel concise (e.g. "${fallbackUnit}" or chapter/act label, max 80 chars).
5. Provide a clear, helpful 1-sentence explanation in Arabic (or bilingual Arabic + key English phrase) explaining why the correct answer is right so students learn from mistakes.${cleanRawText.trim() ? `\n\nSource text:\n${cleanRawText.slice(0, 30000)}` : ''}`,
      });

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                unitLabel: { type: Type.STRING },
                prompt: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
              required: ['unitLabel', 'prompt', 'options', 'correctIndex'],
            },
          },
        },
        required: ['questions'],
      };

      const response = await generateWithRetryAndFallback(ai, {
        contents: { parts },
        preferFastThinking: true,
        config: {
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const parsed = JSON.parse((response.text ?? '{"questions":[]}').trim()) as {
        questions?: Array<{
          unitLabel?: string;
          prompt?: string;
          options?: string[];
          correctIndex?: number;
          explanation?: string;
        }>;
      };

      const sanitized = (Array.isArray(parsed.questions) ? parsed.questions : [])
        .map((q) => {
          const cleanOptions = (Array.isArray(q.options) ? q.options : [])
            .map((o) => String(o || '').trim().slice(0, 200))
            .filter(Boolean)
            .slice(0, 4);
          const prompt = String(q.prompt || '').trim().slice(0, 600);
          if (prompt.length < 3 || cleanOptions.length < 2) return null;
          const rawIdx = typeof q.correctIndex === 'number' ? Math.round(q.correctIndex) : 0;
          const correctIndex = Math.max(0, Math.min(cleanOptions.length - 1, rawIdx));
          const unitLabel = String(q.unitLabel || fallbackUnit).trim().slice(0, 100);
          const explanation = String(q.explanation || '').trim().slice(0, 500);
          return {
            unitLabel: unitLabel || fallbackUnit,
            prompt,
            options: cleanOptions,
            correctIndex,
            ...(explanation ? { explanation } : {}),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .slice(0, 40);

      return res.json({ questions: sanitized });
    } catch (error) {
      console.error('AI extract-questions error:', error);
      const raw = error instanceof Error ? error.message : String(error || '');
      if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
        return res.status(503).json({
          error:
            'الذكاء الاصطناعي عليه ضغط مؤقت الآن، يرجى المحاولة مرة أخرى بعد لحظات (أو لصق الأسئلة نصياً).',
        });
      }
      if (raw.includes('400') || raw.includes('INVALID_ARGUMENT')) {
        return res.status(400).json({
          error:
            'تعذر قراءة هذا الملف مباشرة (قد يكون حجمه أو عدد صفحاته كبيراً). انسخي منه ٢٠–٣٠ سؤالاً والصقيهم في المربع بالأسفل.',
        });
      }
      return res.status(500).json({
        error: raw || 'Failed to extract questions from PDF/text.',
      });
    }
  });

  app.post('/api/ai/story-excerpt', async (req, res) => {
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

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
        });
      }

      if (fileBase64 && mimeType === 'application/pdf') {
        const rawBuf = Buffer.from(fileBase64, 'base64');
        if (rawBuf.length > 900 * 1024) {
          const sliced = await slicePdfBufferOpeningPages(rawBuf, 3, 1.2 * 1024 * 1024);
          if (sliced) {
            fileBase64 = sliced;
          }
        }
      }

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

      const response = await generateWithRetryAndFallback(ai, {
        contents: { parts },
        preferFastThinking: true,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              previewExcerpt: { type: Type.STRING },
              summaryAr: { type: Type.STRING },
              summaryEn: { type: Type.STRING },
            },
            required: ['previewExcerpt', 'summaryAr', 'summaryEn'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        previewExcerpt?: string;
        summaryAr?: string;
        summaryEn?: string;
      };

      return res.json({
        previewExcerpt: String(parsed.previewExcerpt || '').trim().slice(0, 2000),
        summaryAr: String(parsed.summaryAr || '').trim().slice(0, 1000),
        summaryEn: String(parsed.summaryEn || '').trim().slice(0, 1000),
      });
    } catch (error) {
      console.error('AI story-excerpt error:', error);
      const raw = error instanceof Error ? error.message : String(error || '');
      if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
        return res.status(503).json({
          error: 'الذكاء الاصطناعي عليه ضغط مؤقت الآن، جرّبي مرة أخرى بعد ثوانٍ.',
        });
      }
      if (raw.includes('400') || raw.includes('INVALID_ARGUMENT')) {
        return res.status(400).json({
          error:
            'تعذر قراءة هذا الملف بالكامل (قد يكون حجمه كبيراً). جرّبي زر «قراءة من PDF كبير» أو ارفعي أول صفحتين.',
        });
      }
      return res.status(500).json({
        error: raw || 'Failed to generate story excerpt.',
      });
    }
  });

  app.post('/api/ai/literature-preview', async (req, res) => {
    try {
      const body = req.body ?? {};
      const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
      const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : '';
      const authorName = typeof body.authorName === 'string' ? body.authorName.trim() : '';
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
            ? 'تعذر قراءة الملف من رابط Google Drive (تأكدي أن المشاركة مضبوطة على «أي شخص لديه الرابط»).'
            : 'اختاري ملف PDF أو أضيفي رابط Google Drive ليقرأه التطبيق ويكتب المقدمة والقاموس والمقتطف تلقائياً.',
        });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
        });
      }

      if (fileBase64 && mimeType === 'application/pdf') {
        const rawBuf = Buffer.from(fileBase64, 'base64');
        if (rawBuf.length > 900 * 1024) {
          const sliced = await slicePdfBufferOpeningPages(rawBuf, 3, 1.2 * 1024 * 1024);
          if (sliced) {
            fileBase64 = sliced;
          }
        }
      }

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
        text: `You are an English literature teacher preparing a free preview card for a simplified literature / Shakespeare PDF booklet.${titleAr || titleEn ? `\nTitle: ${titleAr}${titleAr && titleEn ? ' / ' : ''}${titleEn}` : ''}${authorName ? `\nAuthor: ${authorName}` : ''}${levelLabel ? `\nLevel: ${levelLabel}` : ''}

Inspect the attached opening pages carefully and return JSON with:
1. "arabicIntro": Warm, clear Arabic introduction (60 to 110 words) explaining the setting, main characters, and opening conflict found in the PDF without spoiling the ending. If the PDF already starts with an Arabic introduction, summarize/adapt it faithfully.
2. "glossarySample": 5 to 6 key vocabulary rows extracted from the opening chapters/glossary, strictly formatted one per line as:
Word | المعنى بالعربي | Brief English definition
3. "previewExcerpt": Authentic simplified English reading excerpt (80 to 135 words ending with "...") taken or faithfully adapted from Chapter 1 / Act 1 of the attached PDF.${rawText.trim() ? `\n\nText excerpt:\n${rawText.slice(0, 24000)}` : ''}`,
      });

      const response = await generateWithRetryAndFallback(ai, {
        contents: { parts },
        preferFastThinking: true,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              arabicIntro: { type: Type.STRING },
              glossarySample: { type: Type.STRING },
              previewExcerpt: { type: Type.STRING },
            },
            required: ['arabicIntro', 'glossarySample', 'previewExcerpt'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        arabicIntro?: string;
        glossarySample?: string;
        previewExcerpt?: string;
      };

      return res.json({
        arabicIntro: String(parsed.arabicIntro || '').trim().slice(0, 2000),
        glossarySample: String(parsed.glossarySample || '').trim().slice(0, 2000),
        previewExcerpt: String(parsed.previewExcerpt || '').trim().slice(0, 2000),
      });
    } catch (error) {
      console.error('AI literature-preview error:', error);
      const raw = error instanceof Error ? error.message : String(error || '');
      if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand') || raw.includes('TIMEOUT')) {
        return res.status(503).json({
          error: 'الذكاء الاصطناعي عليه ضغط مؤقت الآن، جرّبي مرة أخرى بعد ثوانٍ.',
        });
      }
      if (raw.includes('400') || raw.includes('INVALID_ARGUMENT')) {
        return res.status(400).json({
          error:
            'تعذر قراءة هذا الملف بالكامل (قد يكون مصوراً بصفحات كبيرة جداً). جرّبي كتابة نبذة سريعة أو رابط Google Drive.',
        });
      }
      return res.status(500).json({
        error: raw || 'Failed to generate literature preview.',
      });
    }
  });

  app.post('/api/ai/verify-payment-receipt', async (req, res) => {
    try {
      const body = req.body ?? {};
      const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'image/jpeg';
      const expectedAmountEgp =
        typeof body.expectedAmountEgp === 'number' ? Math.max(0, body.expectedAmountEgp) : 0;
      const expectedVodafoneNumber =
        typeof body.expectedVodafoneNumber === 'string' ? body.expectedVodafoneNumber.trim() : '';
      const itemTitle = typeof body.itemTitle === 'string' ? body.itemTitle.trim() : '';
      const lang = body.lang === 'en' ? 'en' : 'ar';

      if (!imageBase64 || !mimeType.startsWith('image/')) {
        return res.status(400).json({
          error:
            lang === 'ar'
              ? 'يرجى رفع صورة واضحة لرسالة الدفع (فودافون كاش).'
              : 'Please upload a valid payment receipt image.',
        });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            lang === 'ar'
              ? 'التحقق التلقائي غير مفعّل على السيرفر حالياً — يمكنك إرسال الصورة عبر واتساب.'
              : 'Automatic verification is not configured on the server.',
        });
      }

      const digits = expectedVodafoneNumber.replace(/[^0-9]/g, '');
      const normalizedExpectedPhone =
        digits.startsWith('201') && digits.length === 12 ? `0${digits.slice(2)}` : digits;
      const hasRealExpectedPhone =
        normalizedExpectedPhone.length >= 10 && normalizedExpectedPhone !== '01000000000';

      const prompt = `You are a strict payment-receipt verifier for an Egyptian educational store accepting Vodafone Cash (فودافون كاش) transfers.
Inspect the attached screenshot carefully.
Order Item: "${itemTitle || 'Educational Digital File'}"
Expected Amount: ${expectedAmountEgp > 0 ? `${expectedAmountEgp} EGP` : 'Any valid transfer amount'}
Expected Recipient Wallet: ${hasRealExpectedPhone ? normalizedExpectedPhone : 'Not strictly enforced if omitted'}

Evaluate and return JSON with:
1. "isReceipt": true ONLY if the image is genuinely a completed/successful Vodafone Cash SMS, Ana Vodafone app transfer receipt, or Egyptian e-wallet/bank transfer confirmation (e.g. "تم تحويل مبلغ ... جنيه بنجاح", "Transfer Successful"). Return false if it is a random photo, blank screenshot, failed transaction, or an unconfirmed input screen before sending.
2. "detectedAmountEgp": the numeric amount in EGP shown as transferred in the receipt (0 if none found).
3. "detectedRecipient": the recipient phone number or wallet shown in the receipt if visible (empty string if not shown).
4. "transactionRef": the transaction/reference ID if shown (empty string if none).
5. "recipientLooksWrong": true ONLY if a recipient phone number IS clearly visible in the receipt AND it is definitely a completely different phone number from "${normalizedExpectedPhone}" (ignore formatting/country code 20 differences). If the receipt doesn't display the full recipient number or expected number isn't enforced, set false.
6. "reason": a short, polite 1-sentence message in ${lang === 'ar' ? 'Egyptian Arabic' : 'English'} explaining the verification result.`;

      const response = await generateWithRetryAndFallback(ai, {
        contents: {
          parts: [
            { inlineData: { data: imageBase64, mimeType } },
            { text: prompt },
          ],
        },
        preferFastThinking: true,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isReceipt: { type: Type.BOOLEAN },
              detectedAmountEgp: { type: Type.NUMBER },
              detectedRecipient: { type: Type.STRING },
              transactionRef: { type: Type.STRING },
              recipientLooksWrong: { type: Type.BOOLEAN },
              reason: { type: Type.STRING },
            },
            required: ['isReceipt', 'detectedAmountEgp', 'recipientLooksWrong', 'reason'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        isReceipt?: boolean;
        detectedAmountEgp?: number;
        detectedRecipient?: string;
        transactionRef?: string;
        recipientLooksWrong?: boolean;
        reason?: string;
      };

      const detectedAmount = Number(parsed.detectedAmountEgp) || 0;
      const amountOk = expectedAmountEgp <= 0 || detectedAmount >= expectedAmountEgp * 0.95;
      const recipientOk = !hasRealExpectedPhone || !parsed.recipientLooksWrong;
      const verified = Boolean(parsed.isReceipt && amountOk && recipientOk);

      let reason = String(parsed.reason || '').trim();
      if (!verified) {
        if (!parsed.isReceipt) {
          reason =
            reason ||
            (lang === 'ar'
              ? 'الصورة المرفوعة لا تظهر رسالة تأكيد تحويل فودافون كاش واضحة.'
              : 'The uploaded image does not appear to be a completed Vodafone Cash transfer receipt.');
        } else if (!amountOk) {
          reason =
            lang === 'ar'
              ? `المبلغ الظاهر في الإيصال (${detectedAmount} ج.م) أقل من المطلوب (${expectedAmountEgp} ج.م).`
              : `Detected amount (${detectedAmount} EGP) is less than required (${expectedAmountEgp} EGP).`;
        } else if (!recipientOk) {
          reason =
            lang === 'ar'
              ? `رقم المحفظة المستلمة في الإيصال غير مطابق لرقم فودافون كاش (${normalizedExpectedPhone}).`
              : `Recipient wallet number in the receipt does not match ${normalizedExpectedPhone}.`;
        }
      } else if (!reason) {
        reason =
          lang === 'ar'
            ? 'تم التحقق من صورة رسالة الدفع بنجاح! التحميل مفتوح لك الآن.'
            : 'Payment receipt verified! Your download is now unlocked.';
      }

      return res.json({
        verified,
        detectedAmountEgp: detectedAmount,
        detectedRecipient: String(parsed.detectedRecipient || '').trim().slice(0, 60),
        transactionRef: String(parsed.transactionRef || '').trim().slice(0, 80),
        reason,
      });
    } catch (error) {
      console.error('AI verify-payment-receipt error:', error);
      const raw = error instanceof Error ? error.message : String(error || '');
      if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
        return res.status(503).json({
          error: 'الذكاء الاصطناعي عليه ضغط مؤقت الآن، يرجى المحاولة بعد ثوانٍ أو إرسال الإيصال على واتساب.',
        });
      }
      return res.status(500).json({
        error: raw || 'تعذر قراءة صورة الإيصال حالياً، جرّب صورة أوضح أو أرسلها على واتساب.',
      });
    }
  });

  app.post('/api/ai/ielts-evaluate-writing', async (req, res) => {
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

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'خدمة التقييم بالذكاء الاصطناعي غير مفعّلة على السيرفر حالياً.',
        });
      }

      const wordCount = essay.split(/\s+/).filter(Boolean).length;
      const roundHalfBand = (val: unknown) => {
        const n = Number(val);
        if (!Number.isFinite(n)) return 5.5;
        return Math.round(Math.max(0, Math.min(9, n)) * 2) / 2;
      };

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
- Grade fairly and realistically (penalize under-length essays, missing overview in Task 1, or off-topic paragraphs).
- Return all 4 IELTS criteria scores in 0.5 increments.
- Provide specific Strengths in clear English.
- Provide 2-4 exact sentence Corrections ("original" verbatim from essay, "improved" Band 8 version, and "reasonAr" in Arabic).
- Provide "coachingPlanAr" in Arabic coaching how to jump +1.0 Band.
- Provide "band8ModelExcerpt": a concise 3-4 sentence Band 8 model paragraph for this exact prompt.`;

      const response = await generateWithRetryAndFallback(ai, {
        contents: evalPrompt,
        preferFastThinking: true,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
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
          },
        },
      });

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

      return res.json({
        overallBand: parsed.overallBand ? roundHalfBand(parsed.overallBand) : computedOverall,
        criteria: {
          taskAchievement: ta,
          coherenceCohesion: cc,
          lexicalResource: lr,
          grammaticalRange: gr,
        },
        wordCountAssessment:
          String(parsed.wordCountAssessment || '').trim() || `${wordCount} / ${minWords} words`,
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
      console.error('Express AI ielts-evaluate-writing error:', error);
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to evaluate writing response.',
      });
    }
  });

  app.post('/api/ai/ielts-evaluate-speaking', async (req, res) => {
    try {
      const body = req.body ?? {};
      const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 500) : '';
      const promptQuestions: string[] = Array.isArray(body.questions)
        ? body.questions.map((q: unknown) => String(q || '').trim()).filter(Boolean).slice(0, 10)
        : [];
      const transcript =
        typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 7000) : '';

      if (transcript.length < 25) {
        return res.status(400).json({
          error: 'يرجى تسجيل إجابتك بالمايك أو كتابة نص المحادثة (25 حرفاً على الأقل) قبل التقييم.',
        });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'خدمة تقييم التحدث بالذكاء الاصطناعي غير مفعّلة على السيرفر حالياً.',
        });
      }

      const roundHalfBand = (val: unknown) => {
        const n = Number(val);
        if (!Number.isFinite(n)) return 5.5;
        return Math.round(Math.max(0, Math.min(9, n)) * 2) / 2;
      };

      const evalPrompt = `You are a certified IELTS Speaking Examiner.
Assess the candidate's spoken transcript based on the official IELTS Speaking Band Descriptors (0.0 to 9.0 in 0.5 steps).

Topic: ${topic || 'IELTS Speaking Part 1-3'}
Examiner Questions:
${promptQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Candidate Transcript:
"""
${transcript}
"""

Return JSON with:
- overallBand (0.0-9.0 in 0.5 steps)
- criteria: fluencyCoherence, lexicalResource, grammaticalRange, pronunciationClarity
- strengths: 2-4 English bullet points
- phraseUpgrades: 2-4 upgrades ({ said, band8Alternative, noteAr })
- coachingPlanAr: practical Arabic advice
- sampleBand8Response: natural 4-5 sentence Band 8 sample response.`;

      const response = await generateWithRetryAndFallback(ai, {
        contents: evalPrompt,
        preferFastThinking: true,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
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
          },
        },
      });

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

      return res.json({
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
      console.error('Express AI ielts-evaluate-speaking error:', error);
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to evaluate speaking transcript.',
      });
    }
  });

  app.post('/api/ai/ielts-generate-test', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        return res.status(401).json({ error: 'Authentication required.' });
      }

      const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
      const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
      const verifyResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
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
        return res.status(403).json({ error: 'Admin privileges required.' });
      }

      const ai = getAiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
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

      const genPrompt = `You are a Principal IELTS Assessment Author creating a 100% ORIGINAL, non-copyrighted ${
        moduleType === 'academic' ? 'IELTS Academic' : 'IELTS General Training'
      } Full Practice Simulation Test on theme: "${topicTheme}".

CRITICAL ORIGINALITY & QUALITY RULES:
- Write 100% fresh prose, statistics, names, and dialogues—never reproduce published Cambridge or British Council texts.
- Generate 2 rich Reading sections (each with 3-4 lettered paragraphs A-D, ~280-360 words per passage, and 5 varied IELTS questions: tfng, ynng, matching, gap_fill, mcq).
- Generate 2 Listening parts (each with 6-10 dialogue lines including realistic distractor/self-correction traps and 5 varied questions).
- Every Reading & Listening question MUST include "acceptedAnswers", verbatim "evidenceQuote", clear "explanationAr", clear "explanationEn", and "strategyTipAr".
- Generate 2 Writing tasks (Task 1 with structured chartSpec if academic, or letter instructions if general; Task 2 essay minWords 250).
- Generate 3 Speaking parts (Part 1, Part 2 cue card with bullets, Part 3 abstract discussion) with Arabic Band 8 coaching tips.`;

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

      const response = await generateWithRetryAndFallback(ai, {
        contents: genPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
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
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const testId = `ielts_${moduleType}_ai_${testNumber}_${Date.now().toString(36)}`;

      return res.json({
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
      console.error('Express AI ielts-generate-test error:', error);
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to generate IELTS test.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
