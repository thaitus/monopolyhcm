import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AUDIO_SETTINGS,
  clampVolume,
  getEffectiveSfxCooldown,
  parseAudioSettings,
  shouldThrottleSfx,
} from '../src/ui/audio';

describe('Cài đặt âm thanh & chống chồng dồn SFX ở 4× / Bỏ qua', () => {
  it('kẹp âm lượng về [0, 1] và xử lý an toàn giá trị không hợp lệ', () => {
    expect(clampVolume(-0.4)).toBe(0);
    expect(clampVolume(0.65)).toBe(0.65);
    expect(clampVolume(2.5)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(0);
    expect(clampVolume(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('đọc/khôi phục cài đặt nhạc & SFX riêng, tương thích khóa mute cũ và tự hồi phục khi hỏng', () => {
    expect(parseAudioSettings(null, null)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings(null, '1')).toEqual({
      ...DEFAULT_AUDIO_SETTINGS,
      sfxMuted: true,
      musicMuted: true,
    });
    expect(
      parseAudioSettings(
        JSON.stringify({ sfxMuted: true, musicMuted: false, sfxVolume: 0.4, musicVolume: 1.8 }),
        '0',
      ),
    ).toEqual({
      sfxMuted: true,
      musicMuted: false,
      sfxVolume: 0.4,
      musicVolume: 1,
    });
    expect(parseAudioSettings('{broken-json', null)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('tăng cooldown SFX khi bật 2×, 4× hoặc Bỏ qua để âm không chồng dồn', () => {
    expect(getEffectiveSfxCooldown(120, 1, false)).toBe(120);
    expect(getEffectiveSfxCooldown(120, 2, false)).toBe(180);
    expect(getEffectiveSfxCooldown(120, 4, false)).toBe(320);
    expect(getEffectiveSfxCooldown(120, 4, true)).toBe(520);
    expect(getEffectiveSfxCooldown(600, 4, true)).toBe(600);

    expect(shouldThrottleSfx(0, 100, 320)).toBe(false);
    expect(shouldThrottleSfx(1000, 1150, 320)).toBe(true);
    expect(shouldThrottleSfx(1000, 1320, 320)).toBe(false);
  });
});
