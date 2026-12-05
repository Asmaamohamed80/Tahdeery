import { extractGoogleDriveFileId } from './download';
import type { LanguageTrack, SimpleQuizQuestion } from '../types';

export interface ResolvedAudioSource {
  kind: 'gdrive_embed' | 'native_audio' | 'none';
  streamUrl: string;
  downloadUrl: string;
  fileName: string;
}

/**
 * Resolves MP3 audio from either uploaded small MP3 (dataUrl) or external/Google Drive MP3 link.
 * Google Drive large MP3s play reliably inside an embedded preview bar without CORS issues
 * and download cleanly via export=download.
 */
export function resolveBookletAudioSource(params: {
  audioDataUrl?: string;
  audioExternalUrl?: string;
  audioFileName?: string;
  fallbackTitle: string;
}): ResolvedAudioSource {
  const safeName =
    (params.audioFileName || `${params.fallbackTitle || 'conversation'}.mp3`).trim() || 'audio.mp3';

  if (params.audioDataUrl && params.audioDataUrl.startsWith('data:audio/')) {
    return {
      kind: 'native_audio',
      streamUrl: params.audioDataUrl,
      downloadUrl: params.audioDataUrl,
      fileName: safeName,
    };
  }

  const ext = (params.audioExternalUrl || '').trim();
  if (ext.startsWith('https://')) {
    const driveId = extractGoogleDriveFileId(ext);
    const mp3Name = safeName.toLowerCase().endsWith('.mp3') ? safeName : `${safeName}.mp3`;
    if (driveId) {
      return {
        kind: 'gdrive_embed',
        streamUrl: `https://drive.google.com/file/d/${driveId}/preview`,
        downloadUrl: `/api/download-drive?id=${encodeURIComponent(driveId)}&name=${encodeURIComponent(mp3Name)}`,
        fileName: mp3Name,
      };
    }
    return {
      kind: 'native_audio',
      streamUrl: ext,
      downloadUrl: ext,
      fileName: mp3Name,
    };
  }

  return { kind: 'none', streamUrl: '', downloadUrl: '', fileName: safeName };
}

export function triggerAudioFileDownload(source: ResolvedAudioSource): void {
  if (source.kind === 'none' || !source.downloadUrl) return;

  const clickDownloadLink = (href: string, name: string, revokeAfter = false) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revokeAfter) {
      setTimeout(() => URL.revokeObjectURL(href), 2500);
    }
  };

  if (source.downloadUrl.startsWith('data:')) {
    try {
      const match = source.downloadUrl.match(/^data:([^;,]+)?;base64,(.+)$/i);
      if (match) {
        const mime = match[1] || 'audio/mpeg';
        const binary = atob(match[2]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mime });
        clickDownloadLink(URL.createObjectURL(blob), source.fileName, true);
        return;
      }
    } catch {
      // Fallback below
    }
    clickDownloadLink(source.downloadUrl, source.fileName);
    return;
  }

  if (source.downloadUrl.startsWith('/api/download-drive')) {
    clickDownloadLink(source.downloadUrl, source.fileName);
    return;
  }

  const extLink = document.createElement('a');
  extLink.href = source.downloadUrl;
  extLink.download = source.fileName;
  extLink.target = '_blank';
  extLink.rel = 'noopener noreferrer';
  document.body.appendChild(extLink);
  extLink.click();
  document.body.removeChild(extLink);
}

export function parseSimpleQuizJson(raw?: string): SimpleQuizQuestion[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx): SimpleQuizQuestion | null => {
        if (!item || typeof item !== 'object') return null;
        const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
        const options = Array.isArray(item.options)
          ? item.options.map((o: unknown) => String(o || '').trim()).filter(Boolean).slice(0, 4)
          : [];
        const correctIndex = Number(item.correctIndex);
        if (!prompt || options.length < 2 || !Number.isFinite(correctIndex)) return null;
        return {
          id: typeof item.id === 'string' && item.id ? item.id : `q_${idx + 1}`,
          prompt,
          audioText: typeof item.audioText === 'string' ? item.audioText.trim() : undefined,
          options,
          correctIndex: Math.max(0, Math.min(options.length - 1, Math.floor(correctIndex))),
          explanationAr:
            typeof item.explanationAr === 'string' ? item.explanationAr.trim() : undefined,
        };
      })
      .filter((x): x is SimpleQuizQuestion => Boolean(x));
  } catch {
    return [];
  }
}

export function getSpeechLangTag(track?: LanguageTrack): string {
  if (track === 'it') return 'it-IT';
  if (track === 'tr') return 'tr-TR';
  return 'de-DE';
}
