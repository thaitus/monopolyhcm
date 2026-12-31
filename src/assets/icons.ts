/**
 * Bộ icon SVG đồng nhất nét mực #2B211E (dày 1.8px, bo tròn đầu nét)
 * dùng chung cho DOM (HUD, modal) và Phaser (texture SVG trên ô bàn cờ).
 */

export type IconName =
  | 'house'
  | 'hotel'
  | 'building'
  | 'gavel'
  | 'trade'
  | 'bank'
  | 'coin'
  | 'money_bag'
  | 'money_wing'
  | 'dice'
  | 'trophy'
  | 'save'
  | 'folder'
  | 'upload'
  | 'download'
  | 'trash'
  | 'refresh'
  | 'sound_on'
  | 'sound_off'
  | 'lock'
  | 'unlock'
  | 'check'
  | 'check_circle'
  | 'close'
  | 'warn'
  | 'alert'
  | 'bolt'
  | 'shield'
  | 'compass'
  | 'clock'
  | 'hourglass'
  | 'card'
  | 'chance'
  | 'fate'
  | 'scroll'
  | 'target'
  | 'sparkle'
  | 'star'
  | 'crown'
  | 'pin'
  | 'play'
  | 'skip'
  | 'arrow_right'
  | 'arrow_left'
  | 'bus'
  | 'train'
  | 'plane'
  | 'metro'
  | 'droplet'
  | 'rain'
  | 'tree'
  | 'flower'
  | 'lantern'
  | 'coffee'
  | 'flame'
  | 'gem'
  | 'rocket'
  | 'chart'
  | 'settings'
  | 'robot'
  | 'gamepad'
  | 'pawn'
  | 'bulb'
  | 'eye_off'
  | 'traffic'
  | 'flag'
  | 'cone'
  | 'crane'
  | 'ticket'
  | 'tag'
  | 'dot_red'
  | 'sad'
  | 'swirl'
  | 'burst'
  | 'leaf';

