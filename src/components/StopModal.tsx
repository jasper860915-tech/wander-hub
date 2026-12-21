import React, { useEffect, useState } from 'react';
import {
  STOP_CATEGORIES,
  getCustomIconsMap,
  parseCoordsFromInput,
} from '../lib/presets';
import type { HubTripDay, HubTripStop } from '../types';

export interface StopFormValues {
  day_id: string;
  orderIndex: number;
  time: string;
  cat: string;
  cat_label: string;
  is_backup: boolean;
  name: string;
  hours: string;
  lat: number | null;
  lng: number | null;
  note: string;
  pin_icon: string;
}

interface StopModalProps {
  open: boolean;
  days: HubTripDay[];
  defaultDayId: string;
  editingStop: HubTripStop | null;
  stopsInDayCount: (dayId: string) => number;
  currentOrderIndex: number;
  saving?: boolean;
  onClose: () => void;
  onSave: (values: StopFormValues) => Promise<void>;
  onRequestDelete?: (stop: HubTripStop) => void;
}

export const StopModal: React.FC<StopModalProps> = ({
  open,
  days,
  defaultDayId,
  editingStop,
  stopsInDayCount,
  currentOrderIndex,
  saving = false,
  onClose,
  onSave,
  onRequestDelete,
}) => {
  const [dayId, setDayId] = useState(defaultDayId);
  const [orderIndex, setOrderIndex] = useState(0);
  const [time, setTime] = useState('');
  const [cat, setCat] = useState('spot');
  const [isBackup, setIsBackup] = useState(false);
  const [name, setName] = useState('');
  const [hours, setHours] = useState('');
  const [coordInput, setCoordInput] = useState('');
  const [pinIcon, setPinIcon] = useState('auto');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingStop) {
      setDayId(editingStop.day_id);
      setOrderIndex(Math.max(0, currentOrderIndex));
      setTime(editingStop.time || '');
      setCat(editingStop.cat || 'spot');
      setIsBackup(
        Boolean(editingStop.is_backup || (editingStop.cat_label && editingStop.cat_label.includes('備案')))
      );
      setName(editingStop.name || '');
      setHours(editingStop.hours || '');
      setCoordInput(
        editingStop.lat != null && editingStop.lng != null
          ? `${editingStop.lat}, ${editingStop.lng}`
          : ''
      );
      setPinIcon(getCustomIconsMap()[editingStop.id] || 'auto');
      setNote(editingStop.note || '');
    } else {
      const targetDay = defaultDayId || days[0]?.id || '';
      setDayId(targetDay);
      setOrderIndex(stopsInDayCount(targetDay));
      setTime('');
      setCat('spot');
      setIsBackup(false);
      setName('');
      setHours('');
      setCoordInput('');
      setPinIcon('auto');
      setNote('');
    }
  }, [open, editingStop, defaultDayId, currentOrderIndex]);

  if (!open) return null;

  const sameDayAsOriginal = editingStop && editingStop.day_id === dayId;
  const maxOrderCount = sameDayAsOriginal
    ? Math.max(1, stopsInDayCount(dayId))
    : stopsInDayCount(dayId) + 1;
  const safeOrderIndex = Math.min(Math.max(0, orderIndex), maxOrderCount - 1);
  const selectedDayMeta = days.find((d) => d.id === dayId);
  const isMovingToAnotherDay = Boolean(editingStop && editingStop.day_id !== dayId);

  const handleDayChange = (nextDayId: string) => {
    setDayId(nextDayId);
    if (editingStop && editingStop.day_id === nextDayId) {
      setOrderIndex(Math.max(0, currentOrderIndex));
    } else {
      setOrderIndex(stopsInDayCount(nextDayId));
    }
  };

  const computeCatLabel = (catVal: string, backup: boolean) => {
    const base =
      STOP_CATEGORIES.find((c) => c.id === catVal)?.defaultCatLabel || '景點／交通';
    if (editingStop && editingStop.cat === catVal && editingStop.cat_label) {
      const clean = editingStop.cat_label.replace(/備案$/, '');
      if (backup) return editingStop.cat_label.includes('備案') ? editingStop.cat_label : `${clean}備案`;
      return clean || base;
    }
    return backup ? `${base.split('／')[0]}備案` : base;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dayId) return;
    const { lat, lng } = parseCoordsFromInput(coordInput);
    await onSave({
      day_id: dayId,
      orderIndex: Math.min(Math.max(0, orderIndex), maxOrderCount - 1),
      time: time.trim(),
      cat,
      cat_label: computeCatLabel(cat, isBackup),
      is_backup: isBackup,
      name: name.trim(),
      hours: hours.trim(),
      lat,
      lng,
      note: note.trim(),
      pin_icon: pinIcon,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {editingStop ? '編輯行程景點' : '新增行程景點'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">所屬日期</label>
            <select
              value={dayId}
              onChange={(e) => handleDayChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-blue-50/40 text-sm font-semibold text-slate-800"
            >
              {days.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.date_label} {d.title}
                </option>
              ))}
            </select>
            {isMovingToAnotherDay && selectedDayMeta && (
              <p className="mt-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1.5">
                儲存後將移至「{selectedDayMeta.date_label}」第 {safeOrderIndex + 1} 順位（註記與打卡紀錄會保留）
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">時間</label>
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="例如 14:30"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">當日順位</label>
              <select
                value={safeOrderIndex}
                onChange={(e) => setOrderIndex(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-blue-50/40 text-sm font-semibold text-slate-800"
              >
                {Array.from({ length: maxOrderCount }, (_, i) => (
                  <option key={i} value={i}>
                    第 {i + 1} 順位 {i === 0 ? '（最前）' : i === maxOrderCount - 1 ? '（最後）' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">分類</label>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="claw">夾娃娃機</option>
                <option value="anime">動漫周邊</option>
                <option value="food">壽司／美食</option>
                <option value="drug">藥妝／購物</option>
                <option value="hotel">住宿</option>
                <option value="ski">滑雪／租借</option>
                <option value="spot">景點／交通</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">營業時間</label>
              <input
                type="text"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="例如 10:00–20:00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 border border-dashed border-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isBackup}
              onChange={(e) => setIsBackup(e.target.checked)}
              className="w-4 h-4 accent-slate-600 rounded"
            />
            <span className="text-xs font-semibold text-slate-700">
              設為備案（顯示淺灰虛線框「〇〇備案」標籤）
            </span>
          </label>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">地點／店名</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如 札幌 PARCO 7F JUMP SHOP"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Google 地圖連結或座標（選填）
            </label>
            <input
              type="text"
              value={coordInput}
              onChange={(e) => setCoordInput(e.target.value)}
              placeholder="貼上 Google Maps 網址，或輸入 43.0964, 141.2576"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              地圖圖釘圖示（選填）
            </label>
            <select
              value={pinIcon}
              onChange={(e) => setPinIcon(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="auto">自動依分類判斷</option>
              <option value="food">🍴 美食刀叉</option>
              <option value="claw">🎮 夾娃娃機／遊戲</option>
              <option value="anime">🛍️ 購物袋（動漫／藥妝）</option>
              <option value="hotel">🏠 住宿飯店</option>
              <option value="ski">⛷️ 滑雪／雪具</option>
              <option value="plane">✈️ 機場／交通</option>
              <option value="star">⭐ 景點地標</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              行程說明／備註
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="想買什麼、交通或訂位提醒..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
            {editingStop && onRequestDelete ? (
              <button
                type="button"
                onClick={() => onRequestDelete(editingStop)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
                刪除行程
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 disabled:opacity-60"
              >
                {saving ? '儲存中…' : '儲存並同步'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
