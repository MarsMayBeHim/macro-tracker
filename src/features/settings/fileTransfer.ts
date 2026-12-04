/** True on iPhone/iPad, including iPadOS which reports itself as a Mac. */
function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export type SaveResult = 'saved' | 'cancelled';

/**
 * Hands a file to the user. On iOS a blob download inside a Home Screen app opens a
 * dead-end preview, so we use the share sheet ("Save to Files") there. Elsewhere, a normal download.
 */
export async function saveFile(file: File): Promise<SaveResult> {
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return 'saved';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Fall through to a regular download if sharing fails for another reason.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
