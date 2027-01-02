import bankruptWavUrl from '../assets/sounds/bankrupt.wav';
import buyPropertyWavUrl from '../assets/sounds/buy-property.wav';
import collectStartMoneyWavUrl from '../assets/sounds/collect-start-money.wav';
import gamblingMp3Url from '../assets/sounds/gambling.mp3';
import payRentWavUrl from '../assets/sounds/pay-rent.wav';
import receiveRentWavUrl from '../assets/sounds/receive-rent.wav';

export const AUDIO_SETTINGS_STORAGE_KEY = 'tpsg_audio_settings';
const LEGACY_MUTE_STORAGE_KEY = 'tpsg_sound_muted';
const ACHIEVEMENT_MP3_URL = '/sounds/steam-achievement.mp3';

export type AudioSpeed = 1 | 2 | 4;

export interface AudioSettings {
  sfxMuted: boolean;
  musicMuted: boolean;
  sfxVolume: number;
  musicVolume: number;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  sfxMuted: false,
  musicMuted: false,
  sfxVolume: 0.75,
  musicVolume: 0.3,
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function parseAudioSettings(
  rawSettings: string | null,
  legacyMutedRaw?: string | null,
): AudioSettings {
  if (rawSettings) {
    try {
      const obj = JSON.parse(rawSettings) as Partial<Record<keyof AudioSettings, unknown>>;
      if (obj && typeof obj === 'object') {
        return {
          sfxMuted: typeof obj.sfxMuted === 'boolean' ? obj.sfxMuted : DEFAULT_AUDIO_SETTINGS.sfxMuted,
          musicMuted:
            typeof obj.musicMuted === 'boolean' ? obj.musicMuted : DEFAULT_AUDIO_SETTINGS.musicMuted,
          sfxVolume:
            typeof obj.sfxVolume === 'number' ? clampVolume(obj.sfxVolume) : DEFAULT_AUDIO_SETTINGS.sfxVolume,
          musicVolume:
            typeof obj.musicVolume === 'number'
              ? clampVolume(obj.musicVolume)
              : DEFAULT_AUDIO_SETTINGS.musicVolume,
        };
      }
    } catch {
      // Fallback sang mặc định nếu dữ liệu hỏng
    }
  }

  if (legacyMutedRaw === '1') {
    return {
      ...DEFAULT_AUDIO_SETTINGS,
      sfxMuted: true,
      musicMuted: true,
    };
  }
  return { ...DEFAULT_AUDIO_SETTINGS };
}

export function getEffectiveSfxCooldown(
  baseMs: number,
  speed: AudioSpeed,
  skipAnimations: boolean,
): number {
  if (skipAnimations) return Math.max(baseMs, 520);
  if (speed === 4) return Math.max(baseMs, 320);
  if (speed === 2) return Math.max(baseMs, 180);
  return Math.max(0, baseMs);
}

export function shouldThrottleSfx(
  lastPlayedMs: number,
  nowMs: number,
  minIntervalMs: number,
): boolean {
  if (lastPlayedMs <= 0) return false;
  return nowMs - lastPlayedMs < minIntervalMs;
}

type WavSfxKey = 'buy' | 'pay_rent' | 'receive_rent' | 'collect_go' | 'bankrupt';

const WAV_URLS: Record<WavSfxKey, string> = {
  buy: buyPropertyWavUrl,
  pay_rent: payRentWavUrl,
  receive_rent: receiveRentWavUrl,
  collect_go: collectStartMoneyWavUrl,
  bankrupt: bankruptWavUrl,
};

let currentSettings: AudioSettings = loadSettingsFromStorage();
let currentSpeed: AudioSpeed = 1;
let currentSkipAnimations = false;
let audioUnlocked = false;
let gestureBound = false;

let sharedCtx: AudioContext | null = null;
let sfxGainNode: GainNode | null = null;
let musicGainNode: GainNode | null = null;
let bgmTimerId: number | null = null;
let bgmStepIndex = 0;

const wavCache = new Map<string, HTMLAudioElement>();
const lastPlayedByKey = new Map<string, number>();
let crateSpinAudio: HTMLAudioElement | null = null;

function loadSettingsFromStorage(): AudioSettings {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return parseAudioSettings(
        window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY),
        window.localStorage.getItem(LEGACY_MUTE_STORAGE_KEY),
      );
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_AUDIO_SETTINGS };
}

