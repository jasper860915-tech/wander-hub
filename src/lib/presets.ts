import type { HubTrip, HubTripDay, HubTripStop, ThemeId } from '../types';

export const THEMES: { id: ThemeId; icon: string; label: string; desc: string }[] = [
  { id: 'snow', icon: '❄️', label: '雪藍', desc: '冬日雪藍' },
  { id: 'cream', icon: '☕', label: '奶茶', desc: '日系奶茶' },
  { id: 'sakura', icon: '🌸', label: '雪櫻', desc: '柔粉雪櫻' },
  { id: 'dark', icon: '🌙', label: '星空', desc: '冬夜星空' },
  { id: 'light', icon: '⬜', label: '純白', desc: '簡約純白' },
];

export const CURRENCY_PRESETS = [
  { code: 'JPY', symbol: '¥', flag: '🇯🇵', label: '日本 (JPY ¥)', defaultRate: 0.215 },
  { code: 'KRW', symbol: '₩', flag: '🇰🇷', label: '韓國 (KRW ₩)', defaultRate: 0.024 },
  { code: 'THB', symbol: '฿', flag: '🇹🇭', label: '泰國 (THB ฿)', defaultRate: 0.94 },
  { code: 'USD', symbol: '$', flag: '🇺🇸', label: '美國 (USD $)', defaultRate: 32.5 },
  { code: 'EUR', symbol: '€', flag: '🇪🇺', label: '歐洲 (EUR €)', defaultRate: 35.0 },
  { code: 'HKD', symbol: 'HK$', flag: '🇭🇰', label: '香港 (HKD)', defaultRate: 4.15 },
  { code: 'SGD', symbol: 'S$', flag: '🇸🇬', label: '新加坡 (SGD)', defaultRate: 24.2 },
  { code: 'TWD', symbol: 'NT$', flag: '🇹🇼', label: '台灣 (TWD NT$)', defaultRate: 1 },
];

export const DEFAULT_COVER_PRESETS = [
  {
    id: 'snow-city',
    label: '雪國城市夜景',
    url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'kyoto-autumn',
    label: '京都紅葉街景',
    url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'ocean-island',
    label: '蔚藍海島度假',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'alpine-peaks',
    label: '雪山公路自駕',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'seoul-tower',
    label: '都會黃昏天際線',
    url: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'europe-town',
    label: '歐風老城運河',
    url: 'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1400&q=80',
  },
];

export const DAY_COLORS = [
  '#2563eb',
  '#e11d48',
  '#d97706',
  '#16a34a',
  '#0891b2',
  '#7c3aed',
  '#9333ea',
  '#ea580c',
  '#0284c7',
  '#059669',
];

export const STOP_CATEGORIES = [
  { id: 'claw', emoji: '🧸', label: '夾娃娃機', defaultCatLabel: '夾娃娃機' },
  { id: 'anime', emoji: '🎌', label: '動漫周邊', defaultCatLabel: '動漫周邊' },
  { id: 'food', emoji: '🍣', label: '壽司與美食', defaultCatLabel: '壽司／美食' },
  { id: 'spot', emoji: '🐧', label: '景點與交通', defaultCatLabel: '景點／交通' },
  { id: 'drug', emoji: '💊', label: '藥妝／購物', defaultCatLabel: '藥妝／購物' },
  { id: 'hotel', emoji: '🏠', label: '住宿', defaultCatLabel: '住宿' },
  { id: 'ski', emoji: '⛷️', label: '滑雪／租借', defaultCatLabel: '滑雪／租借' },
];

export function getCatBadgeClass(cat: string, catLabel?: string): string {
  if (catLabel && catLabel.includes('備案')) {
    return 'bg-slate-100 text-slate-600 border-dashed border-slate-300';
  }
  if (cat === 'claw') return 'bg-pink-50 text-pink-700 border-pink-200';
  if (cat === 'anime') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (cat === 'food') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (cat === 'drug') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (cat === 'hotel') return 'bg-violet-50 text-violet-700 border-violet-200';
  if (cat === 'ski') return 'bg-cyan-50 text-cyan-700 border-cyan-200';
  return 'bg-sky-50 text-sky-700 border-sky-200';
}

// Custom map pin icon persistence (matching original index.html)
const CUSTOM_ICONS_KEY = 'wander_hub_custom_icons_v1';

