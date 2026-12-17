import React, { useEffect, useState } from 'react';
import { BedDouble, MapPin, Pencil, Plane, Plus, Train, Trash2, X } from 'lucide-react';
import { parseCoordsFromInput } from '../lib/presets';
import type { HubTripBooking } from '../types';

export interface BookingFormValues {
  kind: 'flight' | 'hotel' | 'transport';
  badge: string;
  badge_tone: string;
  title: string;
  code: string;
  depart_time: string;
  depart_sub: string;
  arrive_time: string;
  arrive_sub: string;
  price: string;
  address: string;
  details: string;
  warning: string;
  lat: number | null;
  lng: number | null;
}

interface BookingsTabProps {
  bookings: HubTripBooking[];
  onFocusLocation: (lat: number, lng: number, label: string) => void;
  onSaveBooking: (editing: HubTripBooking | null, values: BookingFormValues) => Promise<void>;
  onRequestDeleteBooking: (booking: HubTripBooking) => void;
}

const TONE_MAP: Record<string, string> = {
  amber: 'bg-amber-100 text-amber-800',
  sky: 'bg-sky-100 text-sky-800',
  orange: 'bg-orange-100 text-orange-800',
  blue: 'bg-blue-50 text-blue-700',
  rose: 'bg-rose-50 text-rose-700',
  emerald: 'bg-emerald-50 text-emerald-700',
};

