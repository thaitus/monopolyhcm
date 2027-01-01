import type { PropertyGroupId } from '../data';
import houseWebp from './icons/processed/nha.webp';
import hotelWebp from './icons/processed/cao-oc.webp';
import groupN1Webp from './icons/processed/n1.webp';
import groupN7Webp from './icons/processed/n7.webp';
import centerMarketWebp from './icons/processed/n7-center.webp';

import fluentCoin from './fluent/coin.svg';
import fluentMoneyBag from './fluent/money_bag.svg';
import fluentMoneyWings from './fluent/money_wings.svg';
import fluentGem from './fluent/gem.svg';
import fluentFlag from './fluent/flag.svg';
import fluentTraffic from './fluent/traffic.svg';
import fluentTree from './fluent/tree.svg';
import fluentCone from './fluent/cone.svg';
import fluentChance from './fluent/chance.svg';
import fluentFate from './fluent/fate.svg';
import fluentBus from './fluent/bus.svg';
import fluentTrain from './fluent/train.svg';
import fluentPlane from './fluent/plane.svg';
import fluentMetro from './fluent/metro.svg';
import fluentBolt from './fluent/bolt.svg';
import fluentDroplet from './fluent/droplet.svg';
import fluentRain from './fluent/rain.svg';
import fluentFlame from './fluent/flame.svg';
import fluentFlower from './fluent/flower.svg';
import fluentLuggage from './fluent/luggage.svg';
import fluentLantern from './fluent/lantern.svg';
import fluentShield from './fluent/shield.svg';
import fluentCompass from './fluent/compass.svg';
import fluentHourglass from './fluent/hourglass.svg';
import fluentTag from './fluent/tag.svg';
import fluentChart from './fluent/chart.svg';
import fluentDice from './fluent/dice.svg';
import fluentGavel from './fluent/gavel.svg';
import fluentTrade from './fluent/trade.svg';
import fluentBank from './fluent/bank.svg';
import fluentScroll from './fluent/scroll.svg';
import fluentTicket from './fluent/ticket.svg';
import fluentTrophy from './fluent/trophy.svg';
import fluentLock from './fluent/lock.svg';
import fluentRobot from './fluent/robot.svg';
import fluentHouse from './fluent/house.svg';
import fluentHotel from './fluent/hotel.svg';
import fluentBuilding from './fluent/building.svg';
import fluentWarn from './fluent/warn.svg';
import fluentSave from './fluent/save.svg';
import fluentArrowRight from './fluent/arrow_right.svg';
import fluentRefresh from './fluent/refresh.svg';
import fluentCard from './fluent/card.svg';

/**
 * Hình minh họa WebP đã nén từ src/assets/icons/*.png -> src/assets/icons/processed/*.webp.
 */
export const HOUSE_ICON_URL: string = houseWebp;
export const HOTEL_ICON_URL: string = hotelWebp;
export const CENTER_MARKET_URL: string = centerMarketWebp;

export const GROUP_ICON_URLS: Partial<Record<PropertyGroupId, string>> = {
  N1: groupN1Webp,
  N7: groupN7Webp,
};

export function getGroupIconUrl(group: PropertyGroupId): string | null {
  return GROUP_ICON_URLS[group] ?? null;
}

/**
 * Bộ icon màu từ microsoft/fluentui-emoji (MIT, xem src/assets/fluent/LICENSE).
 */
export const FLUENT_ICONS = {
  coin: fluentCoin,
  money_bag: fluentMoneyBag,
  money_wing: fluentMoneyWings,
  gem: fluentGem,
  flag: fluentFlag,
  traffic: fluentTraffic,
  tree: fluentTree,
  cone: fluentCone,
  chance: fluentChance,
  fate: fluentFate,
  bus: fluentBus,
  train: fluentTrain,
  plane: fluentPlane,
  metro: fluentMetro,
  bolt: fluentBolt,
  droplet: fluentDroplet,
  rain: fluentRain,
  flame: fluentFlame,
  flower: fluentFlower,
  luggage: fluentLuggage,
  lantern: fluentLantern,
  shield: fluentShield,
  compass: fluentCompass,
  hourglass: fluentHourglass,
  tag: fluentTag,
  chart: fluentChart,
  dice: fluentDice,
  gavel: fluentGavel,
  trade: fluentTrade,
  bank: fluentBank,
  scroll: fluentScroll,
  ticket: fluentTicket,
  trophy: fluentTrophy,
  lock: fluentLock,
  robot: fluentRobot,
  house: fluentHouse,
  hotel: fluentHotel,
  building: fluentBuilding,
  warn: fluentWarn,
  save: fluentSave,
  arrow_right: fluentArrowRight,
  refresh: fluentRefresh,
  card: fluentCard,
} as const;

export type FluentIconName = keyof typeof FLUENT_ICONS;

const SYMBOL_TO_FLUENT: Record<string, FluentIconName> = {
  '🌧️': 'rain',
  '🌧': 'rain',
  '🔥': 'flame',
  '🚇': 'metro',
  '🌸': 'flower',
  '✈️': 'plane',
  '✈': 'plane',
  '🏮': 'lantern',
  '🛡️': 'shield',
  '🛡': 'shield',
  '🧭': 'compass',
  '⏳': 'hourglass',
  '⏰': 'hourglass',
  '🚌': 'bus',
  '🚆': 'train',
  '⚡': 'bolt',
  '💧': 'droplet',
  '🎴': 'fate',
  '❓': 'chance',
  '🃏': 'card',
  '💰': 'money_bag',
  '💵': 'money_wing',
  '💸': 'money_wing',
  '🎲': 'dice',
  '🔨': 'gavel',
  '🤝': 'trade',
  '🏦': 'bank',
  '🎫': 'ticket',
  '🏷️': 'tag',
  '🏷': 'tag',
  '📊': 'chart',
  '🏆': 'trophy',
  '🔒': 'lock',
  '🤖': 'robot',
  '🏠': 'house',
  '🏢': 'hotel',
  '🏙️': 'building',
  '🏙': 'building',
  '⚠️': 'warn',
  '⚠': 'warn',
  '💾': 'save',
  '➡️': 'arrow_right',
  '➡': 'arrow_right',
  '🔄': 'refresh',
};

export function fluentImg(name: FluentIconName, size = 24, className = ''): string {
  const cls = className ? `fluent-icon ${className}` : 'fluent-icon';
  const src = FLUENT_ICONS[name];
  return `<img class="${cls}" src="${src}" width="${size}" height="${size}" alt="" aria-hidden="true" draggable="false" />`;
}

export function fluentForSymbol(symbol: string, size = 24, className = ''): string {
  const key = SYMBOL_TO_FLUENT[symbol] ?? SYMBOL_TO_FLUENT[symbol.replace(/\uFE0F/g, '')] ?? 'fate';
  return fluentImg(key, size, className);
}
