import React, { useEffect, useState } from 'react';
import { Loader2, Trash2, Upload, X } from 'lucide-react';
import { DAY_COLORS, formatDateLabel } from '../lib/presets';
import { uploadTripCoverImage } from '../lib/supabase';
import type { HubTripDay } from '../types';

export interface DayFormValues {
  day_date: string;
  date_label: string;
  title: string;
  subtitle: string;
  transit_summary: string;
  color: string;
  cover_url: string;
}

interface DayModalProps {
  open: boolean;
  editingDay: HubTripDay | null;
  suggestedDate: string;
  saving?: boolean;
  onClose: () => void;
  onSave: (values: DayFormValues) => Promise<void>;
  onRequestDelete?: (day: HubTripDay) => void;
}

export const DayModal: React.FC<DayModalProps> = ({
  open,
  editingDay,
  suggestedDate,
  saving = false,
  onClose,
  onSave,
  onRequestDelete,
}) => {
  const [dayDate, setDayDate] = useState(suggestedDate);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [transitSummary, setTransitSummary] = useState('');
  const [color, setColor] = useState(DAY_COLORS[0]);
  const [coverUrl, setCoverUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingDay) {
      setDayDate(editingDay.day_date);
      setTitle(editingDay.title || '');
      setSubtitle(editingDay.subtitle || '');
      setTransitSummary(editingDay.transit_summary || '');
      setColor(editingDay.color || DAY_COLORS[0]);
      setCoverUrl(editingDay.cover_url || '');
    } else {
      setDayDate(suggestedDate);
      setTitle('');
      setSubtitle('');
      setTransitSummary('');
      setColor(DAY_COLORS[Math.floor(Math.random() * DAY_COLORS.length)]);
      setCoverUrl('');
    }
  }, [open, editingDay, suggestedDate]);

  if (!open) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadTripCoverImage(file, 'day-banners');
      setCoverUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      day_date: dayDate,
      date_label: formatDateLabel(dayDate),
      title: title.trim() || `${formatDateLabel(dayDate)} 行程`,
      subtitle: subtitle.trim(),
      transit_summary: transitSummary.trim(),
      color,
      cover_url: coverUrl.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-extrabold text-slate-900">
            {editingDay ? '編輯當日資訊' : '新增一天行程'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">日期</label>
            <input
              type="date"
              required
              value={dayDate}
              onChange={(e) => setDayDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">當日主題標題</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：札幌市區美食 × 逛街日"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">副標題／注意事項</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="例如：下雪可走地下街、18:00 餐廳預約"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">交通總覽（選填）</label>
            <input
              type="text"
              value={transitSummary}
              onChange={(e) => setTransitSummary(e.target.value)}
              placeholder="例如：JR 山手線、全程步行、租車自駕"
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">地圖路線代表色</label>
            <div className="flex items-center gap-2 flex-wrap">
              {DAY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full transition ${
                    color === c ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">當日橫幅圖片（選填）</label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="圖片網址（可留空）"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer shrink-0">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                上傳
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 gap-2">
            {editingDay && onRequestDelete ? (
              <button
                type="button"
                onClick={() => onRequestDelete(editingDay)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除此日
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
                disabled={saving || uploading}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
              >
                {saving ? '儲存中…' : '儲存'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
