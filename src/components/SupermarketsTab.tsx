import React, { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import {
  HOKKAIDO_SUPERMARKET_REGIONS,
  googleMapsUrl,
  parseCoordsFromInput,
  type SupermarketRegionMeta,
} from '../lib/presets';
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
  tripId: string;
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

function getSupermarketBadgeClass(tone: string, defaultTone = 'blue'): string {
  const t = tone || defaultTone;
  if (t === 'emerald') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (t === 'rose') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (t === 'amber') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-blue-50 text-blue-700 border-blue-200';
}

export const SupermarketsTab: React.FC<SupermarketsTabProps> = ({
  tripId,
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

  const [region, setRegion] = useState('sapporo');
  const [badge, setBadge] = useState('');
  const [badgeTone, setBadgeTone] = useState('blue');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [hours, setHours] = useState('');
  const [coordInput, setCoordInput] = useState('');
  const [note, setNote] = useState('');
  const [partnerNote, setPartnerNote] = useState('');

  const isHokkaido = tripId === 'hokkaido-2026';

  const regions: SupermarketRegionMeta[] = useMemo(() => {
    if (isHokkaido) return HOKKAIDO_SUPERMARKET_REGIONS;
    const seen = new Map<string, SupermarketRegionMeta>();
    const dots = ['bg-blue-600', 'bg-amber-500', 'bg-rose-500', 'bg-emerald-600'];
    const tones = ['blue', 'amber', 'rose', 'emerald'];
    supermarkets.forEach((sm, idx) => {
      const rId = sm.region || '精選採買清單';
      if (!seen.has(rId)) {
        seen.set(rId, {
          id: rId,
          label: rId,
          shortLabel: rId,
          dotClass: dots[idx % dots.length],
          defaultTone: tones[idx % tones.length],
          defaultBadge: `${rId}・超市`,
        });
      }
    });
    return Array.from(seen.values());
  }, [isHokkaido, supermarkets]);

  const openAdd = (defaultRegion?: string) => {
    setEditing(null);
    setRegion(defaultRegion || (isHokkaido ? 'sapporo' : ''));
    setBadge('');
    const found = HOKKAIDO_SUPERMARKET_REGIONS.find((r) => r.id === defaultRegion);
    setBadgeTone(found ? found.defaultTone : 'blue');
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
    setRegion(item.region || (isHokkaido ? 'sapporo' : ''));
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
      const regionMeta = HOKKAIDO_SUPERMARKET_REGIONS.find((r) => r.id === region);
      await onSaveSupermarket(editing, {
        region: region.trim() || '精選採買清單',
        badge: badge.trim() || (regionMeta ? regionMeta.defaultBadge : ''),
        badge_tone: badgeTone || (regionMeta ? regionMeta.defaultTone : 'blue'),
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
      {/* Top Info Card (Exact Original) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {isHokkaido ? '生鮮超市與晚間折扣攻略（含黑毛和牛）' : '超市與採買清單'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {isHokkaido
                ? '依札幌、旭川、東京住宿位置整理，皆可買到生鮮熟食與黑毛和牛；晚間關門前 1–2 小時常有 20%～50%（半額）折扣。支援旅伴即時新增、刪除與共用備註。'
                : '依住宿位置整理周邊超市、折扣時段與想買清單，支援旅伴即時新增、刪除與共用備註。'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isHokkaido && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                生鮮・熟食・和牛
              </span>
            )}
            <button
              type="button"
              onClick={() => openAdd()}
              className="px-3 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition whitespace-nowrap"
            >
              ＋ 新增超市
            </button>
          </div>
        </div>
        {tip && (
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
            <p>
              <strong>採買提醒：</strong>
              {tip}
            </p>
          </div>
        )}
      </div>

      {/* Region Sections (Exact Original) */}
      <div className="space-y-5">
        {regions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center text-xs text-slate-500">
            目前尚無超市紀錄，點擊上方「＋ 新增超市」即可加入。
          </div>
        ) : (
          regions.map((reg) => {
            const items = supermarkets
              .filter((sm) => (sm.region || '精選採買清單') === reg.id)
              .sort((a, b) => a.sort_order - b.sort_order);

            return (
              <section key={reg.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full ${reg.dotClass} shrink-0`} />
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{reg.label}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAdd(reg.id)}
                    className="px-2.5 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 text-xs font-semibold hover:bg-slate-50 transition shrink-0"
                  >
                    ＋ 新增
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {items.length === 0 ? (
                    <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-center text-xs text-slate-500">
                      目前尚無此區域的超市，點擊右上角「＋ 新增」即可加入。
                    </div>
                  ) : (
                    items.map((sm) => {
                      const isHighlight = sm.badge_tone === 'emerald';
                      const is24h =
                        (sm.hours || '').includes('24 小時') || (sm.hours || '').includes('24H');
                      const hasCoords = sm.lat != null && sm.lng != null;
                      const draft =
                        draftNotes[sm.id] !== undefined ? draftNotes[sm.id] : sm.partner_note || '';

                      return (
                        <div
                          key={sm.id}
                          className={`bg-white rounded-2xl border ${
                            isHighlight ? 'border-emerald-200' : 'border-slate-200'
                          } p-4 shadow-sm flex flex-col justify-between space-y-3`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${getSupermarketBadgeClass(
                                  sm.badge_tone,
                                  reg.defaultTone
                                )}`}
                              >
                                {sm.badge || reg.defaultBadge}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  is24h ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              >
                                {sm.hours || ''}
                              </span>
                            </div>

                            <h4 className="text-sm font-bold text-slate-900">{sm.name}</h4>
                            {sm.address && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{sm.address}</p>
                            )}
                            {sm.note && (
                              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                                {sm.note}
                              </p>
                            )}

                            <div className="mt-2.5 flex items-center gap-1.5">
                              <input
                                type="text"
                                value={draft}
                                onChange={(e) =>
                                  setDraftNotes((prev) => ({ ...prev, [sm.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    onSavePartnerNote(sm, draft);
                                  }
                                }}
                                placeholder="寫下旅伴共用備註（例如：要買和牛、草莓！）"
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
                              />
                              <button
                                type="button"
                                onClick={() => onSavePartnerNote(sm, draft)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-[11px] font-semibold hover:bg-slate-700 shrink-0"
                              >
                                儲存備註
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100 flex-nowrap">
                            <a
                              href={googleMapsUrl(sm.map_query || sm.name, sm.lat, sm.lng)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition whitespace-nowrap"
                            >
                              Google 導航
                            </a>
                            {hasCoords && (
                              <button
                                type="button"
                                onClick={() => onFocusLocation(sm.lat!, sm.lng!, sm.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition whitespace-nowrap"
                              >
                                在地圖查看
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(sm)}
                              title="編輯超市（可刪除）"
                              aria-label="編輯超市"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-200 border border-slate-200 transition shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })
        )}
      </div>

      {/* Add / Edit Supermarket Modal (Exact Original) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? '編輯超市' : '新增超市'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">區域</label>
                  {isHokkaido ? (
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="sapporo">札幌（12/25–12/27）</option>
                      <option value="asahikawa">旭川（12/27–12/31）</option>
                      <option value="tokyo">東京（12/31–01/02）</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      placeholder="例如：市區飯店周邊"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    營業時間
                  </label>
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="例如 08:00–22:00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">超市名稱</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如 業務超市 秋葉原店"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  標籤（選填）
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="例如 東京・買和牛首選（留空則依區域自動帶入）"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  地址／位置說明（選填）
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="例如 東京都台東區…（距民宿步行 5 分）"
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
                  placeholder="貼上 Google Maps 網址，或輸入 35.7074, 139.7742"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  超市攻略／特色說明（選填）
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="折扣時段、必買和牛、熟食或公休提醒..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  旅伴共用備註（選填）
                </label>
                <input
                  type="text"
                  value={partnerNote}
                  onChange={(e) => setPartnerNote(e.target.value)}
                  placeholder="例如：想買草莓跟和牛回民宿煎！"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onRequestDeleteSupermarket(editing);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition"
                  >
                    刪除超市
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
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
      )}
    </div>
  );
};