function saveSettingsToStorage(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(currentSettings));
      window.localStorage.setItem(
        LEGACY_MUTE_STORAGE_KEY,
        currentSettings.sfxMuted && currentSettings.musicMuted ? '1' : '0',
      );
    }
  } catch {
    // ignore storage errors
  }
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedCtx = new AudioCtx();
      sfxGainNode = sharedCtx.createGain();
      musicGainNode = sharedCtx.createGain();
      sfxGainNode.gain.value = currentSettings.sfxMuted ? 0 : currentSettings.sfxVolume;
      musicGainNode.gain.value = currentSettings.musicMuted ? 0 : currentSettings.musicVolume;
      sfxGainNode.connect(sharedCtx.destination);
      musicGainNode.connect(sharedCtx.destination);
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended' && audioUnlocked) {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function applyGainLevels(): void {
  const ctx = sharedCtx;
  if (ctx && sfxGainNode && musicGainNode) {
    const now = ctx.currentTime;
    sfxGainNode.gain.setTargetAtTime(
      currentSettings.sfxMuted ? 0 : currentSettings.sfxVolume,
      now,
      0.02,
    );
    musicGainNode.gain.setTargetAtTime(
      currentSettings.musicMuted ? 0 : currentSettings.musicVolume,
      now,
      0.04,
    );
  }
  wavCache.forEach((audio) => {
    audio.volume = currentSettings.sfxMuted ? 0 : currentSettings.sfxVolume;
  });
}

function canPlaySfxKey(key: string, baseCooldownMs: number): boolean {
  if (currentSettings.sfxMuted || currentSettings.sfxVolume <= 0.001) return false;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const last = lastPlayedByKey.get(key) ?? 0;
  const cooldown = getEffectiveSfxCooldown(baseCooldownMs, currentSpeed, currentSkipAnimations);
  if (shouldThrottleSfx(last, now, cooldown)) {
    return false;
  }
  lastPlayedByKey.set(key, now);
  return true;
}

function playWav(key: WavSfxKey, volumeScale = 1, baseCooldownMs = 140): void {
  if (!canPlaySfxKey(`wav:${key}`, baseCooldownMs)) return;
  try {
    let audio = wavCache.get(key);
    if (!audio) {
      audio = new Audio(WAV_URLS[key]);
      audio.preload = 'auto';
      wavCache.set(key, audio);
    }
    // Không chồng dồn trên cùng 1 loại âm: tua lại và phát sạch
    audio.currentTime = 0;
    audio.volume = clampVolume(currentSettings.sfxVolume * volumeScale);
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  } catch {
    // ignore audio playback errors
  }
}

export function getAudioSettings(): AudioSettings {
  return { ...currentSettings };
}

export function setSfxMuted(muted: boolean): void {
  currentSettings = { ...currentSettings, sfxMuted: muted };
  saveSettingsToStorage();
  applyGainLevels();
}

export function setMusicMuted(muted: boolean): void {
  currentSettings = { ...currentSettings, musicMuted: muted };
  saveSettingsToStorage();
  applyGainLevels();
  if (!muted && audioUnlocked) {
    startBackgroundMusicLoop();
  }
}

export function setSfxVolume(volume: number): void {
  const clamped = clampVolume(volume);
  currentSettings = {
    ...currentSettings,
    sfxVolume: clamped,
    sfxMuted: clamped <= 0.001 ? true : currentSettings.sfxMuted && clamped > 0.001 ? false : currentSettings.sfxMuted,
  };
  saveSettingsToStorage();
  applyGainLevels();
}

export function setMusicVolume(volume: number): void {
  const clamped = clampVolume(volume);
  currentSettings = {
    ...currentSettings,
    musicVolume: clamped,
    musicMuted: clamped <= 0.001 ? true : currentSettings.musicMuted && clamped > 0.001 ? false : currentSettings.musicMuted,
  };
  saveSettingsToStorage();
  applyGainLevels();
  if (!currentSettings.musicMuted && audioUnlocked && clamped > 0.001) {
    startBackgroundMusicLoop();
  }
}

export function isSoundMuted(): boolean {
  return currentSettings.sfxMuted && currentSettings.musicMuted;
}

export function setSoundMuted(muted: boolean): void {
  currentSettings = {
    ...currentSettings,
    sfxMuted: muted,
    musicMuted: muted,
  };
  saveSettingsToStorage();
  applyGainLevels();
  if (!muted && audioUnlocked) {
    startBackgroundMusicLoop();
  }
}

export function setAudioPlaybackOptions(speed: AudioSpeed, skipAnimations: boolean): void {
  currentSpeed = speed;
  currentSkipAnimations = skipAnimations;
}

