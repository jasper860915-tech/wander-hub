import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Search,
  Train,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_COVER_PRESETS,
  STOP_CATEGORIES,
  formatDateRange,
  googleMapsUrl,
  uid,
} from '../lib/presets';
import { supabase } from '../lib/supabase';
import type {
  HubTrip,
  HubTripBooking,
  HubTripChecklistItem,
  HubTripDay,
  HubTripExpense,
  HubTripStop,
  HubTripSupermarket,
  ThemeId,
  TripDetailTab,
} from '../types';
import { BookingsTab, type BookingFormValues } from './BookingsTab';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DayModal, type DayFormValues } from './DayModal';
import { SplitTab, type ExpenseFormValues } from './SplitTab';
import { StopModal, type StopFormValues } from './StopModal';
import { SupermarketsTab, type SupermarketFormValues } from './SupermarketsTab';
import { ThemeSwitcher } from './ThemeSwitcher';
import { TripMap, type FocusTarget } from './TripMap';

interface TripDetailViewProps {
  trip: HubTrip;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  onBackToHub: () => void;
  onEditTrip: (trip: HubTrip) => void;
  onTripUpdated: (updated: HubTrip) => void;
  onToast: (msg: string) => void;
}

type PendingDelete =
  | { kind: 'stop'; item: HubTripStop }
  | { kind: 'day'; item: HubTripDay }
  | { kind: 'booking'; item: HubTripBooking }
  | { kind: 'supermarket'; item: HubTripSupermarket }
  | { kind: 'expense'; item: HubTripExpense };

