export const INTRO_MAX_BYTES = 100 * 1024 * 1024;
export const INTRO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
export function validateIntroFile(file: Pick<File, 'type' | 'size'>): string | null {
  if (!INTRO_TYPES.includes(file.type)) return 'Choose a JPG, PNG, WebP, GIF, MP4, WebM or MOV file.';
  if (file.size > INTRO_MAX_BYTES) return 'Choose a file smaller than 100 MB.';
  if (!file.size) return 'This file is empty. Choose another file.';
  return null;
}