export const BookingsTab: React.FC<BookingsTabProps> = ({
  bookings,
  onFocusLocation,
  onSaveBooking,
  onRequestDeleteBooking,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HubTripBooking | null>(null);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<'flight' | 'hotel' | 'transport'>('flight');
  const [badge, setBadge] = useState('');
  const [badgeTone, setBadgeTone] = useState('sky');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [departTime, setDepartTime] = useState('');
  const [departSub, setDepartSub] = useState('');
  const [arriveTime, setArriveTime] = useState('');
  const [arriveSub, setArriveSub] = useState('');
  const [price, setPrice] = useState('');
  const [address, setAddress] = useState('');
  const [details, setDetails] = useState('');
  const [warning, setWarning] = useState('');
  const [coordInput, setCoordInput] = useState('');

  const flights = bookings.filter((b) => b.kind === 'flight' || b.kind === 'transport');
  const hotels = bookings.filter((b) => b.kind === 'hotel');

  const openAdd = (defaultKind: 'flight' | 'hotel') => {
    setEditing(null);
    setKind(defaultKind);
    setBadge('');
    setBadgeTone(defaultKind === 'flight' ? 'sky' : 'blue');
    setTitle('');
    setCode('');
    setDepartTime('');
    setDepartSub('');
    setArriveTime('');
    setArriveSub('');
    setPrice('');
    setAddress('');
    setDetails('');
    setWarning('');
    setCoordInput('');
    setModalOpen(true);
  };

  const openEdit = (b: HubTripBooking) => {
    setEditing(b);
    setKind(b.kind);
    setBadge(b.badge || '');
    setBadgeTone(b.badge_tone || 'sky');
    setTitle(b.title || '');
    setCode(b.code || '');
    setDepartTime(b.depart_time || '');
    setDepartSub(b.depart_sub || '');
    setArriveTime(b.arrive_time || '');
    setArriveSub(b.arrive_sub || '');
    setPrice(b.price || '');
    setAddress(b.address || '');
    setDetails(b.details || '');
    setWarning(b.warning || '');
    setCoordInput(b.lat != null && b.lng != null ? `${b.lat}, ${b.lng}` : '');
    setModalOpen(true);
  };

  useEffect(() => {
    if (!modalOpen) setSaving(false);
  }, [modalOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const { lat, lng } = parseCoordsFromInput(coordInput);
      await onSaveBooking(editing, {
        kind,
        badge: badge.trim(),
        badge_tone: badgeTone,
        title: title.trim(),
        code: code.trim(),
        depart_time: departTime.trim(),
        depart_sub: departSub.trim(),
        arrive_time: arriveTime.trim(),
        arrive_sub: arriveSub.trim(),
        price: price.trim(),
        address: address.trim(),
        details: details.trim(),
        warning: warning.trim(),
        lat,
        lng,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Flights & Transport */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Plane className="w-5 h-5 text-rose-500" />
            航班與交通預約
          </h3>
          <button
            type="button"
            onClick={() => openAdd('flight')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            新增航班／交通
          </button>
        </div>

        {flights.length === 0 ? (
          <div className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            尚未新增航班或交通預約，點右上角即可記錄訂位代號與行李額度。
          </div>
        ) : (
          <div className="space-y-3.5">
            {flights.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 p-4 bg-slate-50/70 space-y-2 relative"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {b.kind === 'transport' ? (
                      <Train className="w-4 h-4 text-sky-600" />
                    ) : (
                      <Plane className="w-4 h-4 text-rose-500" />
                    )}
                    {b.badge && (
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                          TONE_MAP[b.badge_tone] || TONE_MAP.sky
                        }`}
                      >
                        {b.badge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {b.code && (
                      <span className="text-xs font-mono text-slate-600">
                        訂位代號：{b.code}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-700 transition"
                      title="編輯"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {(b.depart_time || b.arrive_time) ? (
                  <div className="flex items-center justify-between pt-1 gap-2">
                    <div className="min-w-0">
                      <p className="text-base sm:text-lg font-extrabold text-slate-900 whitespace-nowrap leading-tight">
                        {b.depart_time}
                      </p>
                      {b.depart_sub && (
                        <p className="text-xs font-normal text-slate-500 mt-0.5 whitespace-nowrap">
                          {b.depart_sub}
                        </p>
                      )}
                    </div>
                    <div className="text-center px-2 min-w-0">
                      <p className="text-xs font-bold text-slate-700">{b.title}</p>
                      <div className="w-16 sm:w-20 h-0.5 bg-slate-300 my-1 mx-auto" />
                      {b.price && <p className="text-[11px] text-slate-500">{b.price}</p>}
                    </div>
                    <div className="text-right min-w-0">
                      <p className="text-base sm:text-lg font-extrabold text-slate-900 whitespace-nowrap leading-tight">
                        {b.arrive_time}
                      </p>
                      {b.arrive_sub && (
                        <p className="text-xs font-normal text-slate-500 mt-0.5 whitespace-nowrap">
                          {b.arrive_sub}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm font-extrabold text-slate-900">{b.title}</div>
                )}

                {b.details && (
                  <p className="text-xs text-slate-600 pt-1.5 border-t border-slate-200/80">
                    {b.details}
                  </p>
                )}
                {b.warning && (
                  <p className="text-xs text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5 border border-amber-200">
                    ⚠️ {b.warning}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hotels */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-blue-600" />
            住宿資訊
          </h3>
          <button
            type="button"
            onClick={() => openAdd('hotel')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            新增住宿
          </button>
        </div>

        {hotels.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            尚未新增住宿，可記錄飯店名稱、地址、入住退房時間與確認碼。
          </div>
        ) : (
          hotels.map((h) => (
            <div
              key={h.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <BedDouble className="w-4 h-4 text-blue-600 shrink-0" />
                  {h.title}
                </h4>
                <div className="flex items-center gap-2 shrink-0">
                  {h.badge && (
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                        TONE_MAP[h.badge_tone] || TONE_MAP.blue
                      }`}
                    >
                      {h.badge}
                    </span>
                  )}
                  {h.code && (
                    <span className="text-xs font-mono text-slate-600">確認碼：{h.code}</span>
                  )}
                </div>
              </div>

              {h.address && (
                <p className="text-sm font-semibold text-slate-800">{h.address}</p>
              )}

              {(h.depart_time || h.arrive_time) && (
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-slate-500 block">入住</span>
                    <span className="font-bold text-slate-900">{h.depart_time || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">退房</span>
                    <span className="font-bold text-slate-900">{h.arrive_time || '—'}</span>
                  </div>
                </div>
              )}

              {h.details && <p className="text-xs text-slate-600">{h.details}</p>}
              {h.warning && (
                <p className="text-xs text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">
                  ⚠️ {h.warning}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-500">{h.price}</span>
                <div className="flex items-center gap-2">
                  {h.lat != null && h.lng != null && (
                    <button
                      type="button"
                      onClick={() => onFocusLocation(h.lat!, h.lng!, h.title)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-700 transition"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      在地圖查看位置
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(h)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                    title="編輯住宿"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Booking Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">
                {editing ? '編輯預訂項目' : '新增航班／住宿'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">類型</label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as 'flight' | 'hotel' | 'transport')}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  >
                    <option value="flight">✈️ 航班</option>
                    <option value="hotel">🏨 住宿</option>
                    <option value="transport">🚄 交通／租車</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">標籤</label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder={kind === 'hotel' ? '12/25–12/27' : '去程 · 12/25 (五)'}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  名稱 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={kind === 'hotel' ? '飯店或民宿名稱' : '航空公司與班次（如：台灣虎航 IT234）'}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {kind === 'hotel' ? '入住時間' : '出發時間與代碼'}
                  </label>
                  <input
                    type="text"
                    value={departTime}
                    onChange={(e) => setDepartTime(e.target.value)}
                    placeholder={kind === 'hotel' ? '12/31 15:00 後' : '06:20 TPE'}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {kind === 'hotel' ? '退房時間' : '抵達時間與代碼'}
                  </label>
                  <input
                    type="text"
                    value={arriveTime}
                    onChange={(e) => setArriveTime(e.target.value)}
                    placeholder={kind === 'hotel' ? '01/02 10:00 前' : '10:55 CTS'}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {kind !== 'hotel' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">出發航廈／地點</label>
                    <input
                      type="text"
                      value={departSub}
                      onChange={(e) => setDepartSub(e.target.value)}
                      placeholder="桃園 T1"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">抵達航廈／地點</label>
                    <input
                      type="text"
                      value={arriveSub}
                      onChange={(e) => setArriveSub(e.target.value)}
                      placeholder="新千歲"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">訂位代號／確認碼</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="TDV2WX"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">費用備註</label>
                  <input
                    type="text"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="TWD 16,449"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {kind === 'hotel' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">地址</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="完整地址與車站步行距離"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Google 地圖連結或座標（選填）
                    </label>
                    <input
                      type="text"
                      value={coordInput}
                      onChange={(e) => setCoordInput(e.target.value)}
                      placeholder="43.0804, 141.3083"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">詳細資訊（行李／座位等）</label>
                <input
                  type="text"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="手提 10kg + 託運 20kg"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">重要提醒（黃／紅框標示）</label>
                <input
                  type="text"
                  value={warning}
                  onChange={(e) => setWarning(e.target.value)}
                  placeholder="例如：無電梯、提前 2 小時到機場"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onRequestDeleteBooking(editing);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    刪除
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 disabled:opacity-60"
                  >
                    {saving ? '儲存中…' : '儲存並同步'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