export const TripDetailView: React.FC<TripDetailViewProps> = ({
  trip,
  theme,
  onChangeTheme,
  onBackToHub,
  onEditTrip,
  onTripUpdated,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<TripDetailTab>('itinerary');
  const [days, setDays] = useState<HubTripDay[]>([]);
  const [stops, setStops] = useState<HubTripStop[]>([]);
  const [bookings, setBookings] = useState<HubTripBooking[]>([]);
  const [supermarkets, setSupermarkets] = useState<HubTripSupermarket[]>([]);
  const [checklist, setChecklist] = useState<HubTripChecklistItem[]>([]);
  const [expenses, setExpenses] = useState<HubTripExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncOk, setSyncOk] = useState(true);

  // Itinerary & map UI state
  const [selectedDayId, setSelectedDayId] = useState<string>('all');
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Places search UI
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeCat, setPlaceCat] = useState('all');

  // Checklist input
  const [newCheckText, setNewCheckText] = useState('');

  // Modals
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopModalDefaultDayId, setStopModalDefaultDayId] = useState('');
  const [editingStop, setEditingStop] = useState<HubTripStop | null>(null);
  const [savingStop, setSavingStop] = useState(false);

  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [editingDay, setEditingDay] = useState<HubTripDay | null>(null);
  const [savingDay, setSavingDay] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAllTripData = useCallback(async () => {
    try {
      const [dRes, sRes, bRes, smRes, cRes, eRes] = await Promise.all([
        supabase
          .from('hub_trip_days')
          .select('*')
          .eq('trip_id', trip.id)
          .order('day_index', { ascending: true }),
        supabase
          .from('hub_trip_stops')
          .select('*')
          .eq('trip_id', trip.id)
          .order('sort_order', { ascending: true }),
        supabase
          .from('hub_trip_bookings')
          .select('*')
          .eq('trip_id', trip.id)
          .order('sort_order', { ascending: true }),
        supabase
          .from('hub_trip_supermarkets')
          .select('*')
          .eq('trip_id', trip.id)
          .order('sort_order', { ascending: true }),
        supabase
          .from('hub_trip_checklist')
          .select('*')
          .eq('trip_id', trip.id)
          .order('created_at', { ascending: true }),
        supabase
          .from('hub_trip_expenses')
          .select('*')
          .eq('trip_id', trip.id)
          .order('created_at', { ascending: false }),
      ]);

      if (dRes.data) setDays(dRes.data as HubTripDay[]);
      if (sRes.data) setStops(sRes.data as HubTripStop[]);
      if (bRes.data) setBookings(bRes.data as HubTripBooking[]);
      if (smRes.data) setSupermarkets(smRes.data as HubTripSupermarket[]);
      if (cRes.data) setChecklist(cRes.data as HubTripChecklistItem[]);
      if (eRes.data) setExpenses(eRes.data as HubTripExpense[]);
      setSyncOk(true);
    } catch {
      setSyncOk(false);
    } finally {
      setLoading(false);
    }
  }, [trip.id]);

  useEffect(() => {
    setLoading(true);
    setSelectedDayId('all');
    fetchAllTripData();

    const channel = supabase
      .channel(`hub-trip-${trip.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hub_trip_days', filter: `trip_id=eq.${trip.id}` },
        fetchAllTripData
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hub_trip_stops', filter: `trip_id=eq.${trip.id}` },
        fetchAllTripData
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hub_trip_bookings', filter: `trip_id=eq.${trip.id}` },
        fetchAllTripData
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hub_trip_supermarkets', filter: `trip_id=eq.${trip.id}` },
        fetchAllTripData
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hub_trip_checklist', filter: `trip_id=eq.${trip.id}` },
        fetchAllTripData
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hub_trip_expenses', filter: `trip_id=eq.${trip.id}` },
        fetchAllTripData
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [trip.id, fetchAllTripData]);

  // Derived helpers
  const stopsByDay = useMemo(() => {
    const map = new Map<string, HubTripStop[]>();
    days.forEach((d) => map.set(d.id, []));
    stops.forEach((s) => {
      if (!map.has(s.day_id)) map.set(s.day_id, []);
      map.get(s.day_id)!.push(s);
    });
    map.forEach((arr) => arr.sort((a, b) => a.sort_order - b.sort_order));
    return map;
  }, [days, stops]);

  const visitedCount = useMemo(() => stops.filter((s) => s.visited).length, [stops]);

  const filteredDays = useMemo(
    () => (selectedDayId === 'all' ? days : days.filter((d) => d.id === selectedDayId)),
    [days, selectedDayId]
  );

  const filteredPlaces = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    return stops.filter((s) => {
      if (placeCat !== 'all' && s.cat !== placeCat) return false;
      if (!q) return true;
      return [s.name, s.cat_label, s.note, s.partner_note, s.hours]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [stops, placeQuery, placeCat]);

  const checklistProgress = useMemo(() => {
    if (checklist.length === 0) return 0;
    return Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);
  }, [checklist]);

  const handleFocusLocation = (lat: number, lng: number, label: string) => {
    setFocusTarget({ lat, lng, label, ts: Date.now() });
    if (window.innerWidth < 1024) {
      setMobileMapOpen(true);
    }
  };

  // ==================== STOP CRUD ====================
  const openAddStop = (dayId: string) => {
    setEditingStop(null);
    setStopModalDefaultDayId(dayId);
    setStopModalOpen(true);
  };

  const openEditStop = (stop: HubTripStop) => {
    setEditingStop(stop);
    setStopModalDefaultDayId(stop.day_id);
    setStopModalOpen(true);
  };

  const currentEditingOrderIndex = useMemo(() => {
    if (!editingStop) return 0;
    const list = stopsByDay.get(editingStop.day_id) || [];
    const idx = list.findIndex((s) => s.id === editingStop.id);
    return idx >= 0 ? idx : 0;
  }, [editingStop, stopsByDay]);

  const handleSaveStop = async (values: StopFormValues) => {
    setSavingStop(true);
    try {
      const targetDayList = [...(stopsByDay.get(values.day_id) || [])].filter(
        (s) => !editingStop || s.id !== editingStop.id
      );

      const newId = editingStop ? editingStop.id : uid('stop');
      const record: HubTripStop = {
        id: newId,
        trip_id: trip.id,
        day_id: values.day_id,
        sort_order: values.orderIndex,
        time: values.time,
        name: values.name,
        cat: values.cat,
        cat_label: values.cat_label,
        is_backup: values.is_backup,
        hours: values.hours,
        note: values.note,
        partner_note: editingStop ? editingStop.partner_note : '',
        visited: editingStop ? editingStop.visited : false,
        lat: values.lat,
        lng: values.lng,
        updated_at: new Date().toISOString(),
      };

      const insertAt = Math.min(Math.max(0, values.orderIndex), targetDayList.length);
      targetDayList.splice(insertAt, 0, record);

      const reindexed = targetDayList.map((s, idx) => ({
        ...s,
        sort_order: idx,
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase.from('hub_trip_stops').upsert(reindexed);
      if (error) throw error;

      // Also reindex old day if moved across days
      if (editingStop && editingStop.day_id !== values.day_id) {
        const oldList = (stopsByDay.get(editingStop.day_id) || [])
          .filter((s) => s.id !== editingStop.id)
          .map((s, idx) => ({ ...s, sort_order: idx }));
        if (oldList.length > 0) {
          await supabase.from('hub_trip_stops').upsert(oldList);
        }
      }

      setStopModalOpen(false);
      await fetchAllTripData();
      onToast(editingStop ? '已更新景點與排序' : '已新增景點並同步雲端');
    } catch {
      onToast('儲存景點失敗，請重試');
    } finally {
      setSavingStop(false);
    }
  };

  const handleToggleVisited = async (stop: HubTripStop) => {
    const next = !stop.visited;
    setStops((prev) => prev.map((s) => (s.id === stop.id ? { ...s, visited: next } : s)));
    await supabase
      .from('hub_trip_stops')
      .update({ visited: next, updated_at: new Date().toISOString() })
      .eq('id', stop.id);
  };

  const handleSaveStopPartnerNote = async (stop: HubTripStop) => {
    const text = noteDrafts[stop.id] !== undefined ? noteDrafts[stop.id] : stop.partner_note;
    setStops((prev) => prev.map((s) => (s.id === stop.id ? { ...s, partner_note: text } : s)));
    const { error } = await supabase
      .from('hub_trip_stops')
      .update({ partner_note: text, updated_at: new Date().toISOString() })
      .eq('id', stop.id);
    if (!error) onToast('旅伴註記已同步');
  };

  // ==================== DAY CRUD ====================
  const suggestedNextDate = useMemo(() => {
    if (days.length === 0) return trip.start_date;
    const last = new Date(days[days.length - 1].day_date + 'T00:00:00');
    last.setDate(last.getDate() + 1);
    return last.toISOString().slice(0, 10);
  }, [days, trip.start_date]);

  const handleSaveDay = async (values: DayFormValues) => {
    setSavingDay(true);
    try {
      if (editingDay) {
        const { error } = await supabase
          .from('hub_trip_days')
          .update(values)
          .eq('id', editingDay.id);
        if (error) throw error;
        onToast('已更新當日設定');
      } else {
        const nextIndex = days.length > 0 ? Math.max(...days.map((d) => d.day_index)) + 1 : 1;
        const { error } = await supabase.from('hub_trip_days').insert({
          id: uid('day'),
          trip_id: trip.id,
          day_index: nextIndex,
          ...values,
        });
        if (error) throw error;
        onToast('已新增一天行程');
      }
      setDayModalOpen(false);
      await fetchAllTripData();
    } catch {
      onToast('儲存日期失敗');
    } finally {
      setSavingDay(false);
    }
  };

  // ==================== BOOKINGS CRUD ====================
  const handleSaveBooking = async (
    editing: HubTripBooking | null,
    values: BookingFormValues
  ) => {
    if (editing) {
      await supabase.from('hub_trip_bookings').update(values).eq('id', editing.id);
      onToast('已更新預訂資訊');
    } else {
      await supabase.from('hub_trip_bookings').insert({
        id: uid('bk'),
        trip_id: trip.id,
        sort_order: bookings.length,
        ...values,
      });
      onToast('已新增預訂並同步');
    }
    await fetchAllTripData();
  };

  // ==================== SUPERMARKETS CRUD ====================
  const handleSaveSupermarket = async (
    editing: HubTripSupermarket | null,
    values: SupermarketFormValues
  ) => {
    if (editing) {
      await supabase
        .from('hub_trip_supermarkets')
        .update({ ...values, map_query: values.name, updated_at: new Date().toISOString() })
        .eq('id', editing.id);
      onToast('已更新超市資訊');
    } else {
      await supabase.from('hub_trip_supermarkets').insert({
        id: uid('mkt'),
        trip_id: trip.id,
        sort_order: supermarkets.length,
        map_query: values.name,
        ...values,
      });
      onToast('已新增超市並同步');
    }
    await fetchAllTripData();
  };

  const handleSaveSupermarketNote = async (item: HubTripSupermarket, note: string) => {
    setSupermarkets((prev) =>
      prev.map((s) => (s.id === item.id ? { ...s, partner_note: note } : s))
    );
    await supabase
      .from('hub_trip_supermarkets')
      .update({ partner_note: note, updated_at: new Date().toISOString() })
      .eq('id', item.id);
    onToast('超市備註已同步');
  };

  // ==================== CHECKLIST CRUD ====================
  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newCheckText.trim();
    if (!text) return;
    setNewCheckText('');
    await supabase.from('hub_trip_checklist').insert({
      id: uid('chk'),
      trip_id: trip.id,
      text,
      done: false,
    });
    await fetchAllTripData();
  };

  const handleToggleChecklist = async (item: HubTripChecklistItem) => {
    const next = !item.done;
    setChecklist((prev) => prev.map((c) => (c.id === item.id ? { ...c, done: next } : c)));
    await supabase.from('hub_trip_checklist').update({ done: next }).eq('id', item.id);
  };

  const handleDeleteChecklist = async (id: string) => {
    setChecklist((prev) => prev.filter((c) => c.id !== id));
    await supabase.from('hub_trip_checklist').delete().eq('id', id);
  };

  // ==================== SPLIT CRUD ====================
  const handleUpdateTripSplitSettings = async (rate: number, members: string[]) => {
    const { data, error } = await supabase
      .from('hub_trips')
      .update({ exchange_rate: rate, members, updated_at: new Date().toISOString() })
      .eq('id', trip.id)
      .select()
      .single();
    if (!error && data) {
      onTripUpdated(data as HubTrip);
      onToast('分帳設定已同步');
    }
  };

  const handleRenameMember = async (oldName: string, newName: string) => {
    const nextMembers = (trip.members || []).map((m) => (m === oldName ? newName : m));
    await handleUpdateTripSplitSettings(trip.exchange_rate, nextMembers);

    const affected = expenses.filter(
      (ex) => ex.payer === oldName || (ex.shares && oldName in ex.shares)
    );
    for (const ex of affected) {
      const nextShares: Record<string, number> = {};
      Object.entries(ex.shares || {}).forEach(([k, v]) => {
        const key = k === oldName ? newName : k;
        nextShares[key] = (nextShares[key] || 0) + v;
      });
      await supabase
        .from('hub_trip_expenses')
        .update({
          payer: ex.payer === oldName ? newName : ex.payer,
          shares: nextShares,
          updated_at: new Date().toISOString(),
        })
        .eq('id', ex.id);
    }
    await fetchAllTripData();
    onToast(`已將「${oldName}」更名為「${newName}」`);
  };

  const handleSaveExpense = async (
    editing: HubTripExpense | null,
    values: ExpenseFormValues
  ) => {
    if (editing) {
      await supabase
        .from('hub_trip_expenses')
        .update({ ...values, updated_at: new Date().toISOString() })
        .eq('id', editing.id);
      onToast('已更新消費紀錄');
    } else {
      await supabase.from('hub_trip_expenses').insert({
        id: uid('exp'),
        trip_id: trip.id,
        ...values,
      });
      onToast('已新增消費紀錄');
    }
    await fetchAllTripData();
  };

  // ==================== SHARED 2-STEP DELETE ====================
  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === 'stop') {
        await supabase.from('hub_trip_stops').delete().eq('id', pendingDelete.item.id);
        onToast('已刪除景點');
      } else if (pendingDelete.kind === 'day') {
        await supabase.from('hub_trip_days').delete().eq('id', pendingDelete.item.id);
        if (selectedDayId === pendingDelete.item.id) setSelectedDayId('all');
        onToast('已刪除此日行程');
      } else if (pendingDelete.kind === 'booking') {
        await supabase.from('hub_trip_bookings').delete().eq('id', pendingDelete.item.id);
        onToast('已刪除預訂項目');
      } else if (pendingDelete.kind === 'supermarket') {
        await supabase.from('hub_trip_supermarkets').delete().eq('id', pendingDelete.item.id);
        onToast('已刪除超市');
      } else if (pendingDelete.kind === 'expense') {
        await supabase.from('hub_trip_expenses').delete().eq('id', pendingDelete.item.id);
        onToast('已刪除消費紀錄');
      }
      setPendingDelete(null);
      await fetchAllTripData();
    } finally {
      setDeleting(false);
    }
  };

  // ==================== CSV EXPORT ====================
  const handleExportItineraryCsv = () => {
    const dayMap = new Map(days.map((d) => [d.id, d]));
    const header = ['日期', '時間', '分類', '景點名稱', '營業時間', '說明', '旅伴註記', '已打卡'];
    const rows = stops.map((s) => {
      const d = dayMap.get(s.day_id);
      return [
        d ? `${d.day_date} ${d.date_label}` : '',
        s.time,
        s.cat_label,
        s.name,
        s.hours,
        s.note,
        s.partner_note,
        s.visited ? '是' : '否',
      ];
    });
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trip.title}-行程表.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navTabs: { id: TripDetailTab; label: string }[] = [
    { id: 'itinerary', label: '行程規劃' },
    { id: 'bookings', label: '機票住宿' },
    { id: 'places', label: '店家總覽' },
    { id: 'supermarkets', label: '超市' },
    { id: 'checklist', label: '行前清單' },
    { id: 'split', label: '💰 分帳' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Sticky Header — Clicking left W returns to My Trips Hub */}
      <header className="sticky top-0 z-30 app-header border-b">
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBackToHub}
                className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-rose-600 text-white font-black text-lg flex items-center justify-center shadow-sm hover:scale-105 active:scale-95 transition shrink-0"
                title="返回我的旅程"
              >
                W
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {trip.title}
                  </h1>
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                      syncOk
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        syncOk ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {syncOk ? '雲端即時同步中' : '重新連線中'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {formatDateRange(trip.start_date, trip.end_date)}
                  {trip.location ? ` · ${trip.location}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <ThemeSwitcher theme={theme} onChange={onChangeTheme} />
              <button
                type="button"
                onClick={() => setMobileMapOpen(true)}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold whitespace-nowrap"
              >
                <MapIcon className="w-3.5 h-3.5" />
                地圖
              </button>
            </div>
          </div>

          {/* 6 Tabs (3x2 mobile grid, horizontal desktop) */}
          <nav className="grid grid-cols-3 sm:flex sm:items-center gap-1.5">
            {navTabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap text-center ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100/80'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content + Desktop Sticky Map */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12">
        <section className="lg:col-span-7 p-4 sm:p-6 pb-16 space-y-6">
          {/* Hero Banner — Same cover image as "我的旅程" card */}
          <div className="relative rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-slate-900">
            <img
              src={trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
              alt={trip.title}
              className="w-full h-44 sm:h-52 object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/35 to-transparent" />
            <button
              type="button"
              onClick={() => onEditTrip(trip)}
              className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-black/45 hover:bg-white text-white hover:text-slate-900 backdrop-blur-md text-[11px] font-bold transition"
              title="編輯旅程封面與設定"
            >
              <Pencil className="w-3 h-3" />
              編輯封面
            </button>
            <div className="absolute bottom-4 left-4 right-4 text-white space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500">雲端共編版</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur">
                  {trip.travelers}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/85">
                  已打卡 {visitedCount} / {stops.length} 站
                </span>
              </div>
              <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight leading-snug">
                {trip.subtitle || trip.title}
              </h2>
              <p className="text-[11px] sm:text-xs text-white/85">
                支援多人即時同步註記、打卡、新增／修改景點與分帳，點擊左上角 W 可隨時返回我的旅程。
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-40 rounded-2xl bg-white/80 border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : activeTab === 'itinerary' ? (
            /* ================= TAB 1: ITINERARY ================= */
            <div className="space-y-5">
              {/* Day Quick Pills + Add Day */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedDayId('all')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    selectedDayId === 'all'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  全部天數 ({days.length})
                </button>
                {days.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDayId(d.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                      selectedDayId === d.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    {d.date_label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEditingDay(null);
                    setDayModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold hover:bg-rose-100 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新增一天
                </button>
              </div>

              {/* Day Sections */}
              {filteredDays.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-700">這趟旅程還沒有日期行程</p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDay(null);
                      setDayModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-full bg-rose-500 text-white text-xs font-bold"
                  >
                    ＋ 新增第一天
                  </button>
                </div>
              ) : (
                filteredDays.map((day) => {
                  const dayStops = stopsByDay.get(day.id) || [];
                  return (
                    <div
                      key={day.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                    >
                      {/* Optional Day Banner */}
                      {day.cover_url && (
                        <div className="relative h-32 sm:h-40 bg-slate-900 overflow-hidden">
                          <img
                            src={day.cover_url}
                            alt={day.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                          <span
                            className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-white text-[11px] font-extrabold shadow"
                            style={{ backgroundColor: day.color }}
                          >
                            Day {day.day_index} · {day.date_label}
                          </span>
                        </div>
                      )}

                      {/* Day Header */}
                      <div className="p-4 sm:p-5 border-b border-slate-100 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {!day.cover_url && (
                              <span
                                className="inline-block px-2.5 py-0.5 rounded-full text-white text-[11px] font-extrabold mb-1.5"
                                style={{ backgroundColor: day.color }}
                              >
                                Day {day.day_index} · {day.date_label}
                              </span>
                            )}
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                              {day.title}
                            </h3>
                            {day.subtitle && (
                              <p className="text-xs text-slate-600 mt-0.5">{day.subtitle}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openAddStop(day.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              景點
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDay(day);
                                setDayModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="編輯當日資訊"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {day.transit_summary && (
                          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                            <Train className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>{day.transit_summary}</span>
                          </div>
                        )}
                      </div>

                      {/* Day Stops */}
                      <div className="p-3.5 sm:p-4 space-y-3">
                        {dayStops.length === 0 ? (
                          <div className="text-center py-6 text-xs text-slate-400">
                            這一天還沒有安排景點，點右上角「＋ 景點」開始新增！
                          </div>
                        ) : (
                          dayStops.map((stop, idx) => {
                            const catInfo =
                              STOP_CATEGORIES.find((c) => c.id === stop.cat) || STOP_CATEGORIES[0];
                            const noteVal =
                              noteDrafts[stop.id] !== undefined
                                ? noteDrafts[stop.id]
                                : stop.partner_note || '';
                            return (
                              <div
                                key={stop.id}
                                className={`rounded-2xl p-3.5 sm:p-4 transition ${
                                  stop.is_backup
                                    ? 'border-2 border-dashed border-slate-300 bg-slate-50/70'
                                    : 'border border-slate-200 bg-white shadow-sm'
                                } ${stop.visited ? 'opacity-75' : ''}`}
                              >
                                <div className="flex items-start gap-3">
                                  <div
                                    className="w-7 h-7 rounded-full text-white font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-sm"
                                    style={{ backgroundColor: day.color }}
                                  >
                                    {idx + 1}
                                  </div>

                                  <div className="min-w-0 flex-1 space-y-2">
                                    {/* Time + Category + Hours */}
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                      {stop.time && (
                                        <span className="font-extrabold text-slate-700">
                                          {stop.time}
                                        </span>
                                      )}
                                      <span
                                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${catInfo.badgeClass}`}
                                      >
                                        {stop.is_backup ? '備案 · ' : ''}
                                        {stop.cat_label || catInfo.label}
                                      </span>
                                      {stop.hours && (
                                        <span className="text-[11px] text-slate-500">
                                          {stop.hours}
                                        </span>
                                      )}
                                    </div>

                                    {/* Title & Note */}
                                    <div>
                                      <h4
                                        className={`text-sm sm:text-base font-extrabold text-slate-900 leading-snug ${
                                          stop.visited ? 'line-through text-slate-500' : ''
                                        }`}
                                      >
                                        {stop.name}
                                      </h4>
                                      {stop.note && (
                                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                          {stop.note}
                                        </p>
                                      )}
                                    </div>

                                    {/* Partner Shared Note */}
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={noteVal}
                                        onChange={(e) =>
                                          setNoteDrafts((prev) => ({
                                            ...prev,
                                            [stop.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="寫下旅伴共用註記（例如：這家我想去！）"
                                        className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveStopPartnerNote(stop)}
                                        className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-700 shrink-0 transition"
                                      >
                                        儲存註記
                                      </button>
                                    </div>

                                    {/* Bottom Action Row — single row on mobile + pencil at bottom-right */}
                                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100 flex-nowrap">
                                      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar">
                                        <a
                                          href={googleMapsUrl(stop.name, stop.lat, stop.lng)}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/60 text-xs font-bold hover:bg-blue-100 whitespace-nowrap shrink-0 transition"
                                        >
                                          <Navigation className="w-3.5 h-3.5" />
                                          Google 導航
                                        </a>
                                        {stop.lat != null && stop.lng != null && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleFocusLocation(stop.lat!, stop.lng!, stop.name)
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 whitespace-nowrap shrink-0 transition"
                                          >
                                            <MapPin className="w-3.5 h-3.5" />
                                            <span className="sm:hidden">看地圖</span>
                                            <span className="hidden sm:inline">在地圖查看</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleToggleVisited(stop)}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 transition ${
                                            stop.visited
                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                          }`}
                                        >
                                          {stop.visited ? (
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                          ) : (
                                            <Circle className="w-3.5 h-3.5" />
                                          )}
                                          {stop.visited ? '已逛完' : '標記已逛'}
                                        </button>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => openEditStop(stop)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0 transition"
                                        title="編輯景點、排序或刪除"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === 'bookings' ? (
            <BookingsTab
              bookings={bookings}
              onFocusLocation={handleFocusLocation}
              onSaveBooking={handleSaveBooking}
              onRequestDeleteBooking={(item) => setPendingDelete({ kind: 'booking', item })}
            />
          ) : activeTab === 'places' ? (
            /* ================= TAB 3: PLACES DIRECTORY ================= */
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                    placeholder="搜尋店名或關鍵字（如：壽司、燒肉、景點）"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setPlaceCat('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                      placeCat === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    全部 ({stops.length})
                  </button>
                  {STOP_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPlaceCat(c.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                        placeCat === c.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {c.emoji} {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredPlaces.map((stop) => {
                  const day = days.find((d) => d.id === stop.day_id);
                  return (
                    <div
                      key={stop.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-rose-600">
                            {day ? day.date_label : ''} {stop.time}
                          </span>
                          <span className="text-slate-400">{stop.cat_label}</span>
                        </div>
                        <h4 className="text-sm font-extrabold text-slate-900 mt-1">{stop.name}</h4>
                        {stop.hours && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{stop.hours}</p>
                        )}
                        {stop.note && (
                          <p className="text-xs text-slate-600 mt-1 line-clamp-2">{stop.note}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={googleMapsUrl(stop.name, stop.lat, stop.lng)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold"
                          >
                            導航
                          </a>
                          {stop.lat != null && stop.lng != null && (
                            <button
                              type="button"
                              onClick={() => handleFocusLocation(stop.lat!, stop.lng!, stop.name)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold"
                            >
                              看地圖
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditStop(stop)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {filteredPlaces.length === 0 && (
                  <div className="sm:col-span-2 text-center py-8 text-xs text-slate-500">
                    沒有符合條件的店家或景點
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'supermarkets' ? (
            <SupermarketsTab
              tip={trip.supermarket_tip}
              supermarkets={supermarkets}
              onFocusLocation={handleFocusLocation}
              onSaveSupermarket={handleSaveSupermarket}
              onSavePartnerNote={handleSaveSupermarketNote}
              onRequestDeleteSupermarket={(item) =>
                setPendingDelete({ kind: 'supermarket', item })
              }
            />
          ) : activeTab === 'checklist' ? (
            /* ================= TAB 5: CHECKLIST ================= */
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                    行前與現場必備清單
                  </h3>
                  <p className="text-xs text-slate-500">與旅伴即時同步勾選進度</p>
                </div>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {checklistProgress}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${checklistProgress}%` }}
                />
              </div>

              <form onSubmit={handleAddChecklist} className="flex gap-2">
                <input
                  type="text"
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  placeholder="新增待辦項目（例如：護照、Visit Japan Web、網卡）"
                  className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-500 text-white text-sm font-bold hover:bg-rose-600 transition shrink-0"
                >
                  新增
                </button>
              </form>

              <div className="space-y-2">
                {checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleChecklist(item)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition ${
                          item.done
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {item.done && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className={`text-sm font-medium ${
                          item.done ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteChecklist(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                      title="刪除項目"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {checklist.length === 0 && (
                  <p className="text-center py-6 text-xs text-slate-400">
                    清單目前為空，上方輸入即可新增行前待辦！
                  </p>
                )}
              </div>
            </div>
          ) : (
            <SplitTab
              trip={trip}
              expenses={expenses}
              onUpdateTripSplitSettings={handleUpdateTripSplitSettings}
              onRenameMember={handleRenameMember}
              onSaveExpense={handleSaveExpense}
              onRequestDeleteExpense={(item) => setPendingDelete({ kind: 'expense', item })}
            />
          )}
        </section>

        {/* Right Sticky Map Pane (Desktop) */}
        <aside className="hidden lg:block lg:col-span-5 p-4 pl-0">
          <div className="sticky top-[76px] h-[calc(100vh-92px)]">
            <TripMap
              days={days}
              stops={stops}
              selectedDayId={selectedDayId}
              focusTarget={focusTarget}
              onSelectDay={setSelectedDayId}
              onExportCsv={handleExportItineraryCsv}
              className="h-full"
            />
          </div>
        </aside>
      </main>

      {/* Mobile Fullscreen Map Drawer */}
      {mobileMapOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-900/60 backdrop-blur-sm flex flex-col p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-white text-sm font-extrabold">互動路線地圖</span>
            <button
              type="button"
              onClick={() => setMobileMapOpen(false)}
              className="px-3 py-1.5 rounded-full bg-white text-slate-900 text-xs font-bold inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              關閉地圖
            </button>
          </div>
          <TripMap
            days={days}
            stops={stops}
            selectedDayId={selectedDayId}
            focusTarget={focusTarget}
            onSelectDay={setSelectedDayId}
            onExportCsv={handleExportItineraryCsv}
            className="flex-1"
          />
        </div>
      )}

      {/* Modals */}
      <StopModal
        open={stopModalOpen}
        days={days}
        defaultDayId={stopModalDefaultDayId}
        editingStop={editingStop}
        stopsInDayCount={(dayId) => (stopsByDay.get(dayId) || []).length}
        currentOrderIndex={currentEditingOrderIndex}
        saving={savingStop}
        onClose={() => setStopModalOpen(false)}
        onSave={handleSaveStop}
        onRequestDelete={(stop) => {
          setStopModalOpen(false);
          setPendingDelete({ kind: 'stop', item: stop });
        }}
      />

      <DayModal
        open={dayModalOpen}
        editingDay={editingDay}
        suggestedDate={suggestedNextDate}
        saving={savingDay}
        onClose={() => setDayModalOpen(false)}
        onSave={handleSaveDay}
        onRequestDelete={(day) => {
          setDayModalOpen(false);
          setPendingDelete({ kind: 'day', item: day });
        }}
      />

      <ConfirmDeleteModal
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === 'stop'
            ? '確認刪除此行程景點？'
            : pendingDelete?.kind === 'day'
            ? '確認刪除此日行程？'
            : pendingDelete?.kind === 'booking'
            ? '確認刪除此筆預訂？'
            : pendingDelete?.kind === 'supermarket'
            ? '確認刪除此超市？'
            : '確認刪除此筆分帳紀錄？'
        }
        description={
          pendingDelete?.kind === 'stop'
            ? `確定要刪除「${pendingDelete.item.name}」嗎？刪除後將同步從旅伴畫面移除。`
            : pendingDelete?.kind === 'day'
            ? `確定要刪除「${pendingDelete.item.date_label} ${pendingDelete.item.title}」以及該日底下所有景點嗎？`
            : pendingDelete?.kind === 'booking'
            ? `確定要刪除「${pendingDelete.item.title}」嗎？`
            : pendingDelete?.kind === 'supermarket'
            ? `確定要刪除「${pendingDelete.item.name}」嗎？`
            : pendingDelete?.kind === 'expense'
            ? `確定要刪除「${pendingDelete.item.title}」這筆分帳嗎？`
            : ''
        }
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
