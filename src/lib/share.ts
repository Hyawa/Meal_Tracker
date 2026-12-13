import { Capacitor } from '@capacitor/core';
import { getDesktopBridge } from '@/lib/desktop';

export interface ShareFileInput {
  filename: string;
  content: string;
  mime: string;
  title: string;
}

export type ShareFileResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export async function shareTextFile({
  filename,
  content,
  mime,
  title,
}: ShareFileInput): Promise<ShareFileResult> {
  const desktop = getDesktopBridge();
  if (desktop) {
    try {
      const result = await desktop.files.save({ filename, content });
      if (result === 'cancelled') return 'cancelled';
      return result === 'saved' ? 'downloaded' : 'failed';
    } catch (error) {
      console.error('Falha ao salvar arquivo no desktop.', error);
      return 'failed';
    }
  }

  if (Capacitor.isNativePlatform()) {
    try {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const written = await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title,
        dialogTitle: title,
        url: written.uri,
      });
      return 'shared';
    } catch (error) {
      if (isAbortError(error)) return 'cancelled';
      console.error('Falha ao compartilhar arquivo.', error);
      return 'failed';
    }
  }

  try {
    const blob = new Blob([content], { type: mime });
    const file = new File([blob], filename, { type: mime });
    const navigatorWithShare = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
      share?: (data?: ShareData) => Promise<void>;
    };

    if (
      typeof navigatorWithShare.share === 'function' &&
      navigatorWithShare.canShare?.({ files: [file] })
    ) {
      await navigatorWithShare.share({ files: [file], title });
      return 'shared';
    }

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return 'downloaded';
  } catch (error) {
    if (isAbortError(error)) return 'cancelled';
    console.error('Falha ao exportar arquivo.', error);
    return 'failed';
  }
}