/** Chỉ mở khóa AudioContext và phát nhạc nền sau cú bấm/phím đầu tiên của người chơi. */
export function bindAudioUnlockOnFirstGesture(): void {
  if (typeof window === 'undefined' || gestureBound) return;
  gestureBound = true;

  const unlock = (): void => {
    audioUnlocked = true;
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (!currentSettings.musicMuted && currentSettings.musicVolume > 0.001) {
      startBackgroundMusicLoop();
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

// Vòng lặp nhạc nền nhẹ kiểu ngũ cung Sài Gòn (marimba ấm + pad dịu, lọc thông thấp)
const BGM_STEP_MS = 520;
const BGM_MELODY_FREQS: readonly (number | null)[] = [
  // Ô 1-2: C5-D5-E5-G5
  523.25, null, 587.33, 659.25, 783.99, null, 659.25, null,
  // Ô 3-4: A4-C5-D5-E5
  440.0, null, 523.25, 587.33, 659.25, null, 523.25, null,
  // Ô 5-6: G4-A4-C5-D5
  392.0, null, 440.0, 523.25, 587.33, null, 523.25, null,
  // Ô 7-8: E5-D5-C5 (kết êm quay về ô 1)
  659.25, null, 587.33, null, 523.25, null, null, null,
];
const BGM_CHORDS: Record<number, readonly number[]> = {
  0: [261.63, 329.63, 392.0], // C major
  8: [220.0, 261.63, 329.63], // Am
  16: [196.0, 246.94, 293.66], // G
  24: [174.61, 220.0, 261.63], // F -> warm cadence
};

function scheduleBgmStep(): void {
  if (!audioUnlocked || currentSettings.musicMuted || currentSettings.musicVolume <= 0.001) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const ctx = ensureAudioContext();
  if (!ctx || !musicGainNode || ctx.state !== 'running') return;

  const step = bgmStepIndex % BGM_MELODY_FREQS.length;
  bgmStepIndex += 1;
  const now = ctx.currentTime + 0.02;

  // Pad hợp âm dịu mỗi 8 nhịp
  const chord = BGM_CHORDS[step];
  if (chord) {
    for (const freq of chord) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(580, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.38);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.9);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(musicGainNode);
      osc.start(now);
      osc.stop(now + 4.0);
    }
  }

  // Nốt marimba/kalimba ấm
  const noteFreq = BGM_MELODY_FREQS[step];
  if (noteFreq) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(noteFreq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1050, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(musicGainNode);
    osc.start(now);
    osc.stop(now + 0.6);
  }
}

export function startBackgroundMusicLoop(): void {
  if (typeof window === 'undefined' || bgmTimerId !== null) return;
  bgmTimerId = window.setInterval(() => {
    scheduleBgmStep();
  }, BGM_STEP_MS);
  scheduleBgmStep();
}

export function stopBackgroundMusicLoop(): void {
  if (bgmTimerId !== null && typeof window !== 'undefined') {
    window.clearInterval(bgmTimerId);
    bgmTimerId = null;
  }
}

// ===== 5 SFX từ file WAV có sẵn trong src/assets/sounds/ =====
export function playBuyPropertySfx(): void {
  playWav('buy', 0.85, 160);
}

export function playPayRentSfx(): void {
  playWav('pay_rent', 0.85, 180);
}

export function playReceiveRentSfx(): void {
  playWav('receive_rent', 0.85, 180);
}

export function playCollectStartMoneySfx(): void {
  playWav('collect_go', 0.85, 250);
}

export function playBankruptSfx(): void {
  playWav('bankrupt', 0.9, 300);
}

/** Âm thanh quay hòm kiểu CS2 (gambling.mp3 trong src/assets/sounds/). */
export function playCrateSpinSound(): void {
  stopCrateSpinSound();
  if (currentSkipAnimations || currentSettings.sfxMuted || currentSettings.sfxVolume <= 0.001) {
    return;
  }
  try {
    if (!crateSpinAudio) {
      crateSpinAudio = new Audio(gamblingMp3Url);
      crateSpinAudio.preload = 'auto';
    }
    crateSpinAudio.currentTime = 0;
    crateSpinAudio.playbackRate = currentSpeed === 4 ? 1.8 : currentSpeed === 2 ? 1.3 : 1;
    crateSpinAudio.volume = clampVolume(currentSettings.sfxVolume * 0.85);
    const p = crateSpinAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  } catch {
    // ignore playback errors
  }
}

export function stopCrateSpinSound(): void {
  if (!crateSpinAudio) return;
  try {
    crateSpinAudio.pause();
    crateSpinAudio.currentTime = 0;
  } catch {
    // ignore
  }
}

export function playCrateRevealSfx(tierRank: number): void {
  if (currentSkipAnimations) return;
  if (!canPlaySfxKey('synth:crate_reveal', 200)) return;
  const ctx = ensureAudioContext();
  if (!ctx || !sfxGainNode) return;
  const now = ctx.currentTime;
  const notes =
    tierRank >= 5
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : tierRank >= 3
        ? [523.25, 659.25, 987.77]
        : [440, 659.25];
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.06;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = tierRank >= 4 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    osc.connect(gain);
    gain.connect(sfxGainNode!);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

// ===== 4 SFX tự tổng hợp bằng Web Audio =====
export function playDiceRollSfx(): void {
  if (currentSkipAnimations) return;
  if (!canPlaySfxKey('synth:dice', 180)) return;
  const ctx = ensureAudioContext();
  if (!ctx || !sfxGainNode) return;
  const now = ctx.currentTime;
  const clicks = currentSpeed === 4 ? 2 : 3;
  const gap = currentSpeed === 4 ? 0.045 : 0.065;

  for (let i = 0; i < clicks; i += 1) {
    const t = now + i * gap;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280 + i * 70, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.045);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(gain);
    gain.connect(sfxGainNode);
    osc.start(t);
    osc.stop(t + 0.06);
  }
}

export function playDoubleRollSfx(): void {
  if (currentSkipAnimations) return;
  if (!canPlaySfxKey('synth:double', 260)) return;
  const ctx = ensureAudioContext();
  if (!ctx || !sfxGainNode) return;
  const now = ctx.currentTime;
  const notes = [587.33, 880, 1174.66]; // D5 -> A5 -> D6
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(gain);
    gain.connect(sfxGainNode!);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}

export function playBuildHouseSfx(isHotel = false): void {
  if (currentSkipAnimations && !isHotel) return;
  if (!canPlaySfxKey(isHotel ? 'synth:hotel' : 'synth:house', isHotel ? 280 : 180)) return;
  const ctx = ensureAudioContext();
  if (!ctx || !sfxGainNode) return;
  const now = ctx.currentTime;

  if (isHotel) {
    // Cao ốc: hợp âm ấm dày + nhịp trầm nhẹ
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.03;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain);
      gain.connect(sfxGainNode!);
      osc.start(t);
      osc.stop(t + 0.48);
    });
    return;
  }

  // Nhà thường: tiếng "cộc" gỗ + nốt bật nhẹ
  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(190, now);
  thud.frequency.exponentialRampToValueAtTime(75, now + 0.09);
  thudGain.gain.setValueAtTime(0.0001, now);
  thudGain.gain.linearRampToValueAtTime(0.28, now + 0.01);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  thud.connect(thudGain);
  thudGain.connect(sfxGainNode);
  thud.start(now);
  thud.stop(now + 0.14);

  const pop = ctx.createOscillator();
  const popGain = ctx.createGain();
  pop.type = 'triangle';
  pop.frequency.setValueAtTime(523.25, now + 0.04);
  pop.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
  popGain.gain.setValueAtTime(0.0001, now + 0.04);
  popGain.gain.linearRampToValueAtTime(0.14, now + 0.055);
  popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  pop.connect(popGain);
  popGain.connect(sfxGainNode);
  pop.start(now + 0.04);
  pop.stop(now + 0.24);
}

