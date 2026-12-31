/**
 * Nguồn biến CSS dùng chung cho cả DOM và Phaser 3.
 * Mọi giá trị gốc khai báo tại :root trong src/ui/styles.css.
 */

export interface ThemeTokens {
  bgSkyTop: string;
  bgSkyMid: string;
  bgSkyBot: string;
  surfacePaper: string;
  surfaceWell: string;
  surfaceMortgaged: string;
  surfaceBoardInner: string;
  inkOutline: string;
  headerEspresso: string;
  textMain: string;
  textMuted: string;
  lineSoft: string;
  ctaPrimary: string;
  ctaPrimaryBase: string;
  ctaConfirm: string;
  ctaConfirmBase: string;
  ctaWarn: string;
  ctaWarnSoft: string;
  ctaDanger: string;
  ctaDangerBase: string;
  fontTitle: string;
  fontBody: string;
  tileGoBg: string;
  tileJailBg: string;
  tileJailCellBg: string;
  tileJailVisitBg: string;
  tileParkingBg: string;
  tileGoToJailBg: string;
  tileChanceBg: string;
  tileFateBg: string;
  tileTaxBg: string;
  tileStationBg: string;
  tileUtilityBg: string;
}

const FALLBACK_TOKENS: ThemeTokens = {
  bgSkyTop: '#D5EAF6',
  bgSkyMid: '#E7F2F7',
  bgSkyBot: '#F6EDDA',
  surfacePaper: '#FFF9EC',
  surfaceWell: '#F6EBD4',
  surfaceMortgaged: '#ECE5D8',
  surfaceBoardInner: '#F4EEDB',
  inkOutline: '#2B211E',
  headerEspresso: '#3A2C27',
  textMain: '#2B211E',
  textMuted: '#645850',
  lineSoft: '#D9CBB3',
  ctaPrimary: '#1B85C9',
  ctaPrimaryBase: '#115C8D',
  ctaConfirm: '#1F9D63',
  ctaConfirmBase: '#146B43',
  ctaWarn: '#F2A900',
  ctaWarnSoft: '#FFF3C4',
  ctaDanger: '#D94336',
  ctaDangerBase: '#A32A20',
  fontTitle: '"Baloo 2", "Be Vietnam Pro", system-ui, sans-serif',
  fontBody: '"Be Vietnam Pro", system-ui, -apple-system, sans-serif',
  tileGoBg: '#DCF3E6',
  tileJailBg: '#F6EBD4',
  tileJailCellBg: '#FBE0DC',
  tileJailVisitBg: '#EFE5D1',
  tileParkingBg: '#E4F1F8',
  tileGoToJailBg: '#FCE8D5',
  tileChanceBg: '#FFF3C4',
  tileFateBg: '#EDE5F8',
  tileTaxBg: '#FBE0DC',
  tileStationBg: '#F2ECE1',
  tileUtilityBg: '#E4F1F8',
};

function readCssVar(style: CSSStyleDeclaration | null, name: string, fallback: string): string {
  if (!style) return fallback;
  const val = style.getPropertyValue(name).trim();
  return val || fallback;
}

export function readThemeTokens(): ThemeTokens {
  const style =
    typeof window !== 'undefined' && typeof document !== 'undefined'
      ? window.getComputedStyle(document.documentElement)
      : null;

  return {
    bgSkyTop: readCssVar(style, '--bg-sky-top', FALLBACK_TOKENS.bgSkyTop),
    bgSkyMid: readCssVar(style, '--bg-sky-mid', FALLBACK_TOKENS.bgSkyMid),
    bgSkyBot: readCssVar(style, '--bg-sky-bot', FALLBACK_TOKENS.bgSkyBot),
    surfacePaper: readCssVar(style, '--surface-paper', FALLBACK_TOKENS.surfacePaper),
    surfaceWell: readCssVar(style, '--surface-well', FALLBACK_TOKENS.surfaceWell),
    surfaceMortgaged: readCssVar(style, '--surface-mortgaged', FALLBACK_TOKENS.surfaceMortgaged),
    surfaceBoardInner: readCssVar(style, '--surface-board-inner', FALLBACK_TOKENS.surfaceBoardInner),
    inkOutline: readCssVar(style, '--ink-outline', FALLBACK_TOKENS.inkOutline),
    headerEspresso: readCssVar(style, '--header-espresso', FALLBACK_TOKENS.headerEspresso),
    textMain: readCssVar(style, '--text-main', FALLBACK_TOKENS.textMain),
    textMuted: readCssVar(style, '--text-muted', FALLBACK_TOKENS.textMuted),
    lineSoft: readCssVar(style, '--line-soft', FALLBACK_TOKENS.lineSoft),
    ctaPrimary: readCssVar(style, '--cta-primary', FALLBACK_TOKENS.ctaPrimary),
    ctaPrimaryBase: readCssVar(style, '--cta-primary-base', FALLBACK_TOKENS.ctaPrimaryBase),
    ctaConfirm: readCssVar(style, '--cta-confirm', FALLBACK_TOKENS.ctaConfirm),
    ctaConfirmBase: readCssVar(style, '--cta-confirm-base', FALLBACK_TOKENS.ctaConfirmBase),
    ctaWarn: readCssVar(style, '--cta-warn', FALLBACK_TOKENS.ctaWarn),
    ctaWarnSoft: readCssVar(style, '--cta-warn-soft', FALLBACK_TOKENS.ctaWarnSoft),
    ctaDanger: readCssVar(style, '--cta-danger', FALLBACK_TOKENS.ctaDanger),
    ctaDangerBase: readCssVar(style, '--cta-danger-base', FALLBACK_TOKENS.ctaDangerBase),
    fontTitle: readCssVar(style, '--font-title', FALLBACK_TOKENS.fontTitle),
    fontBody: readCssVar(style, '--font-body', FALLBACK_TOKENS.fontBody),
    tileGoBg: readCssVar(style, '--tile-go-bg', FALLBACK_TOKENS.tileGoBg),
    tileJailBg: readCssVar(style, '--tile-jail-bg', FALLBACK_TOKENS.tileJailBg),
    tileJailCellBg: readCssVar(style, '--tile-jail-cell-bg', FALLBACK_TOKENS.tileJailCellBg),
    tileJailVisitBg: readCssVar(style, '--tile-jail-visit-bg', FALLBACK_TOKENS.tileJailVisitBg),
    tileParkingBg: readCssVar(style, '--tile-parking-bg', FALLBACK_TOKENS.tileParkingBg),
    tileGoToJailBg: readCssVar(style, '--tile-go-to-jail-bg', FALLBACK_TOKENS.tileGoToJailBg),
    tileChanceBg: readCssVar(style, '--tile-chance-bg', FALLBACK_TOKENS.tileChanceBg),
    tileFateBg: readCssVar(style, '--tile-fate-bg', FALLBACK_TOKENS.tileFateBg),
    tileTaxBg: readCssVar(style, '--tile-tax-bg', FALLBACK_TOKENS.tileTaxBg),
    tileStationBg: readCssVar(style, '--tile-station-bg', FALLBACK_TOKENS.tileStationBg),
    tileUtilityBg: readCssVar(style, '--tile-utility-bg', FALLBACK_TOKENS.tileUtilityBg),
  };
}

export function cssHexToNumber(hex: string, fallback = 0x2b211e): number {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return Number.parseInt(cleaned, 16);
}
