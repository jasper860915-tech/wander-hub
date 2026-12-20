import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Search,
  TrainFront,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_COVER_PRESETS,
  STOP_CATEGORIES,
  formatDateRange,
  getCatBadgeClass,
  getDayPillLabel,
  googleMapsStopUrl,
  setCustomIconForStop,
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

  // Itinerary & map UI state (matching original state object)
  const [selectedDayId, setSelectedDayId] = useState<string>('all');
  const [mapVisibleDays, setMapVisibleDays] = useState<string[]>([]);
  const [iconVersion, setIconVersion] = useState(0);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const [mobileShowMap, setMobileShowMap] = useState(false);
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

      if (dRes.data) {
        const loadedDays = dRes.data as HubTripDay[];
        setDays(loadedDays);
        setMapVisibleDays((prev) =>
          prev.length === 0 ? loadedDays.map((d) => d.id) : prev
        );
      }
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
    setMapVisibleDays([]);
    setMobileShowMap(false);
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
    map.forEach((arr) =>
      arr.sort((a, b) => {
        const oa = a.sort_order ?? 999;
        const ob = b.sort_order ?? 999;
        if (oa !== ob) return oa - ob;
        return (a.time || '').localeCompare(b.time || '');
      })
    );
    return map;
  }, [days, stops]);

  const visitedCount = useMemo(() => stops.filter((s) => s.visited).length, [stops]);

  const filteredDays = useMemo(
    () => (selectedDayId === 'all' ? days : days.filter((d) => d.id === selectedDayId)),
    [days, selectedDayId]
  );

  const dayMetaMap = useMemo(() => {
    const map = new Map<string, HubTripDay>();
    days.forEach((d) => map.set(d.id, d));
    return map;
  }, [days]);

  const filteredPlaces = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    const sortedAll: HubTripStop[] = [];
    days.forEach((d) => {
      sortedAll.push(...(stopsByDay.get(d.id) || []));
    });
    return sortedAll.filter((s) => {
      const catOk = placeCat === 'all' || s.cat === placeCat;
      const d = dayMetaMap.get(s.day_id);
      const dayLabel = d ? d.date_label : '';
      const textOk =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.note || '').toLowerCase().includes(q) ||
        dayLabel.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [days, stopsByDay, dayMetaMap, placeQuery, placeCat]);

  const checklistDoneCount = useMemo(
    () => checklist.filter((c) => c.done).length,
    [checklist]
  );
  const checklistPct = useMemo(
    () => (checklist.length ? Math.round((checklistDoneCount / checklist.length) * 100) : 0),
    [checklist.length, checklistDoneCount]
  );

  const handleSelectDayPill = (dayId: string) => {
    setSelectedDayId(dayId);
    if (dayId === 'all') {
      setMapVisibleDays(days.map((d) => d.id));
    } else {
      setMapVisibleDays([dayId]);
    }
  };

  const handleToggleAllMapDays = () => {
    if (mapVisibleDays.length === days.length) {
      setMapVisibleDays(selectedDayId !== 'all' ? [selectedDayId] : []);
    } else {
      setMapVisibleDays(days.map((d) => d.id));
    }
  };

  const handleToggleMapDay = (dayId: string) => {
    setMapVisibleDays((prev) =>
      prev.includes(dayId) ? prev.filter((id) => id !== dayId) : [...prev, dayId]
    );
  };

  const handleFocusStop = (stop: HubTripStop) => {
    if (stop.lat == null || stop.lng == null) return;
    if (window.innerWidth < 1024 && !mobileShowMap) setMobileShowMap(true);
    setFocusTarget({
      stopId: stop.id,
      lat: stop.lat,
      lng: stop.lng,
      label: stop.name,
      ts: Date.now(),
    });
  };

  const handleFocusLocation = (lat: number, lng: number, label: string) => {
    if (window.innerWidth < 1024 && !mobileShowMap) setMobileShowMap(true);
    setFocusTarget({ lat, lng, label, ts: Date.now() });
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

      setCustomIconForStop(newId, values.pin_icon);
      setIconVersion((v) => v + 1);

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
      onToast(editingStop ? '已更新景點與排序並同步' : '已新增景點並同步雲端');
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
    if (!error) onToast('已儲存旅伴註記並同步');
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
        await supabase.from('hub_trip_days').update(values).eq('id', editingDay.id);
        onToast('已更新當日設定');
      } else {
        const nextIndex = days.length > 0 ? Math.max(...days.map((d) => d.day_index)) + 1 : 1;
        const newId = uid('day');
        await supabase.from('hub_trip_days').insert({
          id: newId,
          trip_id: trip.id,
          day_index: nextIndex,
          ...values,
        });
        setMapVisibleDays((prev) => [...prev, newId]);
        onToast('已新增一天行程');
      }
      setDayModalOpen(false);
      await fetchAllTripData();
    } finally {
      setSavingDay(false);
    }
  };

  // ==================== BOOKINGS / SUPERMARKETS / CHECKLIST / SPLIT ====================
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

  const handleUpdateTripSplitSettings = async (rate: number, members: string[]) => {
    const { data, error } = await supabase
      .from('hub_trips')
      .update({ exchange_rate: rate, members, updated_at: new Date().toISOString() })
      .eq('id', trip.id)
      .select()
      .single();
    if (!error && data) {
      onTripUpdated(data as HubTrip);
      onToast('已儲存成員與匯率並同步');
    }
  };

  const handleRenameMember = async (oldName: string, newName: string) => {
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
      onToast('已更新消費紀錄並同步');
    } else {
      await supabase.from('hub_trip_expenses').insert({
        id: uid('exp'),
        trip_id: trip.id,
        ...values,
      });
      onToast('已新增消費紀錄並同步');
    }
    await fetchAllTripData();
  };

  const handleToggleExpenseRepaid = async (ex: HubTripExpense) => {
    const next = !ex.repaid;
    setExpenses((prev) => prev.map((e) => (e.id === ex.id ? { ...e, repaid: next } : e)));
    await supabase
      .from('hub_trip_expenses')
      .update({ repaid: next, updated_at: new Date().toISOString() })
      .eq('id', ex.id);
    onToast(next ? `已標記「${ex.title}」為已還款` : `已取消「${ex.title}」的已還款標記`);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === 'stop') {
        await supabase.from('hub_trip_stops').delete().eq('id', pendingDelete.item.id);
        onToast('已刪除行程景點');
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

  const handleExportMyMapsCsv = () => {
    const rows = [['日期', '順序', '時間', '分類', '店名', '營業時間', '備註', '緯度', '經度']];
    days.forEach((d) => {
      const dayStops = stopsByDay.get(d.id) || [];
      dayStops.forEach((s, idx) => {
        rows.push([
          d.date_label,
          String(idx + 1),
          s.time || '',
          s.cat_label || '',
          s.name || '',
          s.hours || '',
          (s.note || '') + (s.partner_note ? ' ｜註記：' + s.partner_note : ''),
          s.lat != null ? String(s.lat) : '',
          s.lng != null ? String(s.lng) : '',
        ]);
      });
    });
    const csv =
      '\uFEFF' +
      rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${trip.id}_mymaps.csv`;
    a.click();
    onToast('已匯出 CSV（可直接匯入 Google My Maps）');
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
      {/* Top Navigation Bar (100% Original Layout — Clicking W returns to Home) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 lg:py-0 lg:h-14 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBackToHub}
                title="回到首頁"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg overflow-hidden shadow-sm ring-1 ring-black/10 shrink-0 hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <img
                  src="/apple-touch-icon.png?v=2"
                  alt="回到首頁"
                  className="w-full h-full object-cover"
                />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {trip.title}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                      syncOk
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        syncOk ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {syncOk ? '雲端即時同步中' : '離線快取'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  {formatDateRange(trip.start_date, trip.end_date)}
                  {trip.location ? ` · ${trip.location}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <ThemeSwitcher theme={theme} onChange={onChangeTheme} />
              <button
                type="button"
                onClick={() => setMobileShowMap((v) => !v)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 text-rose-600 text-xs font-semibold border border-rose-200 shrink-0"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{mobileShowMap ? '返回行程' : '地圖'}</span>
              </button>
            </div>
          </div>

          <nav className="grid grid-cols-3 lg:flex items-center gap-1" aria-label="主導覽">
            {navTabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setMobileShowMap(false);
                  }}
                  className={`tab-btn px-1.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-sm font-semibold whitespace-nowrap text-center transition ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12">
        {/* Left Content Pane (exact id="leftPane" for theme CSS!) */}
        <section
          id="leftPane"
          className={`${
            mobileShowMap ? 'hidden lg:block' : 'block'
          } lg:col-span-7 xl:col-span-7 p-4 sm:p-6 pb-24 lg:pb-6 space-y-6`}
        >
          {/* Hero Banner (Exact Original — clean photo, no floating overlay button) */}
          <div className="relative rounded-2xl overflow-hidden shadow-md border border-slate-200 bg-slate-900">
            <img
              src={trip.cover_url || DEFAULT_COVER_PRESETS[0].url}
              alt={trip.title}
              className="w-full h-44 sm:h-52 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/35 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 text-white">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500 text-white">
                  雲端共編版
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/20 backdrop-blur">
                  {trip.travelers}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/90 text-white">
                  已打卡 {visitedCount} / {stops.length} 站
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {trip.subtitle || trip.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                支援多人即時同步註記、打卡與網頁內直接新增／修改景點，部署後無需重複上傳程式碼。
              </p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-2xl bg-white/80 border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : activeTab === 'itinerary' ? (
            /* ================= TAB 1: ITINERARY (100% Original) ================= */
            <div className="space-y-5">
              {/* Day Selector Pills (Exact Rose Active Style + Short Titles) */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => handleSelectDayPill('all')}
                  className={`day-pill px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    selectedDayId === 'all'
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  全部 {days.length} 天
                </button>
                {days.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSelectDayPill(d.id)}
                    className={`day-pill px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                      selectedDayId === d.id
                        ? 'bg-rose-500 text-white shadow-sm'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {getDayPillLabel(d)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEditingDay(null);
                    setDayModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-rose-600 border border-dashed border-rose-300 hover:bg-rose-50 whitespace-nowrap transition"
                >
                  ＋ 新增一天
                </button>
              </div>

              {/* Day Cards Container (Exact 5:7 Horizontal Split!) */}
              <div className="space-y-6">
                {filteredDays.map((day) => {
                  const dayStops = stopsByDay.get(day.id) || [];
                  const dayImage = day.cover_url || trip.cover_url || DEFAULT_COVER_PRESETS[0].url;
                  return (
                    <article
                      key={day.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-100">
                        <div className="sm:col-span-5 h-44 sm:h-auto">
                          <img
                            src={dayImage}
                            alt={day.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="sm:col-span-7 p-4 sm:p-5 flex flex-col justify-between space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span
                                className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white"
                                style={{ backgroundColor: day.color }}
                              >
                                {day.date_label}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openAddStop(day.id)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition"
                                >
                                  ＋ 新增景點
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDay(day);
                                    setDayModalOpen(true);
                                  }}
                                  title="編輯當日標題或圖片"
                                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                              {day.title}
                            </h3>
                            {day.subtitle && (
                              <p className="text-xs text-slate-600 mt-1">{day.subtitle}</p>
                            )}
                          </div>
                          {day.transit_summary && (
                            <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 flex items-start gap-2">
                              <TrainFront className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                              <span>{day.transit_summary}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="p-4 sm:p-5 space-y-3">
                        {dayStops.length === 0 ? (
                          <div className="text-center py-6 text-xs text-slate-400">
                            尚無景點，點右上角「＋ 新增景點」開始規劃這一天。
                          </div>
                        ) : (
                          dayStops.map((stop, idx) => {
                            const isDone = Boolean(stop.visited);
                            const noteVal =
                              noteDrafts[stop.id] !== undefined
                                ? noteDrafts[stop.id]
                                : stop.partner_note || '';

                            return (
                              <div
                                key={stop.id}
                                className={`rounded-xl border ${
                                  isDone
                                    ? 'border-emerald-200 bg-emerald-50/40'
                                    : 'border-slate-200 bg-white'
                                } p-3.5 transition hover:shadow-sm`}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-3 min-w-0 flex-1">
                                    <span
                                      className="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
                                      style={{ backgroundColor: day.color }}
                                    >
                                      {idx + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold text-slate-500">
                                          {stop.time}
                                        </span>
                                        <span
                                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getCatBadgeClass(
                                            stop.cat,
                                            stop.cat_label
                                          )}`}
                                        >
                                          {stop.cat_label}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                          {stop.hours || ''}
                                        </span>
                                      </div>
                                      <h4
                                        className={`text-sm font-bold mt-1 ${
                                          isDone
                                            ? 'line-through text-slate-500'
                                            : 'text-slate-900'
                                        }`}
                                      >
                                        {stop.name}
                                      </h4>
                                      {stop.note && (
                                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                          {stop.note}
                                        </p>
                                      )}
                                      <div className="mt-2.5 flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          value={noteVal}
                                          onChange={(e) =>
                                            setNoteDrafts((prev) => ({
                                              ...prev,
                                              [stop.id]: e.target.value,
                                            }))
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleSaveStopPartnerNote(stop);
                                            }
                                          }}
                                          placeholder="寫下旅伴共用註記（例如：這家我想去！）"
                                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleSaveStopPartnerNote(stop)}
                                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-[11px] font-semibold hover:bg-slate-700 shrink-0"
                                        >
                                          儲存註記
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Exact Original Right-Aligned Action Row */}
                                <div className="flex items-center justify-end gap-1 sm:gap-1.5 flex-nowrap mt-2.5 pt-2 border-t border-slate-100">
                                  <a
                                    href={googleMapsStopUrl(stop)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition whitespace-nowrap"
                                  >
                                    <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                    Google 導航
                                  </a>
                                  {stop.lat != null && stop.lng != null && (
                                    <button
                                      type="button"
                                      onClick={() => handleFocusStop(stop)}
                                      className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition whitespace-nowrap"
                                    >
                                      <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                      <span className="sm:hidden">看地圖</span>
                                      <span className="hidden sm:inline">在地圖查看</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleToggleVisited(stop)}
                                    className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition whitespace-nowrap ${
                                      isDone
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                                    }`}
                                  >
                                    {isDone ? (
                                      <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                    ) : (
                                      <Circle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                    )}
                                    {isDone ? '已打卡' : '標記已逛'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditStop(stop)}
                                    title="編輯行程（可調整順位或刪除）"
                                    aria-label="編輯行程"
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
                    </article>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'bookings' ? (
            <BookingsTab
              bookings={bookings}
              onFocusLocation={handleFocusLocation}
              onSaveBooking={handleSaveBooking}
              onRequestDeleteBooking={(item) => setPendingDelete({ kind: 'booking', item })}
            />
          ) : activeTab === 'places' ? (
            /* ================= TAB 3: PLACES DIRECTORY (100% Original) ================= */
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={placeQuery}
                      onChange={(e) => setPlaceQuery(e.target.value)}
                      placeholder="搜尋店名或關鍵字（如：壽司、GiGO、燒肉、札幌）"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setPlaceCat('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                        placeCat === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      全部
                    </button>
                    {STOP_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPlaceCat(c.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredPlaces.length === 0 ? (
                  <div className="col-span-full text-center py-10 text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
                    找不到符合「{placeQuery}」的地點
                  </div>
                ) : (
                  filteredPlaces.map((s) => {
                    const day = dayMetaMap.get(s.day_id);
                    return (
                      <div
                        key={s.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                              style={{ backgroundColor: day?.color || '#2563eb' }}
                            >
                              {day?.date_label || ''}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getCatBadgeClass(
                                s.cat,
                                s.cat_label
                              )}`}
                            >
                              {s.cat_label}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900">{s.name}</h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">{s.hours || ''}</p>
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            {s.note || ''}
                          </p>
                          {s.partner_note && (
                            <p className="text-xs text-rose-700 bg-rose-50 px-2 py-1 rounded-md mt-2">
                              💬 註記：{s.partner_note}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-3">
                            {s.lat != null && s.lng != null && (
                              <button
                                type="button"
                                onClick={() => handleFocusStop(s)}
                                className="text-xs font-semibold text-rose-600 hover:underline"
                              >
                                在地圖定位
                              </button>
                            )}
                            <a
                              href={googleMapsStopUrl(s)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-blue-600 hover:underline"
                            >
                              Google 導航 ↗
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleVisited(s)}
                            className={`text-xs font-semibold ${
                              s.visited ? 'text-emerald-600' : 'text-slate-500'
                            }`}
                          >
                            {s.visited ? '✓ 已打卡' : '標記已逛'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : activeTab === 'supermarkets' ? (
            <SupermarketsTab
              tripId={trip.id}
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
            /* ================= TAB 5: CHECKLIST (100% Original) ================= */
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">行前與現場必備清單</h3>
                  <p className="text-xs text-slate-500">已接上雲端後將自動與旅伴即時同步</p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                  {checklistPct}% ({checklistDoneCount}/{checklist.length})
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${checklistPct}%` }}
                />
              </div>

              <form onSubmit={handleAddChecklist} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  placeholder="新增待辦項目（例如：換日幣零錢夾娃娃）"
                  className="flex-1 min-w-0 w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 transition shrink-0 whitespace-nowrap"
                >
                  新增
                </button>
              </form>

              <ul className="divide-y divide-slate-100">
                {checklist.map((item) => (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => handleToggleChecklist(item)}
                        className="w-4 h-4 rounded border-slate-300 text-rose-500 focus:ring-rose-500 shrink-0"
                      />
                      <span
                        className={`text-sm ${
                          item.done ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {item.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDeleteChecklist(item.id)}
                      title="刪除項目"
                      aria-label="刪除項目"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <SplitTab
              trip={trip}
              days={days}
              expenses={expenses}
              onUpdateTripSplitSettings={handleUpdateTripSplitSettings}
              onRenameMember={handleRenameMember}
              onSaveExpense={handleSaveExpense}
              onToggleExpenseRepaid={handleToggleExpenseRepaid}
              onRequestDeleteExpense={(item) => setPendingDelete({ kind: 'expense', item })}
            />
          )}
        </section>

        {/* Right Sticky Map Pane (exact id="rightPane" & mobile toggle behavior!) */}
        <aside
          id="rightPane"
          className={`${
            mobileShowMap ? 'block h-[calc(100vh-6rem)]' : 'hidden lg:block'
          } lg:col-span-5 xl:col-span-5 lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] border-l border-slate-200 bg-slate-100`}
        >
          <TripMap
            tripId={trip.id}
            days={days}
            stops={stops}
            selectedDayId={selectedDayId}
            mapVisibleDays={mapVisibleDays}
            iconVersion={iconVersion}
            focusTarget={focusTarget}
            onToggleAllDays={handleToggleAllMapDays}
            onToggleDay={handleToggleMapDay}
            onExportCsv={handleExportMyMapsCsv}
          />
        </aside>
      </main>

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
