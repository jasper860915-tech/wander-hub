import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Compass,
  Grid2X2,
  Home,
  LayoutList,
  Link2,
  Luggage,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_COVER_PRESETS,
  formatDateRange,
  getTripLifecycle,
} from '../lib/presets';
import type { HubTab, HubTrip, ThemeId } from '../types';
import { ThemeSwitcher } from './ThemeSwitcher';

interface HubViewsProps {
  trips: HubTrip[];
  stopCounts: Record<string, { total: number; visited: number }>;
  loading: boolean;
  hubTab: HubTab;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  onChangeHubTab: (tab: HubTab) => void;
  onOpenTrip: (tripId: string) => void;
  onCreateTrip: () => void;
  onEditTrip: (trip: HubTrip) => void;
  onToast: (msg: string) => void;
}

export const HubViews: React.FC<HubViewsProps> = ({
  trips,
  stopCounts,
  loading,
  hubTab,
  theme,
  onChangeTheme,
  onChangeHubTab,
  onOpenTrip,
  onCreateTrip,
  onEditTrip,
  onToast,
}) => {
  const [bucket, setBucket] = useState<'upcoming' | 'completed'>('upcoming');
  const [gridCols, setGridCols] = useState<2 | 1>(2);
  const [query, setQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShareLink = async () => {
    const url = window.location.origin + '/';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedLink(true);
      onToast('已複製分享連結，可直接貼給旅伴！');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onToast(`請手動複製網址：${url}`);
    }
  };

  const enriched = useMemo(() => {
    return trips.map((trip) => ({
      trip,
      meta: getTripLifecycle(trip),
      stats: stopCounts[trip.id] || { total: 0, visited: 0 },
    }));
  }, [trips, stopCounts]);

  const upcomingTrips = useMemo(
    () =>
      enriched
        .filter((x) => x.meta.bucket === 'upcoming')
        .sort((a, b) => a.trip.start_date.localeCompare(b.trip.start_date)),
    [enriched]
  );

  const completedTrips = useMemo(
    () =>
      enriched
        .filter((x) => x.meta.bucket === 'completed')
        .sort((a, b) => b.trip.start_date.localeCompare(a.trip.start_date)),
    [enriched]
  );

  const nextHero = upcomingTrips[0] || completedTrips[0] || null;
  const totalDaysAll = enriched.reduce((sum, x) => sum + x.meta.dayCount, 0);

  const filteredTrips = bucket === 'upcoming' ? upcomingTrips : completedTrips;

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return enriched;
    return enriched.filter(({ trip }) =>
      [trip.title, trip.subtitle, trip.location, trip.currency]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [enriched, query]);

  return (
    <div className="min-h-screen pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 app-header border-b">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onChangeHubTab('home')}
            className="flex items-center gap-2.5 text-left group"
            title="回到首頁"
          >
            <img
              src="/apple-touch-icon.png?v=2"
              alt="我的旅程"
              className="w-9 h-9 rounded-xl object-cover shadow-sm ring-1 ring-black/10 group-hover:scale-105 transition shrink-0"
            />
            <div>
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 leading-tight">
                我的旅程
              </div>
              <div className="text-[11px] text-slate-500 leading-tight">
                WanderHub · 雲端即時同步
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <ThemeSwitcher theme={theme} onChange={onChangeTheme} />
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 shadow-sm transition whitespace-nowrap"
              title="複製網站分享連結給旅伴"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>已複製連結</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>分享連結</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="aspect-[4/4.3] rounded-3xl bg-white/70 border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : hubTab === 'home' ? (
          /* ================= HOME VIEW ================= */
          <div className="space-y-6">
            {/* Hero Countdown Card */}
            {nextHero ? (
              <div
                onClick={() => onOpenTrip(nextHero.trip.id)}
                className="relative rounded-3xl overflow-hidden bg-white border border-slate-200 shadow-md cursor-pointer group transition hover:shadow-lg"
              >
                <div className="relative h-56 sm:h-72 overflow-hidden bg-slate-900">
                  <img
                    src={nextHero.trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
                    alt={nextHero.trip.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/15 to-transparent" />
                  <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-rose-500 text-white text-[11px] font-bold shadow">
                      {nextHero.meta.inProgress
                        ? '✈️ 旅程進行中'
                        : nextHero.meta.bucket === 'upcoming'
                        ? '即將出發'
                        : '最近完成的旅程'}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md text-white text-[11px] font-semibold">
                      {nextHero.trip.travelers}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditTrip(nextHero.trip);
                    }}
                    className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 flex items-center justify-center shadow transition"
                    title="編輯旅程設定"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 truncate">
                      {nextHero.trip.title}
                    </h1>
                    {nextHero.trip.subtitle && (
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
                        {nextHero.trip.subtitle}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-2">
                      <span>
                        {nextHero.trip.country_flag} {formatDateRange(nextHero.trip.start_date, nextHero.trip.end_date)}
                      </span>
                      <span>· {nextHero.meta.dayCount} 天</span>
                      {nextHero.stats.total > 0 && (
                        <span>
                          · 已打卡 {nextHero.stats.visited}/{nextHero.stats.total} 站
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 pl-2 border-l border-slate-200/80">
                    {nextHero.meta.inProgress ? (
                      <>
                        <div className="text-xl sm:text-2xl font-black text-emerald-600">出發中</div>
                        <div className="text-[11px] text-slate-500">點擊開啟行程</div>
                      </>
                    ) : nextHero.meta.daysUntil > 0 ? (
                      <>
                        <div className="text-2xl sm:text-3xl font-black text-slate-900 leading-none">
                          {nextHero.meta.daysUntil}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 mt-1">天後出發</div>
                      </>
                    ) : (
                      <>
                        <div className="text-xl font-black text-slate-700">已完成</div>
                        <div className="text-[11px] text-slate-500">回顧行程</div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-3">
                <Sparkles className="w-8 h-8 text-rose-500 mx-auto" />
                <h2 className="text-lg font-extrabold text-slate-900">建立你的第一趟旅程</h2>
                <p className="text-xs text-slate-500">
                  所有未來的旅行都能在這裡規劃、打卡、記帳並永久保存回憶。
                </p>
                <button
                  type="button"
                  onClick={onCreateTrip}
                  className="px-5 py-2.5 rounded-full bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 transition"
                >
                  ＋ 建立新旅程
                </button>
              </div>
            )}

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 text-center shadow-sm">
                <div className="text-xl sm:text-2xl font-black text-slate-900">{trips.length}</div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">累計旅程</div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 text-center shadow-sm">
                <div className="text-xl sm:text-2xl font-black text-rose-500">{upcomingTrips.length}</div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">即將出發</div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 text-center shadow-sm">
                <div className="text-xl sm:text-2xl font-black text-sky-600">{totalDaysAll}</div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">累積天數</div>
              </div>
            </div>

            {/* Horizontal Strip of All Trips */}
            {enriched.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">所有旅程快選</h2>
                  <button
                    type="button"
                    onClick={() => onChangeHubTab('trips')}
                    className="text-xs font-bold text-rose-500 hover:text-rose-600"
                  >
                    查看全部 →
                  </button>
                </div>
                <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
                  {enriched.map(({ trip, meta }) => (
                    <button
                      key={trip.id}
                      type="button"
                      onClick={() => onOpenTrip(trip.id)}
                      className="shrink-0 w-40 sm:w-44 text-left group"
                    >
                      <div className="relative aspect-[4/3.6] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-sm">
                        <img
                          src={trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
                          alt={trip.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                        <div className="absolute bottom-2 left-2.5 right-2.5 text-white">
                          <div className="text-xs font-extrabold truncate">{trip.title}</div>
                          <div className="text-[10px] opacity-85 truncate">
                            {trip.country_flag} {trip.start_date.slice(0, 7).replace('-', '/')} · {meta.dayCount} 天
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : hubTab === 'trips' ? (
          /* ================= MY TRIPS PHOTO WALL ================= */
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                  我的旅程
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  你一生的旅程，都在同一個地方
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGridCols(gridCols === 2 ? 1 : 2)}
                  className="w-9 h-9 rounded-full bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50 shadow-sm transition"
                  title={gridCols === 2 ? '切換為列表檢視' : '切換為相片格狀檢視'}
                >
                  {gridCols === 2 ? (
                    <LayoutList className="w-4 h-4" />
                  ) : (
                    <Grid2X2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onCreateTrip}
                  className="w-9 h-9 rounded-full bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-50 shadow-sm transition"
                  title="新增旅程"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Upcoming / Completed Pills */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBucket('upcoming')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                  bucket === 'upcoming'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/80 border border-slate-200 text-slate-600 hover:bg-white'
                }`}
              >
                即將出發 ({upcomingTrips.length})
              </button>
              <button
                type="button"
                onClick={() => setBucket('completed')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                  bucket === 'completed'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white/80 border border-slate-200 text-slate-600 hover:bg-white'
                }`}
              >
                已完成 ({completedTrips.length})
              </button>
            </div>

            {/* Photo Card Grid */}
            {filteredTrips.length === 0 ? (
              <div className="rounded-3xl bg-white/90 border border-dashed border-slate-300 p-10 text-center space-y-3">
                <Compass className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-slate-700">
                  {bucket === 'upcoming' ? '目前還沒有即將出發的旅程' : '還沒有已完成的旅程紀錄'}
                </div>
                <p className="text-xs text-slate-500">
                  點擊下方「＋」即可建立下一趟旅行，自動產生每日行程與專屬分帳！
                </p>
                <button
                  type="button"
                  onClick={onCreateTrip}
                  className="px-4 py-2 rounded-full bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 transition"
                >
                  ＋ 建立新旅程
                </button>
              </div>
            ) : gridCols === 2 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
                {filteredTrips.map(({ trip, meta, stats }) => (
                  <div
                    key={trip.id}
                    onClick={() => onOpenTrip(trip.id)}
                    className="relative aspect-[4/4.35] rounded-3xl overflow-hidden bg-slate-900 border border-white/40 shadow-md cursor-pointer group transition hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    <img
                      src={trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
                      alt={trip.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-slate-950/10" />

                    {/* Top badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md text-white text-[10px] font-bold">
                        {meta.inProgress
                          ? '進行中'
                          : meta.bucket === 'upcoming' && meta.daysUntil > 0
                          ? `${meta.daysUntil} 天後`
                          : `${meta.dayCount} 天`}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTrip(trip);
                        }}
                        className="w-7 h-7 rounded-full bg-black/45 hover:bg-white text-white hover:text-slate-900 backdrop-blur-md flex items-center justify-center transition"
                        title="編輯旅程"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Bottom text */}
                    <div className="absolute bottom-3 left-3 right-3 text-white space-y-1">
                      <div className="text-sm sm:text-base font-extrabold leading-snug line-clamp-2 drop-shadow">
                        {trip.title}
                      </div>
                      <div className="text-[11px] text-white/85 flex items-center gap-1 truncate">
                        <span>{trip.country_flag}</span>
                        <span className="truncate">
                          {trip.start_date.replace(/-/g, '/')} – {trip.end_date.slice(5).replace('-', '/')}
                        </span>
                      </div>
                      {stats.total > 0 && (
                        <div className="text-[10px] text-emerald-300 font-semibold">
                          ✓ 已打卡 {stats.visited} / {stats.total} 站
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTrips.map(({ trip, meta, stats }) => (
                  <div
                    key={trip.id}
                    onClick={() => onOpenTrip(trip.id)}
                    className="rounded-2xl bg-white border border-slate-200 p-3 flex items-center gap-3.5 shadow-sm hover:shadow-md cursor-pointer transition"
                  >
                    <img
                      src={trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
                      alt={trip.title}
                      className="w-24 h-20 rounded-xl object-cover shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900 truncate">
                          {trip.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold shrink-0">
                          {meta.dayCount} 天
                        </span>
                      </div>
                      {trip.subtitle && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">{trip.subtitle}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDateRange(trip.start_date, trip.end_date)}
                        </span>
                        {trip.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {trip.location}
                          </span>
                        )}
                        {stats.total > 0 && (
                          <span className="text-emerald-600 font-semibold">
                            已打卡 {stats.visited}/{stats.total}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTrip(trip);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
                      title="編輯旅程"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ================= SEARCH VIEW ================= */
          <div className="space-y-4">
            <h1 className="text-2xl font-black text-slate-900">搜尋旅程</h1>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="輸入國家、城市或旅程名稱（如：北海道、東京、滑雪）"
                className="w-full pl-10 pr-4 py-3 text-sm rounded-2xl bg-white border border-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {searchMatches.map(({ trip, meta }) => (
                <div
                  key={trip.id}
                  onClick={() => onOpenTrip(trip.id)}
                  className="rounded-2xl bg-white border border-slate-200 p-3 flex items-center gap-3.5 shadow-sm hover:shadow-md cursor-pointer transition"
                >
                  <img
                    src={trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
                    alt={trip.title}
                    className="w-20 h-20 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-slate-900 truncate">
                      {trip.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      {trip.country_flag} {trip.location || '未填寫地點'} · {meta.dayCount} 天
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {formatDateRange(trip.start_date, trip.end_date)}
                    </div>
                  </div>
                </div>
              ))}
              {searchMatches.length === 0 && (
                <div className="sm:col-span-2 text-center py-10 text-xs text-slate-500">
                  找不到符合「{query}」的旅程
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Floating Glassmorphic Bottom Dock */}
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40">
        <div className="glass-dock rounded-full px-2.5 py-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeHubTab('home')}
            className={`px-4 py-2 rounded-full flex items-center gap-1.5 text-xs font-bold transition ${
              hubTab === 'home'
                ? 'bg-slate-900/10 text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
            title="首頁"
          >
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">首頁</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeHubTab('search')}
            className={`px-4 py-2 rounded-full flex items-center gap-1.5 text-xs font-bold transition ${
              hubTab === 'search'
                ? 'bg-slate-900/10 text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
            title="搜尋"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">搜尋</span>
          </button>

          <button
            type="button"
            onClick={onCreateTrip}
            className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md hover:scale-105 transition"
            title="新增旅程"
          >
            <Plus className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onChangeHubTab('trips')}
            className={`px-4 py-2 rounded-full flex items-center gap-1.5 text-xs font-bold transition ${
              hubTab === 'trips'
                ? 'bg-slate-900/10 text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
            title="我的旅程"
          >
            <Luggage className="w-4 h-4" />
            <span className="hidden sm:inline">旅程</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
