import React, { useMemo, useState } from 'react';
import { MapPin, Navigation, Pencil, Plus, Trash2, X } from 'lucide-react';
import { googleMapsUrl, parseCoordsFromInput } from '../lib/presets';
import type { HubTripSupermarket } from '../types';

export interface SupermarketFormValues {
  region: string;
  badge: string;
  badge_tone: string;
  name: string;
  address: string;
  hours: string;
  note: string;
  partner_note: string;
  lat: number | null;
  lng: number | null;
}

interface SupermarketsTabProps {
  tip: string;
  supermarkets: HubTripSupermarket[];
  onFocusLocation: (lat: number, lng: number, label: string) => void;
  onSaveSupermarket: (
    editing: HubTripSupermarket | null,
    values: SupermarketFormValues
  ) => Promise<void>;
  onSavePartnerNote: (item: HubTripSupermarket, note: string) => Promise<void>;
  onRequestDeleteSupermarket: (item: HubTripSupermarket) => void;
}

const BADGE_CLASS: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-700',
  amber: 'bg-amber-50 text-amber-700',
  rose: 'bg-rose-50 text-rose-700',
  emerald: 'bg-emerald-50 text-emerald-700',
};

export const SupermarketsTab: React.FC<SupermarketsTabProps> = ({
  tip,
  supermarkets,
  onFocusLocation,
  onSaveSupermarket,
  onSavePartnerNote,
  onRequestDeleteSupermarket,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HubTripSupermarket | null>(null);
  const [saving, setSaving] = useState(false);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const [region, setRegion] = useState('');
  const [badge, setBadge] = useState('');
  const [badgeTone, setBadgeTone] = useState('blue');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [hours, setHours] = useState('');
  const [coordInput, setCoordInput] = useState('');
  const [note, setNote] = useState('');
  const [partnerNote, setPartnerNote] = useState('');

  const grouped = useMemo(() => {
    const map = new Map<string, HubTripSupermarket[]>();
    const sorted = [...supermarkets].sort((a, b) => a.sort_order - b.sort_order);
    sorted.forEach((s) => {
      const key = s.region || '精選採買清單';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    return Array.from(map.entries());
  }, [supermarkets]);

  const openAdd = () => {
    setEditing(null);
    setRegion('');
    setBadge('');
    setBadgeTone('blue');
    setName('');
    setAddress('');
    setHours('');
    setCoordInput('');
    setNote('');
    setPartnerNote('');
    setModalOpen(true);
  };

  const openEdit = (item: HubTripSupermarket) => {
    setEditing(item);
    setRegion(item.region || '');
    setBadge(item.badge || '');
    setBadgeTone(item.badge_tone || 'blue');
    setName(item.name || '');
    setAddress(item.address || '');
    setHours(item.hours || '');
    setCoordInput(item.lat != null && item.lng != null ? `${item.lat}, ${item.lng}` : '');
    setNote(item.note || '');
    setPartnerNote(item.partner_note || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const { lat, lng } = parseCoordsFromInput(coordInput);
      await onSaveSupermarket(editing, {
        region: region.trim() || '精選採買清單',
        badge: badge.trim(),
        badge_tone: badgeTone,
        name: name.trim(),
        address: address.trim(),
        hours: hours.trim(),
        note: note.trim(),
        partner_note: partnerNote.trim(),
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
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              超市與採買清單
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              整理住宿周邊超市、折扣時段與想買的生鮮伴手禮，支援旅伴即時新增與備註。
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            新增超市
          </button>
        </div>
        {tip && (
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <strong>採買提醒：</strong>
            {tip}
          </div>
        )}
      </div>

      {grouped.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          尚未新增超市，點擊上方「＋ 新增超市」建立這趟旅程的採買口袋名單。
        </div>
      ) : (
        grouped.map(([groupName, items]) => (
          <div key={groupName} className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2 px-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              {groupName}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {items.map((item) => {
                const draft =
                  draftNotes[item.id] !== undefined ? draftNotes[item.id] : item.partner_note || '';
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        {item.badge ? (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              BADGE_CLASS[item.badge_tone] || BADGE_CLASS.blue
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : (
                          <span />
                        )}
                        {item.hours && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            {item.hours}
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900">{item.name}</h4>
                        {item.address && (
                          <p className="text-xs text-slate-500 mt-0.5">{item.address}</p>
                        )}
                      </div>

                      {item.note && (
                        <p className="text-xs text-slate-700 leading-relaxed">{item.note}</p>
                      )}

                      {/* Inline partner note */}
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="寫下旅伴共用採買備註…"
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                        />
                        <button
                          type="button"
                          onClick={() => onSavePartnerNote(item, draft)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-700 shrink-0"
                        >
                          儲存
                        </button>
                      </div>
                    </div>

                    {/* Bottom Action Row with bottom-right pencil icon */}
                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={googleMapsUrl(item.map_query || item.name, item.lat, item.lng)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition whitespace-nowrap"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Google 導航
                        </a>
                        {item.lat != null && item.lng != null && (
                          <button
                            type="button"
                            onClick={() => onFocusLocation(item.lat!, item.lng!, item.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition whitespace-nowrap"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span className="sm:hidden">看地圖</span>
                            <span className="hidden sm:inline">在地圖查看</span>
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition shrink-0"
                        title="編輯超市"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      {/* Add/Edit Supermarket Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">
                {editing ? '編輯超市' : '新增超市'}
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">區域分組</label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="例如：札幌、東京上野"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">營業時間</label>
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="08:00–22:00 / 24H"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  超市名稱 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：AEON 札幌琴似店"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">標籤（選填）</label>
                  <input
                    type="text"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="例如：24H 營業"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">標籤顏色</label>
                  <select
                    value={badgeTone}
                    onChange={(e) => setBadgeTone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  >
                    <option value="blue">雪藍</option>
                    <option value="amber">暖橘</option>
                    <option value="rose">玫紅</option>
                    <option value="emerald">翠綠</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">地址／位置說明</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="車站出口步行幾分鐘"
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
                  placeholder="43.0815, 141.3075"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">攻略／特色說明</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：19:30 開始貼半額折價券"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">旅伴共用備註</label>
                <input
                  type="text"
                  value={partnerNote}
                  onChange={(e) => setPartnerNote(e.target.value)}
                  placeholder="例如：想買草莓跟和牛！"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onRequestDeleteSupermarket(editing);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    刪除超市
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