export function playVictorySfx(): void {
  if (!canPlaySfxKey('synth:victory', 800)) return;
  const ctx = ensureAudioContext();
  if (!ctx || !sfxGainNode) return;
  const now = ctx.currentTime;
  const fanfare = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  fanfare.forEach((freq, idx) => {
    const t = now + idx * 0.085;
    const isLast = idx === fanfare.length - 1;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isLast ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(isLast ? 0.22 : 0.16, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (isLast ? 0.72 : 0.28));
    osc.connect(gain);
    gain.connect(sfxGainNode!);
    osc.start(t);
    osc.stop(t + (isLast ? 0.75 : 0.3));
  });
}

function playFallbackTing(): void {
  const ctx = ensureAudioContext();
  if (!ctx || !sfxGainNode) return;
  const now = ctx.currentTime;
  const notes = [880, 1174.66];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.09);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.09 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.45);
    osc.connect(gain);
    gain.connect(sfxGainNode!);
    osc.start(now + idx * 0.09);
    osc.stop(now + idx * 0.09 + 0.48);
  });
}

export function playAchievementSound(): void {
  if (!canPlaySfxKey('achievement', 400)) return;
  try {
    const audio = new Audio(ACHIEVEMENT_MP3_URL);
    audio.volume = clampVolume(currentSettings.sfxVolume * 0.9);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        playFallbackTing();
      });
    }
  } catch {
    playFallbackTing();
  }
}
