import type { IncomingMessage, ServerResponse } from 'http';

interface ApiRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse extends ServerResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
  send: (body: Buffer | string) => void;
  redirect: (statusOrUrl: number | string, url?: string) => void;
}

const MAX_VERCEL_STREAM_BYTES = 4 * 1024 * 1024; // Stay safely under Vercel's 4.5 MB response cap

function safeFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\r\n"\\/:*?<>|]+/g, '_')
    .slice(0, 140);
  return cleaned || 'document.pdf';
}

function isAllowedGoogleHost(urlStr: string): boolean {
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
}

function parseDriveConfirmDownloadUrl(html: string, fileId: string): string | null {
  const formMatch = html.match(/action="([^"]*drive\.usercontent\.google\.com\/download[^"]*)"/i);
  const actionBase = formMatch?.[1]
    ? formMatch[1].replace(/&amp;/g, '&')
    : 'https://drive.usercontent.google.com/download';

  const confirmMatch = html.match(/name="confirm"\s+value="([^"]+)"/i);
  const uuidMatch = html.match(/name="uuid"\s+value="([^"]+)"/i);
  const atMatch = html.match(/name="at"\s+value="([^"]+)"/i);

  const params = new URLSearchParams();
  params.set('id', fileId);
  params.set('export', 'download');
  params.set('confirm', confirmMatch?.[1] || 't');
  if (uuidMatch?.[1]) params.set('uuid', uuidMatch[1]);
  if (atMatch?.[1]) params.set('at', atMatch[1]);

  if (actionBase.includes('drive.usercontent.google.com') && (confirmMatch || uuidMatch || html.includes('download-form'))) {
    const separator = actionBase.includes('?') ? '&' : '?';
    return `${actionBase.split('?')[0]}${separator}${params.toString()}`;
  }

  const legacyConfirm = html.match(/confirm=([0-9A-Za-z_-]+)/);
  if (legacyConfirm?.[1]) {
    return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=${encodeURIComponent(legacyConfirm[1])}`;
  }

  return null;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rawId = Array.isArray(req.query?.id) ? req.query?.id[0] : req.query?.id;
  const rawName = Array.isArray(req.query?.name) ? req.query?.name[0] : req.query?.name;

  const fileId = typeof rawId === 'string' ? rawId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
    return res.status(400).json({ error: 'Invalid Google Drive file id.' });
  }

  const downloadName = safeFilename(typeof rawName === 'string' && rawName ? rawName : 'document.pdf');
  const asciiFallback = downloadName.replace(/[^\x20-\x7E]/g, '_') || 'document.pdf';
  const encodedFilename = encodeURIComponent(downloadName);
  const initialUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;

  try {
    let upstream = await fetch(initialUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });

    if (!isAllowedGoogleHost(upstream.url)) {
      return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`);
    }

    let contentType = (upstream.headers.get('content-type') || '').toLowerCase();

    // If Google Drive returned a virus-scan confirmation HTML page, extract the direct usercontent URL
    if (contentType.includes('text/html')) {
      const html = await upstream.text();

      // If Google Drive asks to sign in (private/restricted file), forward to standard Drive view link
      if (upstream.url.includes('accounts.google.com') || html.includes('ServiceLogin')) {
        return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`);
      }

      const confirmedUrl = parseDriveConfirmDownloadUrl(html, fileId);
      if (!confirmedUrl) {
        return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`);
      }

      upstream = await fetch(confirmedUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(12000),
      });
      contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!upstream.ok || contentType.includes('text/html') || !isAllowedGoogleHost(upstream.url)) {
        return res.redirect(302, confirmedUrl);
      }
    }

    if (!upstream.ok) {
      return res.redirect(302, `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`);
    }

    const declaredLength = Number(upstream.headers.get('content-length') || '0');
    if (declaredLength > MAX_VERCEL_STREAM_BYTES) {
      try {
        await upstream.body?.cancel();
      } catch {
        // ignore cancel error
      }
      const fallbackUrl = upstream.url.includes('drive.usercontent.google.com')
        ? upstream.url
        : `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
      return res.redirect(302, fallbackUrl);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.length > MAX_VERCEL_STREAM_BYTES) {
      const fallbackUrl = upstream.url.includes('drive.usercontent.google.com')
        ? upstream.url
        : `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
      return res.redirect(302, fallbackUrl);
    }

    const resolvedMime =
      contentType && !contentType.includes('octet-stream') ? contentType : 'application/pdf';

    res.setHeader('Content-Type', resolvedMime);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedFilename}`
    );
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('Google Drive download proxy error:', err);
    return res.redirect(
      302,
      `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`
    );
  }
}
