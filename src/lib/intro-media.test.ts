import { describe, expect, it } from 'vitest';
import { INTRO_MAX_BYTES, validateIntroFile } from './intro-media';
describe('intro media uploads', () => {
  it.each(['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])('accepts supported media %s', type => {
    expect(validateIntroFile({ type, size: 1000 })).toBeNull();
  });
  it('rejects unsupported files', () => expect(validateIntroFile({ type: 'application/pdf', size: 1000 })).not.toBeNull());
  it('rejects empty files', () => expect(validateIntroFile({ type: 'video/mp4', size: 0 })).not.toBeNull());
  it('rejects files over the upload limit', () => {
    expect(validateIntroFile({ type: 'video/mp4', size: INTRO_MAX_BYTES })).toBeNull();
    expect(validateIntroFile({ type: 'video/mp4', size: INTRO_MAX_BYTES + 1 })).not.toBeNull();
  });
});
