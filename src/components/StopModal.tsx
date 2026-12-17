import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { STOP_CATEGORIES, parseCoordsFromInput } from '../lib/presets';
import type { HubTripDay, HubTripStop } from '../types';

export interface StopFormValues {
  day_id: string;
  orderIndex: number; // 0-based desired position within day
  time: string;
  cat: string;
  cat_label: string;
  is_backup: boolean;
  name: string;
  hours: string;
  lat: number | null;
  lng: number | null;
  note: string;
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
  const [catLabel, setCatLabel] = useState('景點／交通');
  const [isBackup, setIsBackup] = useState(false);
  const [name, setName] = useState('');
  const [hours, setHours] = useState('');
  const [coordInput, setCoordInput] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingStop) {
      setDayId(editingStop.day_id);
      setOrderIndex(Math.max(0, currentOrderIndex));
      setTime(editingStop.time || '');
      setCat(editingStop.cat || 'spot');
      setCatLabel(editingStop.cat_label || '景點／交通');
      setIsBackup(Boolean(editingStop.is_backup));
      setName(editingStop.name || '');
      setHours(editingStop.hours || '');
      setCoordInput(
        editingStop.lat != null && editingStop.lng != null
          ? `${editingStop.lat}, ${editingStop.lng}`
          : ''
      );
      setNote(editingStop.note || '');
    } else {
      const targetDay = defaultDayId || days[0]?.id || '';
      setDayId(targetDay);
      setOrderIndex(stopsInDayCount(targetDay));
      setTime('');
      setCat('spot');
      setCatLabel('景點／交通');
      setIsBackup(false);
      setName('');
      setHours('');
      setCoordInput('');
      setNote('');
    }
  }, [open, editingStop, defaultDayId, currentOrderIndex]);

  if (!open) return null;

  const sameDayAsOriginal = editingStop && editingStop.day_id === dayId;
  const maxOrderCount = sameDayAsOriginal
    ? Math.max(1, stopsInDayCount(dayId))
    : stopsInDayCount(dayId) + 1;

  const handleCatChange = (newCat: string) => {
    setCat(newCat);
    const found = STOP_CATEGORIES.find((c) => c.id === newCat);
    if (found) setCatLabel(found.label);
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
      cat_label: catLabel.trim() || '景點／交通',
      is_backup: isBackup,
      name: name.trim(),
      hours: hours.trim(),
      lat,
      lng,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-extrabold text-slate-900">
            {editingStop ? '編輯行程景點' : '新增行程景點'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">日期</label>
              <select
                value={dayId}
                onChange={(e) => {
                  const next = e.target.value;
                  setDayId(next);
                  const count = stopsInDayCount(next);
                  setOrderIndex(editingStop && editingStop.day_id === next ? currentOrderIndex : count);
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {days.map((d) => (
                  <option key={d.id} value={d.id}>
                    Day {d.day_index} · {d.date_label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">當日順位</label>
              <select
                value={Math.min(orderIndex, maxOrderCount - 1)}
                onChange={(e) => setOrderIndex(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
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
              <label className="block text-xs font-bold text-slate-700 mb-1">時間</label>
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="例如：10:30"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">分類</label>
              <select
                value={cat}
                onChange={(e) => handleCatChange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {STOP_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isBackup}
              onChange={(e) => setIsBackup(e.target.checked)}
              className="rounded text-rose-500 focus:ring-rose-500"
            />
            設為備案（顯示虛線外框與「備案」標記）
          </label>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              地點／店名 <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：旭山動物園、狸小路商店街"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">標籤文字（選填）</label>
              <input
                type="text"
                value={catLabel}
                onChange={(e) => setCatLabel(e.target.value)}
                placeholder="例如：必吃壽司、包車移動"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">營業時間／交通資訊</label>
              <input
                type="text"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="例如：10:00–21:00"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Google 地圖連結或座標（選填）
            </label>
            <input
              type="text"
              value={coordInput}
              onChange={(e) => setCoordInput(e.target.value)}
              placeholder="例如：43.0686, 141.3508 或直接貼 Google Maps 網址"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">行程說明／備註</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="寫下攻略重點、預約資訊或想逛的東西…"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 gap-2">
            {editingStop && onRequestDelete ? (
              <button
                type="button"
                onClick={() => onRequestDelete(editingStop)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除景點
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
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
