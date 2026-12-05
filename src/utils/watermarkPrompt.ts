import type { Lang } from '../types';
import {
  getSavedStudentIdentity,
  hasCompleteStudentIdentity,
  saveStudentIdentity,
  type StudentIdentity,
} from './analyticsAndUnlock';

export interface WatermarkPromptRequest {
  lang: Lang;
  itemTitle: string;
  brandHeader: string;
  initialName: string;
  initialPhone: string;
  resolve: (result: StudentIdentity | null) => void;
}

export interface DownloadProgressNotice {
  active: boolean;
  message: string;
}

type PromptListener = (req: WatermarkPromptRequest | null) => void;
type ProgressListener = (notice: DownloadProgressNotice) => void;

let promptListener: PromptListener | null = null;
let progressListener: ProgressListener | null = null;

export function registerWatermarkPromptListener(listener: PromptListener): () => void {
  promptListener = listener;
  return () => {
    if (promptListener === listener) {
      promptListener = null;
    }
  };
}

export function registerDownloadProgressListener(listener: ProgressListener): () => void {
  progressListener = listener;
  return () => {
    if (progressListener === listener) {
      progressListener = null;
    }
  };
}

export function emitDownloadProgress(active: boolean, message = ''): void {
  progressListener?.({ active, message });
}

/**
 * Ensures we have the student's Name & Phone before generating/downloading a protected PDF.
 * If already saved in localStorage, resolves synchronously without showing any UI.
 */
export function ensureStudentWatermarkIdentity(params: {
  lang: Lang;
  itemTitle: string;
  brandHeader: string;
}): Promise<StudentIdentity | null> {
  const saved = getSavedStudentIdentity();
  if (hasCompleteStudentIdentity(saved)) {
    return Promise.resolve(saved);
  }

  if (!promptListener) {
    // Headless or listener not mounted yet: proceed gracefully with brand-only or saved partial
    return Promise.resolve(saved);
  }

  return new Promise<StudentIdentity | null>((resolve) => {
    promptListener?.({
      lang: params.lang,
      itemTitle: params.itemTitle,
      brandHeader: params.brandHeader,
      initialName: saved.name,
      initialPhone: saved.phone,
      resolve: (chosen) => {
        if (chosen && chosen.name.trim()) {
          saveStudentIdentity(chosen.name, chosen.phone);
        }
        resolve(chosen);
      },
    });
  });
}
