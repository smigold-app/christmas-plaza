/* Shared constants for the plaza UI and 3D scene. */

export const DEFAULT_ROOM = 'square';

export const COSTUMES = [
  { id: 'snowman', name: '눈사람', emoji: '⛄', color: '#e8f4ff' },
  { id: 'santa', name: '산타', emoji: '🎅', color: '#e2494f' },
  { id: 'rudolph', name: '루돌프', emoji: '🦌', color: '#a86b3c' },
  { id: 'elf', name: '엘프', emoji: '🧝', color: '#2fa36b' },
  { id: 'ginger', name: '진저브레드', emoji: '🍪', color: '#c07a42' },
  { id: 'karina-santa', name: '카리나 산타', emoji: '🎀', color: '#c01432' },
];

export const COSTUME_IDS = COSTUMES.map((c) => c.id);

export const TREE_STYLES = [
  {
    id: 'classic',
    name: '클래식 그린',
    layers: ['#0d4a2b', '#116b3a', '#14884a', '#0f5c33'],
    trunk: '#54331d',
  },
  {
    id: 'snow',
    name: '스노우 화이트',
    layers: ['#dbe9f6', '#eef6ff', '#cfe1f2', '#e6f1fb'],
    trunk: '#6b4a33',
  },
  {
    id: 'pink',
    name: '핑크',
    layers: ['#e86fa8', '#f494c1', '#fbc0d8', '#f07fb4'],
    trunk: '#7a4a3a',
  },
  {
    id: 'gold',
    name: '골드',
    layers: ['#b8860b', '#d9a520', '#f0c846', '#c9971a'],
    trunk: '#6b4a24',
  },
  {
    id: 'mint',
    name: '민트',
    layers: ['#0f766e', '#14a89b', '#5ed3c6', '#0d8a80'],
    trunk: '#5c4436',
  },
  {
    id: 'candy',
    name: '캔디',
    layers: ['#e63946', '#f8fafc', '#e63946', '#f8fafc'],
    trunk: '#7c3f3f',
  },
];

export const LIGHT_PALETTES = [
  { id: 'rainbow', name: '무지개', colors: ['#ff4d4d', '#ffd166', '#4ade80', '#60a5fa', '#f472b6'] },
  { id: 'warm', name: '따뜻한 전구', colors: ['#ffd79a', '#ffb347', '#fff1c9', '#ff9e4d'] },
  { id: 'cool', name: '아이스 블루', colors: ['#bfe9ff', '#7cc4ff', '#e3f6ff', '#9ad7ff'] },
  { id: 'red', name: '루비', colors: ['#ff3b3b', '#ff6b6b', '#ffd0d0', '#e01e1e'] },
  { id: 'pink', name: '핑크', colors: ['#ff7ab6', '#ffb3d4', '#ffe0ee', '#f45fa0'] },
  { id: 'gold', name: '골드', colors: ['#ffd479', '#ffe9b0', '#e0a92e', '#fff6da'] },
];

export const LIGHT_PATTERNS = [
  { id: 'twinkle', name: '반짝반짝' },
  { id: 'steady', name: '고정' },
  { id: 'chase', name: '돌아가기' },
  { id: 'blink', name: '깜빡깜빡' },
];

export const TOPPERS = [
  { id: 'star', name: '황금별', emoji: '⭐' },
  { id: 'bow', name: '빨간 리본', emoji: '🎀' },
  { id: 'angel', name: '천사', emoji: '👼' },
  { id: 'candle', name: '촛불', emoji: '🕯️' },
];

export const ORNAMENT_KINDS = [
  { id: 'ball', name: '공', emoji: '🔴' },
  { id: 'star', name: '별', emoji: '⭐' },
  { id: 'heart', name: '하트', emoji: '❤️' },
  { id: 'bell', name: '방울', emoji: '🔔' },
  { id: 'candy', name: '사탕', emoji: '🍬' },
  { id: 'snow', name: '눈송이', emoji: '❄️' },
];

export const ORNAMENT_COLORS = [
  '#ff3b3b',
  '#ffd166',
  '#4ade80',
  '#60a5fa',
  '#f472b6',
  '#ffffff',
  '#c084fc',
  '#fb923c',
];

export const CAROLS = [
  { id: 'jingle', name: '징글벨' },
  { id: 'silent', name: '고요한 밤' },
  { id: 'otree', name: '아름다운 크리스마스 트리' },
  { id: 'wewish', name: '우리 함께 메리 크리스마스' },
];

export const TREE_LAYER_COUNT = 4;
export const ORNAMENT_SLOTS = 24; // must match tree.js slot layout

export const NICKNAME_WORDS = [
  '포근한', '반짝이는', '따뜻한', '수줍은', '신나는',
  '졸린', '용감한', '달콤한', '눈부신', '엉뚱한',
];
export const NICKNAME_NOUNS = [
  '눈사람', '루돌프', '산타', '엘프', '진저브레드', '별지기', '눈송이', '선물포장',
];

export function randomNickname() {
  const a = NICKNAME_WORDS[Math.floor(Math.random() * NICKNAME_WORDS.length)];
  const b = NICKNAME_NOUNS[Math.floor(Math.random() * NICKNAME_NOUNS.length)];
  return a + b;
}
