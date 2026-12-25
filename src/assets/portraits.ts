import type { AiExpression, CharacterConfig } from '../data';
import { buildCharacterSvg, svgToDataUri } from './svgs';

import minhPortrait from './characters/processed/minh-sai-gon-portrait.png';
import minhToken from './characters/processed/minh-sai-gon-token.png';
import coSauPortrait from './characters/processed/co-sau-portrait.png';
import coSauToken from './characters/processed/co-sau-token.png';
import chuTuPortrait from './characters/processed/chu-tu-portrait.png';
import chuTuToken from './characters/processed/chu-tu-token.png';
import anhBayPortrait from './characters/processed/anh-bay-portrait.png';
import anhBayToken from './characters/processed/anh-bay-token.png';

interface CharacterAssetEntry {
  default: string;
  token: string;
  expressions?: Partial<Record<AiExpression, string>>;
}

/**
 * Nơi cấu hình duy nhất cho chân dung (256×256) và ảnh quân cờ cắt sát mặt (96×96).
 * Khi muốn thay ảnh mới hoặc thêm ảnh theo biểu cảm riêng, chỉ cần sửa tại đây.
 */
export const PORTRAIT_ASSETS: Partial<Record<string, CharacterAssetEntry>> = {
  player_main: {
    default: minhPortrait,
    token: minhToken,
  },
  co_sau: {
    default: coSauPortrait,
    token: coSauToken,
  },
  chu_tu: {
    default: chuTuPortrait,
    token: chuTuToken,
  },
  anh_bay: {
    default: anhBayPortrait,
    token: anhBayToken,
  },
};

/**
 * Trả về URI ảnh chân dung nhân vật (256×256 PNG đã tách nền, tự lùi về SVG nếu thiếu).
 */
export function getCharacterPortraitSrc(
  character: CharacterConfig,
  size = 256,
  expression: AiExpression = 'neutral',
): string {
  const entry = PORTRAIT_ASSETS[character.id];
  const fileUrl = entry?.expressions?.[expression] ?? entry?.default;
  if (fileUrl) {
    return fileUrl;
  }
  return svgToDataUri(buildCharacterSvg(character, size, expression));
}

/**
 * Trả về URI ảnh quân cờ cắt sát mặt (96×96 PNG nền tròn pastel).
 */
export function getCharacterTokenSrc(character: CharacterConfig, size = 96): string {
  const entry = PORTRAIT_ASSETS[character.id];
  if (entry?.token) {
    return entry.token;
  }
  return getCharacterPortraitSrc(character, size, 'neutral');
}