const ICON_PATHS: Record<IconName, string> = {
  house: `<path d="M4 11.5 12 4.5l8 7"/><path d="M6.5 10.5V19h11v-8.5"/><path d="M10 19v-4.5h4V19"/>`,
  hotel: `<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 20v-4h4v4"/>`,
  building: `<path d="M4 20h16"/><rect x="5" y="9" width="6" height="11" rx="1"/><rect x="12" y="4" width="7" height="16" rx="1"/><path d="M14.5 8h2M14.5 12h2M7.5 13h1"/>`,
  gavel: `<path d="m14 4 6 6-3 3-6-6z"/><path d="m12.5 8.5-7 7a2 2 0 1 0 2.8 2.8l7-7"/><path d="M4 20h9"/>`,
  trade: `<path d="M4 9h14l-3.5-3.5"/><path d="M20 15H6l3.5 3.5"/>`,
  bank: `<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 18h18M4 20.5h16"/>`,
  coin: `<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.5 10c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 1.7-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2 2.5-.8 2.5-2"/>`,
  money_bag: `<path d="M8.5 5.5 10 8h4l1.5-2.5"/><path d="M7 10.5C5.2 12 4.5 14 4.5 16c0 3 3 4.5 7.5 4.5s7.5-1.5 7.5-4.5c0-2-.7-4-2.5-5.5C15.5 9.2 14.5 8 12 8s-3.5 1.2-5 2.5Z"/><path d="M12 11.5v5.5M10.2 13.2h3.6"/>`,
  money_wing: `<rect x="4" y="7" width="16" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7.5 12h.01M16.5 12h.01"/>`,
  dice: `<rect x="4" y="4" width="16" height="16" rx="3.2"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4.5a2 2 0 0 0 2 3.5H7M17 6h2.5a2 2 0 0 1-2 3.5H17"/><path d="M12 14v4M8.5 20h7M9.5 18h5"/>`,
  save: `<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>`,
  folder: `<path d="M3.5 7.5a2 2 0 0 1 2-2H9l2 2h7.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z"/>`,
  upload: `<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>`,
  download: `<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>`,
  trash: `<path d="M4.5 7h15M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v5M14 11v5"/>`,
  refresh: `<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.5"/><path d="M20 4.5v5h-5"/>`,
  sound_on: `<path d="M5 9.5h3.5l4.5-4v13l-4.5-4H5z"/><path d="M16.5 8.5a4.5 4.5 0 0 1 0 7M19 6a8 8 0 0 1 0 12"/>`,
  sound_off: `<path d="M5 9.5h3.5l4.5-4v13l-4.5-4H5z"/><path d="m16.5 9.5 4 5M20.5 9.5l-4 5"/>`,
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>`,
  unlock: `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7"/>`,
  check: `<path d="m5 12.5 4.5 4.5L19 7.5"/>`,
  check_circle: `<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.3 2.6 2.6 5-5.2"/>`,
  close: `<path d="m6 6 12 12M18 6 6 18"/>`,
  warn: `<path d="M12 4 3 19.5h18L12 4Z"/><path d="M12 10v4.2"/><circle cx="12" cy="16.8" r="1" fill="currentColor" stroke="none"/>`,
  alert: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.2" r="1" fill="currentColor" stroke="none"/>`,
  bolt: `<path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z"/>`,
  shield: `<path d="M12 3.5 5 6.5V12c0 4.2 3 7.5 7 8.5 4-1 7-4.3 7-8.5V6.5l-7-3Z"/><path d="m9.2 12 2 2 3.8-4"/>`,
  compass: `<circle cx="12" cy="12" r="8.5"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z"/>`,
  clock: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`,
  hourglass: `<path d="M7 4h10M7 20h10"/><path d="M8 4v3.5l4 4.5 4-4.5V4M8 20v-3.5l4-4.5 4 4.5V20"/>`,
  card: `<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M12 8.5 14 12l-2 3.5L10 12l2-3.5Z"/>`,
  chance: `<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.7c0 1.6-2.4 2-2.4 3.5"/><circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/>`,
  fate: `<path d="m12 3.5 2.2 6.3L20.5 12l-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.2L12 3.5Z"/>`,
  scroll: `<path d="M7 5h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="M8 9.5h8M8 13h8M8 16.5h5"/>`,
  target: `<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>`,
  sparkle: `<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18.5l-1.8-5.9L4.5 10.8 10.2 9 12 3.5Z"/><path d="m18.5 16 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"/>`,
  star: `<path d="m12 3.8 2.6 5.3 5.9.8-4.2 4.1 1 5.8L12 17l-5.3 2.8 1-5.8-4.2-4.1 5.9-.8L12 3.8Z"/>`,
  crown: `<path d="m4 17 1.5-9.5L9.5 12 12 6l2.5 6 4-4.5L20 17H4Z"/><path d="M5 19.5h14"/>`,
  pin: `<path d="M12 20.5s6.5-5.6 6.5-10.5a6.5 6.5 0 0 0-13 0c0 4.9 6.5 10.5 6.5 10.5Z"/><circle cx="12" cy="10" r="2.2"/>`,
  play: `<path d="M7.5 5.5 18 12 7.5 18.5V5.5Z"/>`,
  skip: `<path d="M5.5 6 13.5 12l-8 6V6ZM15 6l5 6-5 6"/>`,
  arrow_right: `<path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5"/>`,
  arrow_left: `<path d="M19 12H5M10.5 6.5 5 12l5.5 5.5"/>`,
  bus: `<rect x="4.5" y="4.5" width="15" height="12.5" rx="2.5"/><path d="M4.5 11.5h15M8 17v2.5M16 17v2.5"/><circle cx="8" cy="14.2" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="14.2" r="1" fill="currentColor" stroke="none"/>`,
  train: `<rect x="5.5" y="3.5" width="13" height="13.5" rx="3"/><path d="M5.5 11h13M9 17l-2.5 3.5M15 17l2.5 3.5"/><circle cx="9" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="14" r="1" fill="currentColor" stroke="none"/>`,
  plane: `<path d="m12 3 2 6.5 7 3v2l-7-1.5V17l2.5 1.8V20.5L12 19.3 7.5 20.5v-1.7L10 17v-4l-7 1.5v-2l7-3L12 3Z"/>`,
  metro: `<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 10.5h14M8.5 20l2-3M15.5 20l-2-3M9 14h6"/>`,
  droplet: `<path d="M12 3.8C9 7.8 6 11 6 14.3a6 6 0 0 0 12 0C18 11 15 7.8 12 3.8Z"/>`,
  rain: `<path d="M7.5 13.5h9a3.5 3.5 0 0 0 .4-7 4.8 4.8 0 0 0-9.2-1A3.2 3.2 0 0 0 7.5 13.5Z"/><path d="M8.5 16.5 7.5 19M12.5 16.5l-1 2.5M16.5 16.5l-1 2.5"/>`,
  tree: `<circle cx="12" cy="9" r="5"/><path d="M12 14v6M9 20h6"/>`,
  flower: `<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="6.8" r="2.5"/><circle cx="16.9" cy="10.4" r="2.5"/><circle cx="15" cy="16.2" r="2.5"/><circle cx="9" cy="16.2" r="2.5"/><circle cx="7.1" cy="10.4" r="2.5"/>`,
  lantern: `<path d="M9.5 4h5M10 20h4"/><rect x="6.5" y="6.5" width="11" height="11" rx="4.5"/><path d="M12 4v16M9.5 7c-1 3-1 7 0 10M14.5 7c1 3 1 7 0 10"/>`,
  coffee: `<path d="M5 9.5h11v6a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 15.5v-6Z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 6c0-1 .8-1.5.8-2.2M12.5 6c0-1 .8-1.5.8-2.2"/>`,
  flame: `<path d="M12.5 3.5c.8 3-1 4.5-1 6.5a3 3 0 0 0 4.5-1.5C18 10.5 19 13 19 15a7 7 0 0 1-14 0c0-3.5 2.5-6.5 4.5-8.5.3 1.4 1.2 2.2 2 2.5.4-1.8.8-3.8 1-5.5Z"/>`,
  gem: `<path d="M6.5 5h11l3 4.5L12 20 3.5 9.5 6.5 5Z"/><path d="M3.5 9.5h17M9 5l3 15 3-15"/>`,
  rocket: `<path d="M12 3.5c3.5 2.2 5 6.2 5 10.5l-2.5 2.5h-5L7 14c0-4.3 1.5-8.3 5-10.5Z"/><circle cx="12" cy="10.2" r="1.6"/><path d="M9.5 16.5 8 20.5l4-2 4 2-1.5-4"/>`,
  chart: `<path d="M4 20h16"/><rect x="6" y="12" width="3" height="6" rx=".6"/><rect x="10.5" y="8.5" width="3" height="9.5" rx=".6"/><rect x="15" y="5" width="3" height="13" rx=".6"/>`,
  settings: `<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M4.8 7.5l1.9 1.1M17.3 15.4l1.9 1.1M4.8 16.5l1.9-1.1M17.3 8.6l1.9-1.1M3.5 12h2.2M18.3 12h2.2"/>`,
  robot: `<rect x="5" y="7.5" width="14" height="11" rx="2.5"/><path d="M12 4v3.5M9 18.5v2M15 18.5v2"/><circle cx="9.2" cy="12.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.5" r="1.2" fill="currentColor" stroke="none"/><path d="M9.5 15.6h5"/>`,
  gamepad: `<rect x="3.5" y="7" width="17" height="10.5" rx="4.2"/><path d="M8 10.5v3.5M6.2 12.2h3.5"/><circle cx="15.2" cy="11.2" r="1" fill="currentColor" stroke="none"/><circle cx="17.2" cy="13.2" r="1" fill="currentColor" stroke="none"/>`,
  pawn: `<circle cx="12" cy="7.5" r="3.2"/><path d="M9 19.5h6l-1.2-7.5h-3.6L9 19.5Z"/><path d="M6.5 19.5h11"/>`,
  bulb: `<path d="M9 18h6M10 20.5h4"/><path d="M8.5 15.2a5.5 5.5 0 1 1 7 0c-.8.7-1.2 1.5-1.2 2.8H9.7c0-1.3-.4-2.1-1.2-2.8Z"/>`,
  eye_off: `<path d="M3.5 12s3.5-6 8.5-6c1.8 0 3.4.7 4.7 1.7M20.5 12s-3.5 6-8.5 6c-1.8 0-3.4-.7-4.7-1.7"/><path d="m4 4 16 16"/>`,
  traffic: `<rect x="7.5" y="3" width="9" height="18" rx="2.5"/><circle cx="12" cy="7.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="16.5" r="1.7"/>`,
  flag: `<path d="M5.5 20V4.5"/><path d="M5.5 5h12l-2.5 4 2.5 4h-12"/>`,
  cone: `<path d="M12 4.5 6.5 18.5h11L12 4.5Z"/><path d="M4.5 18.5h15M8.5 13h7"/>`,
  crane: `<path d="M6 20V5M4 20h6M6 7h13M17 7v5"/><rect x="14.5" y="12" width="5" height="4" rx=".8"/>`,
  ticket: `<path d="M4 8.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2V10a2 2 0 0 0 0 4v1.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V14a2 2 0 0 0 0-4V8.5Z"/><path d="M10 9.5v5M14 9.5v5"/>`,
  tag: `<path d="M4 11V5.5A1.5 1.5 0 0 1 5.5 4H11l8.5 8.5-7 7L4 11Z"/><circle cx="8.2" cy="8.2" r="1.2" fill="currentColor" stroke="none"/>`,
  dot_red: `<circle cx="12" cy="12" r="6" fill="#D94336" stroke="currentColor" stroke-width="1.8"/>`,
  sad: `<circle cx="12" cy="12" r="8.5"/><circle cx="9.2" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="10" r="1" fill="currentColor" stroke="none"/><path d="M9 16a4 4 0 0 1 6 0"/>`,
  swirl: `<path d="M12 12c1.2 0 2 1 2 2.2 0 2-1.8 3.3-3.8 3.3-3.2 0-5.4-2.8-5.4-6 0-4.2 3.5-7 7.5-7 4.4 0 7.7 3.2 7.7 7.4"/>`,
  burst: `<path d="m12 3.5 1.8 4.2 4.5-1-1.5 4.2 3.7 2.8-4.4 1.3.5 4.5-4.6-2-4.6 2 .5-4.5-4.4-1.3 3.7-2.8-1.5-4.2 4.5 1L12 3.5Z"/>`,
  leaf: `<path d="M6.5 17.5C6.5 9.5 11.5 4.5 19 4.5c0 7.5-5 12.5-12.5 13Z"/><path d="M6.5 17.5 13 11"/>`,
};

