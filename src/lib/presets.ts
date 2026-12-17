import type { HubTrip, ThemeId } from '../types';

export const THEMES: { id: ThemeId; icon: string; label: string; desc: string }[] = [
  { id: 'snow', icon: '❄️', label: '雪藍', desc: '北海道冬日雪藍' },
  { id: 'cream', icon: '☕', label: '奶茶', desc: '日系溫潤奶茶' },
  { id: 'sakura', icon: '🌸', label: '雪櫻', desc: '柔粉雪櫻' },
  { id: 'dark', icon: '🌙', label: '星空', desc: '冬夜深色模式' },
  { id: 'light', icon: '☀️', label: '純白', desc: '簡約純白' },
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
  { id: 'spot', emoji: '🐧', label: '景點／交通', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  { id: 'food', emoji: '🍣', label: '壽司與美食', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'claw', emoji: '🧸', label: '夾娃娃機', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  { id: 'anime', emoji: '🎌', label: '動漫周邊', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  { id: 'drug', emoji: '💊', label: '藥妝／購物', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { id: 'hotel', emoji: '🏠', label: '住宿', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { id: 'ski', emoji: '⛷️', label: '滑雪／租借', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
];

export const EXPENSE_CATEGORIES = [
  { id: '美食', emoji: '🍜' },
  { id: '購物', emoji: '🛍️' },
  { id: '交通', emoji: '🚃' },
  { id: '住宿', emoji: '🏨' },
  { id: '門票', emoji: '🎫' },
  { id: '超市', emoji: '🛒' },
  { id: '娛樂', emoji: '🧸' },
  { id: '還款', emoji: '💸' },
  { id: '其他', emoji: '📝' },
];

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
  // Google Maps @lat,lng or q=lat,lng or plain "lat, lng"
  const atMatch = trimmed.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
  const qMatch = trimmed.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
  const plainMatch = trimmed.match(/(-?\d+\.\d+)\s*[,，\s]\s*(-?\d+\.\d+)/);
  if (plainMatch) return { lat: parseFloat(plainMatch[1]), lng: parseFloat(plainMatch[2]) };
  return { lat: null, lng: null };
}

export function googleMapsUrl(name: string, lat: number | null, lng: number | null): string {
  if (lat != null && lng != null && !isNaN(lat) && !isNaN(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
