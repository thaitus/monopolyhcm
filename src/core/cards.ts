import { CHANCE_CARDS, FATE_CARDS, type CardConfig, type DeckType } from '../data';
import { addLog } from './helpers';
import { shuffleWithRng } from './rng';
import type { DeckState, GameState } from './types';

const ALL_CARDS_BY_ID: Record<string, CardConfig> = {};
for (const card of CHANCE_CARDS) ALL_CARDS_BY_ID[card.id] = card;
for (const card of FATE_CARDS) ALL_CARDS_BY_ID[card.id] = card;

export function getCardById(cardId: string): CardConfig {
  const card = ALL_CARDS_BY_ID[cardId];
  if (!card) {
    throw new Error(`Không tìm thấy thẻ bài với id: ${cardId}`);
  }
  return card;
}

export function getJailFreeCardId(deck: DeckType): string {
  const source = deck === 'chance' ? CHANCE_CARDS : FATE_CARDS;
  const card = source.find((c) => c.effect.type === 'jail_free_card');
  if (!card) {
    throw new Error(`Không tìm thấy thẻ thoát kẹt xe trong bộ ${deck}`);
  }
  return card.id;
}

export function createInitialDecks(rng: GameState['rng']): {
  decks: DeckState;
  rng: GameState['rng'];
} {
  const chanceIds = CHANCE_CARDS.map((c) => c.id);
  const fateIds = FATE_CARDS.map((c) => c.id);
  const shuffledChance = shuffleWithRng(rng, chanceIds);
  const shuffledFate = shuffleWithRng(shuffledChance.rng, fateIds);
  return {
    decks: {
      chance: shuffledChance.items,
      chanceDiscard: [],
      fate: shuffledFate.items,
      fateDiscard: [],
    },
    rng: shuffledFate.rng,
  };
}

export function drawCardFromDeck(state: GameState, deck: DeckType): CardConfig {
  const drawPile = deck === 'chance' ? state.decks.chance : state.decks.fate;
  const discardPile = deck === 'chance' ? state.decks.chanceDiscard : state.decks.fateDiscard;

  if (drawPile.length === 0) {
    const shuffled = shuffleWithRng(state.rng, discardPile);
    state.rng = shuffled.rng;
    drawPile.push(...shuffled.items);
    discardPile.length = 0;
  }

  const cardId = drawPile.shift();
  if (!cardId) {
    throw new Error(`Bộ bài ${deck} trống, không thể rút thêm.`);
  }

  const card = getCardById(cardId);
  if (card.effect.type !== 'jail_free_card') {
    discardPile.push(card.id);
  }

  state.lastDrawnCardId = card.id;
  const deckLabel = deck === 'chance' ? 'Cơ hội' : 'Khí vận';
  addLog(state, 'card', `Rút thẻ ${deckLabel}: "${card.title}" — ${card.description}`);
  return card;
}

export function returnJailFreeCardToDiscard(state: GameState, deck: DeckType): void {
  const cardId = getJailFreeCardId(deck);
  const discardPile = deck === 'chance' ? state.decks.chanceDiscard : state.decks.fateDiscard;
  discardPile.push(cardId);
}