const EMOJI_TO_ICON: Record<string, IconName> = {
  '🏠': 'house',
  '🏢': 'hotel',
  '🏙️': 'building',
  '🏙': 'building',
  '🌆': 'building',
  '🔨': 'gavel',
  '🤝': 'trade',
  '🏦': 'bank',
  '💰': 'money_bag',
  '💵': 'money_wing',
  '💸': 'money_wing',
  '🎲': 'dice',
  '🏆': 'trophy',
  '💾': 'save',
  '📁': 'folder',
  '📂': 'folder',
  '⬆️': 'upload',
  '⬆': 'upload',
  '⬇️': 'download',
  '⬇': 'download',
  '🗑️': 'trash',
  '🗑': 'trash',
  '🔄': 'refresh',
  '🔊': 'sound_on',
  '🔇': 'sound_off',
  '🔒': 'lock',
  '🔓': 'unlock',
  '✓': 'check',
  '✅': 'check_circle',
  '✖️': 'close',
  '✖': 'close',
  '⚠️': 'warn',
  '⚠': 'warn',
  '🚨': 'alert',
  '⚡': 'bolt',
  '🛡️': 'shield',
  '🛡': 'shield',
  '🧭': 'compass',
  '⏰': 'clock',
  '⏳': 'hourglass',
  '🃏': 'card',
  '🎴': 'fate',
  '❓': 'chance',
  '📜': 'scroll',
  '🎯': 'target',
  '🎉': 'sparkle',
  '🌟': 'star',
  '👑': 'crown',
  '📍': 'pin',
  '▶️': 'play',
  '▶': 'play',
  '⏭️': 'skip',
  '⏭': 'skip',
  '➡️': 'arrow_right',
  '➡': 'arrow_right',
  '🚌': 'bus',
  '🚆': 'train',
  '✈️': 'plane',
  '✈': 'plane',
  '🚇': 'metro',
  '💧': 'droplet',
  '🌧️': 'rain',
  '🌧': 'rain',
  '🌳': 'tree',
  '🌸': 'flower',
  '🏮': 'lantern',
  '☕': 'coffee',
  '🔥': 'flame',
  '💎': 'gem',
  '🚀': 'rocket',
  '📊': 'chart',
  '⚙️': 'settings',
  '⚙': 'settings',
  '🤖': 'robot',
  '🎮': 'gamepad',
  '♟️': 'pawn',
  '♟': 'pawn',
  '💡': 'bulb',
  '🙈': 'eye_off',
  '🚦': 'traffic',
  '🏁': 'flag',
  '🚧': 'cone',
  '🏗️': 'crane',
  '🏗': 'crane',
  '🎫': 'ticket',
  '🏷️': 'tag',
  '🏷': 'tag',
  '🔴': 'dot_red',
  '🥲': 'sad',
  '🌀': 'swirl',
  '💥': 'burst',
  '🌿': 'leaf',
};

export function svgIcon(name: IconName, size = 16, className = ''): string {
  const cls = className ? `sg-icon ${className}` : 'sg-icon';
  const paths = ICON_PATHS[name] ?? ICON_PATHS.sparkle;
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export function iconForSymbol(symbol: string, size = 16, className = ''): string {
  const key = EMOJI_TO_ICON[symbol] ?? EMOJI_TO_ICON[symbol.replace(/\uFE0F/g, '')];
  return svgIcon(key ?? 'sparkle', size, className);
}

export function buildStandaloneIconSvg(
  name: IconName,
  size = 24,
  strokeColor = '#2B211E',
  fillColor = 'none',
): string {
  const paths = ICON_PATHS[name] ?? ICON_PATHS.sparkle;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fillColor}" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

export function iconDataUri(
  name: IconName,
  size = 32,
  strokeColor = '#2B211E',
  fillColor = 'none',
): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    buildStandaloneIconSvg(name, size, strokeColor, fillColor),
  )}`;
}