export function getCustomIconsMap(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(CUSTOM_ICONS_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function setCustomIconForStop(stopId: string, iconType: string): void {
  const map = getCustomIconsMap();
  if (!iconType || iconType === 'auto') delete map[stopId];
  else map[stopId] = iconType;
  try {
    localStorage.setItem(CUSTOM_ICONS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getPinSvg(stop: HubTripStop, overrideIcon?: string): string {
  const custom = overrideIcon || getCustomIconsMap()[stop.id];
  const n = (stop.name || '') + ' ' + (stop.cat_label || '');
  const type =
    custom && custom !== 'auto'
      ? custom
      : stop.cat === 'food'
      ? 'food'
      : stop.cat === 'claw'
      ? 'claw'
      : stop.cat === 'anime' || stop.cat === 'drug'
      ? 'anime'
      : stop.cat === 'hotel' ||
        n.includes('住宿') ||
        n.includes('Airbnb') ||
        n.includes('飯店') ||
        n.includes('INN') ||
        n.includes('Kotoni')
      ? 'hotel'
      : stop.cat === 'ski' || n.includes('滑雪') || n.includes('雪具')
      ? 'ski'
      : n.includes('機場') || n.includes('航班') || n.includes('Skyliner')
      ? 'plane'
      : 'star';

  if (type === 'food') {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>';
  }
  if (type === 'claw') {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" x2="10" y1="12" y2="12"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="15" x2="15.01" y1="13" y2="13"/><line x1="18" x2="18.01" y1="11" y2="11"/><rect width="20" height="12" x="2" y="6" rx="2"/></svg>';
  }
  if (type === 'anime') {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
  }
  if (type === 'ski') {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/></svg>';
  }
  if (type === 'plane') {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>';
  }
  if (type === 'hotel') {
    return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
}

// Original Hokkaido day pill short labels
const HOKKAIDO_DAY_PILL_LABELS: Record<string, string> = {
  'hokkaido-2026__1225': '12/25 (五) 抵札幌・包車',
  'hokkaido-2026__1226': '12/26 (六) 札幌',
  'hokkaido-2026__1227': '12/27 (日) 包車往旭川',
  'hokkaido-2026__1228': '12/28 (一) 旭山動物園',
  'hokkaido-2026__1229': '12/29 (二) 滑雪 Day 1',
  'hokkaido-2026__1230': '12/30 (三) 滑雪 Day 2',
  'hokkaido-2026__1231': '12/31 (四) 飛東京・秋葉原',
  'hokkaido-2026__0101': '01/01 (五) 池袋・築地壽司',
  'hokkaido-2026__0102': '01/02 (六) 上野/澀谷・返台',
};

export function getDayPillLabel(day: HubTripDay): string {
  if (HOKKAIDO_DAY_PILL_LABELS[day.id]) return HOKKAIDO_DAY_PILL_LABELS[day.id];
  const shortTitle = (day.title || '')
    .replace(/^Day\s*\d+\s*[·・|｜-]?\s*/i, '')
    .split(/[｜|]/)[0]
    .trim();
  if (!shortTitle) return day.date_label;
  return `${day.date_label} ${shortTitle.length > 10 ? shortTitle.slice(0, 10) : shortTitle}`;
}

export interface SupermarketRegionMeta {
  id: string;
  label: string;
  shortLabel: string;
  dotClass: string;
  defaultTone: string;
  defaultBadge: string;
}

export const HOKKAIDO_SUPERMARKET_REGIONS: SupermarketRegionMeta[] = [
  {
    id: 'sapporo',
    label: '札幌（12/25–12/27 住琴似 Fine Class）',
    shortLabel: '札幌',
    dotClass: 'bg-blue-600',
    defaultTone: 'blue',
    defaultBadge: '札幌・超市',
  },
  {
    id: 'asahikawa',
    label: '旭川（12/27–12/31 住 JR INN Asahikawa）',
    shortLabel: '旭川',
    dotClass: 'bg-amber-500',
    defaultTone: 'amber',
    defaultBadge: '旭川・超市',
  },
  {
    id: 'tokyo',
    label: '東京（12/31–01/02 住台東 2 丁目 Airbnb）',
    shortLabel: '東京',
    dotClass: 'bg-rose-500',
    defaultTone: 'rose',
    defaultBadge: '東京・超市',
  },
];

export const EXPENSE_CAT_META: Record<string, { label: string; icon: string }> = {
  all: { label: '全部', icon: '' },
  food: { label: '餐飲', icon: '🍣' },
  transit: { label: '交通', icon: '🚄' },
  hotel: { label: '住宿', icon: '🏠' },
  shopping: { label: '購物', icon: '🛍️' },
  supermarket: { label: '超市', icon: '🥩' },
  activity: { label: '滑雪門票', icon: '⛷️' },
  settle: { label: '還款結清', icon: '🤝' },
  other: { label: '其他', icon: '📌' },
};

// Map any legacy Chinese category labels to original keys
export function normalizeExpenseCat(cat: string): string {
  if (EXPENSE_CAT_META[cat]) return cat;
  if (cat === '美食') return 'food';
  if (cat === '交通') return 'transit';
  if (cat === '住宿') return 'hotel';
  if (cat === '購物') return 'shopping';
  if (cat === '超市') return 'supermarket';
  if (cat === '門票' || cat === '娛樂') return 'activity';
  if (cat === '還款') return 'settle';
  return 'other';
}

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function formatDateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return `${mm}/${dd} (${WEEKDAYS_ZH[dt.getDay()]})`;
}

export function formatDateRange(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return '';
  return `${startIso.replace(/-/g, '/')} – ${endIso.replace(/-/g, '/')}`;
}

export function getDayCount(startIso: string, endIso: string): number {
  const s = new Date(startIso + 'T00:00:00');
  const e = new Date(endIso + 'T00:00:00');
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return 1;
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
}

export function generateDatesInRange(startIso: string, endIso: string): string[] {
  const result: string[] = [];
  const s = new Date(startIso + 'T00:00:00');
  const e = new Date(endIso + 'T00:00:00');
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return [startIso];
  const cur = new Date(s);
  let safety = 0;
  while (cur <= e && safety < 45) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    result.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
    safety++;
  }
  return result;
}

export function getTripLifecycle(trip: HubTrip): {
  bucket: 'upcoming' | 'completed';
  daysUntil: number;
  inProgress: boolean;
  dayCount: number;
} {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(trip.start_date + 'T00:00:00');
  const end = new Date(trip.end_date + 'T00:00:00');
  const daysUntil = Math.round((start.getTime() - today.getTime()) / 86400000);
  const daysAfterEnd = Math.round((today.getTime() - end.getTime()) / 86400000);
  const inProgress = daysUntil <= 0 && daysAfterEnd <= 0;
  const autoBucket: 'upcoming' | 'completed' = daysAfterEnd > 0 ? 'completed' : 'upcoming';
  const bucket = trip.status === 'auto' ? autoBucket : trip.status;
  return {
    bucket,
    daysUntil,
    inProgress,
    dayCount: getDayCount(trip.start_date, trip.end_date),
  };
}

export function parseCoordsFromInput(raw: string): { lat: number | null; lng: number | null } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { lat: null, lng: null };
  let m = trimmed.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (!m) m = trimmed.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (!m) m = trimmed.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (!m) m = trimmed.match(/(-?\d{1,3}\.\d{3,})[,\s，]+(-?\d{1,3}\.\d{3,})/);
  if (!m) return { lat: null, lng: null };
  const lat = parseFloat(m[1]);
  const lng = parseFloat(m[2]);
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { lat: null, lng: null };
  }
  return { lat, lng };
}

export function googleMapsStopUrl(stop: HubTripStop): string {
  const cleanName = (stop.name || '')
    .replace(/^(午餐備案|晚餐備案|動漫備案|晚餐首選|方案\s*[AB])：/g, '')
    .trim();
  let cityHint = '';
  if (stop.day_id.endsWith('1225') || stop.day_id.endsWith('1226')) cityHint = ' 札幌';
  else if (stop.day_id.endsWith('1227') || stop.day_id.endsWith('1228')) cityHint = ' 旭川';
  else if (
    stop.day_id.endsWith('1231') ||
    stop.day_id.endsWith('0101') ||
    stop.day_id.endsWith('0102')
  ) {
    cityHint = ' 東京';
  }
  const alreadyHasCity =
    cleanName.includes('札幌') || cleanName.includes('旭川') || cleanName.includes('東京');
  const query = cleanName + (alreadyHasCity ? '' : cityHint);
  if (query.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }
  if (stop.lat != null && stop.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${stop.lat},${stop.lng}`
    )}`;
  }
  return 'https://www.google.com/maps';
}

export function googleMapsUrl(queryOrName: string, lat: number | null, lng: number | null): string {
  const trimmed = (queryOrName || '').trim();
  if (trimmed) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
  }
  if (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return 'https://www.google.com/maps';
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
