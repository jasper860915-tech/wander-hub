import React, { useEffect, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload, X } from 'lucide-react';
import {
  CURRENCY_PRESETS,
  DEFAULT_COVER_PRESETS,
  getDayCount,
} from '../lib/presets';
import { uploadTripCoverImage } from '../lib/supabase';
import type { HubTrip } from '../types';

export interface TripFormValues {
  title: string;
  subtitle: string;
  location: string;
  country_flag: string;
  start_date: string;
  end_date: string;
  travelers: string;
  cover_url: string;
  currency: string;
  currency_symbol: string;
  exchange_rate: number;
  status: 'auto' | 'upcoming' | 'completed';
}

interface TripFormModalProps {
  open: boolean;
  editingTrip: HubTrip | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (values: TripFormValues) => Promise<void>;
  onRequestDelete?: (trip: HubTrip) => void;
}

export const TripFormModal: React.FC<TripFormModalProps> = ({
  open,
  editingTrip,
  saving = false,
  onClose,
  onSave,
  onRequestDelete,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextMonthStart = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const nextMonthEnd = new Date(Date.now() + 34 * 86400000).toISOString().slice(0, 10);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [location, setLocation] = useState('');
  const [countryFlag, setCountryFlag] = useState('🇯🇵');
  const [startDate, setStartDate] = useState(nextMonthStart);
  const [endDate, setEndDate] = useState(nextMonthEnd);
  const [travelers, setTravelers] = useState('2 位旅伴');
  const [coverUrl, setCoverUrl] = useState(DEFAULT_COVER_PRESETS[0].url);
  const [currency, setCurrency] = useState('JPY');
  const [currencySymbol, setCurrencySymbol] = useState('¥');
  const [exchangeRate, setExchangeRate] = useState('0.215');
  const [status, setStatus] = useState<'auto' | 'upcoming' | 'completed'>('auto');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (!open) return;
    setUploadError('');
    if (editingTrip) {
      setTitle(editingTrip.title);
      setSubtitle(editingTrip.subtitle || '');
      setLocation(editingTrip.location || '');
      setCountryFlag(editingTrip.country_flag || '🇯🇵');
      setStartDate(editingTrip.start_date || todayIso);
      setEndDate(editingTrip.end_date || todayIso);
      setTravelers(editingTrip.travelers || '2 位旅伴');
      setCoverUrl(editingTrip.cover_url || DEFAULT_COVER_PRESETS[0].url);
      setCurrency(editingTrip.currency || 'JPY');
      setCurrencySymbol(editingTrip.currency_symbol || '¥');
      setExchangeRate(String(editingTrip.exchange_rate ?? 0.215));
      setStatus(editingTrip.status || 'auto');
    } else {
      setTitle('');
      setSubtitle('');
      setLocation('');
      setCountryFlag('🇯🇵');
      setStartDate(nextMonthStart);
      setEndDate(nextMonthEnd);
      setTravelers('2 位旅伴');
      setCoverUrl(DEFAULT_COVER_PRESETS[0].url);
      setCurrency('JPY');
      setCurrencySymbol('¥');
      setExchangeRate('0.215');
      setStatus('auto');
    }
  }, [open, editingTrip]);

  if (!open) return null;

  const dayCount = getDayCount(startDate, endDate);

  const handleCurrencyChange = (code: string) => {
    const preset = CURRENCY_PRESETS.find((p) => p.code === code);
    if (preset) {
      setCurrency(preset.code);
      setCurrencySymbol(preset.symbol);
      setCountryFlag(preset.flag);
      setExchangeRate(String(preset.defaultRate));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('圖片大小請小於 5 MB');
      return;
    }
    setUploading(true);
    setUploadError('');
    try {
      const url = await uploadTripCoverImage(file, 'trip-banners');
      setCoverUrl(url);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : '圖片上傳失敗，請重試');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const safeEnd = endDate < startDate ? startDate : endDate;
    await onSave({
      title: title.trim(),
      subtitle: subtitle.trim(),
      location: location.trim(),
      country_flag: countryFlag,
      start_date: startDate,
      end_date: safeEnd,
      travelers: travelers.trim() || '2 位旅伴',
      cover_url: coverUrl.trim() || DEFAULT_COVER_PRESETS[0].url,
      currency,
      currency_symbol: currencySymbol,
      exchange_rate: Math.max(0.0001, parseFloat(exchangeRate) || 1),
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {editingTrip ? '編輯旅程設定' : '建立新旅程'}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              封面橫幅將同時用於「我的旅程」卡片與內頁標題圖
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Cover Banner Preview */}
          <div className="space-y-2">
            <div className="relative h-36 rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
              <img
                src={coverUrl || DEFAULT_COVER_PRESETS[0].url}
                alt="旅程封面預覽"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/20 to-transparent" />
              <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                <div className="text-[11px] opacity-90 flex items-center gap-1.5">
                  <span>{countryFlag}</span>
                  <span>{location || '目的地城市'}</span>
                  <span>·</span>
                  <span>{dayCount} 天</span>
                </div>
                <div className="text-base font-extrabold leading-tight truncate">
                  {title || '你的新旅程標題'}
                </div>
              </div>
              <label className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white text-slate-900 text-xs font-bold shadow cursor-pointer transition">
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    上傳中
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    上傳封面圖
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>
            </div>

            {uploadError && (
              <p className="text-xs text-rose-600 font-semibold">{uploadError}</p>
            )}

            {/* Quick preset covers */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {DEFAULT_COVER_PRESETS.map((preset) => {
                const active = coverUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCoverUrl(preset.url)}
                    className={`relative shrink-0 w-16 h-11 rounded-xl overflow-hidden border-2 transition ${
                      active ? 'border-rose-500 ring-2 ring-rose-300' : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                    title={preset.label}
                  >
                    <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <ImagePlus className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="或直接貼上封面圖片網址（選填）"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                旅程名稱 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：京都賞楓慢旅、沖繩海島自駕"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                副標題／攻略主軸（顯示在標題圖上）
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="例如：燒肉 × 秘境海灘 × 美國村慢活 5 日"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">地點／城市</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="例如：那霸・恩納・名護"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">旅伴人數標記</label>
              <input
                type="text"
                value={travelers}
                onChange={(e) => setTravelers(e.target.value)}
                placeholder="例如：2 位成人"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">出發日期</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (e.target.value > endDate) setEndDate(e.target.value);
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                回程日期 <span className="text-slate-400 font-normal">（共 {dayCount} 天）</span>
              </label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">國家與主要幣別</label>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {CURRENCY_PRESETS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                分帳匯率（1 {currency} ≈ NT$）
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            {editingTrip && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">旅程狀態分類</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'auto' | 'upcoming' | 'completed')}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="auto">自動依回程日期判斷</option>
                  <option value="upcoming">強制顯示於「即將出發」</option>
                  <option value="completed">強制歸檔於「已完成」</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 gap-2">
            {editingTrip && onRequestDelete ? (
              <button
                type="button"
                onClick={() => onRequestDelete(editingTrip)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                刪除旅程
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
              >
                {saving ? '儲存中…' : editingTrip ? '儲存變更' : '建立並開始規劃'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
