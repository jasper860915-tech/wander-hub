import React, { useCallback, useEffect, useState } from 'react';
import {
  DAY_COLORS,
  formatDateLabel,
  generateDatesInRange,
  uid,
} from './lib/presets';
import { supabase } from './lib/supabase';
import type { HubTab, HubTrip, ThemeId } from './types';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { HubViews } from './components/HubViews';
import { TripDetailView } from './components/TripDetailView';
import { TripFormModal, type TripFormValues } from './components/TripFormModal';

const THEME_STORAGE_KEY = 'wander_hub_theme_v1';

function readTripIdFromHash(): string | null {
  const hash = window.location.hash || '';
  const match = hash.match(/^#\/trip\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
    return saved && ['snow', 'cream', 'sakura', 'dark', 'light'].includes(saved)
      ? saved
      : 'snow';
  });

  const [trips, setTrips] = useState<HubTrip[]>([]);
  const [stopCounts, setStopCounts] = useState<
    Record<string, { total: number; visited: number }>
  >({});
  const [loading, setLoading] = useState(true);
  const [hubTab, setHubTab] = useState<HubTab>('home');
  const [activeTripId, setActiveTripId] = useState<string | null>(() =>
    readTripIdFromHash()
  );

  // Create/Edit/Delete Trip modal state
  const [tripModalOpen, setTripModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<HubTrip | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [tripToDelete, setTripToDelete] = useState<HubTrip | null>(null);
  const [deletingTrip, setDeletingTrip] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply theme to <html data-theme="...">
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Browser back/forward hash sync
  useEffect(() => {
    const onHashChange = () => {
      setActiveTripId(readTripIdFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const fetchTripsAndStats = useCallback(async () => {
    try {
      const [tripsRes, stopsRes] = await Promise.all([
        supabase.from('hub_trips').select('*').order('start_date', { ascending: true }),
        supabase.from('hub_trip_stops').select('trip_id, visited'),
      ]);

      if (tripsRes.data) {
        setTrips(tripsRes.data as HubTrip[]);
      }

      if (stopsRes.data) {
        const counts: Record<string, { total: number; visited: number }> = {};
        (stopsRes.data as { trip_id: string; visited: boolean }[]).forEach((row) => {
          if (!counts[row.trip_id]) counts[row.trip_id] = { total: 0, visited: 0 };
          counts[row.trip_id].total += 1;
          if (row.visited) counts[row.trip_id].visited += 1;
        });
        setStopCounts(counts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTripsAndStats();

    const channel = supabase
      .channel('hub-trips-root')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hub_trips' }, fetchTripsAndStats)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchTripsAndStats]);

  const openTrip = (tripId: string) => {
    setActiveTripId(tripId);
    window.location.hash = `#/trip/${encodeURIComponent(tripId)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToHub = () => {
    setActiveTripId(null);
    setHubTab('home');
    window.location.hash = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    fetchTripsAndStats();
  };

  const handleSaveTrip = async (values: TripFormValues) => {
    setSavingTrip(true);
    try {
      if (editingTrip) {
        const { data, error } = await supabase
          .from('hub_trips')
          .update({ ...values, updated_at: new Date().toISOString() })
          .eq('id', editingTrip.id)
          .select()
          .single();
        if (error) throw error;
        if (data) {
          setTrips((prev) =>
            prev.map((t) => (t.id === editingTrip.id ? (data as HubTrip) : t))
          );
        }
        setTripModalOpen(false);
        showToast('已更新旅程設定');
      } else {
        const newTripId = uid('trip');
        const { data, error } = await supabase
          .from('hub_trips')
          .insert({
            id: newTripId,
            ...values,
            members: [],
            supermarket_tip: '',
          })
          .select()
          .single();
        if (error) throw error;

        // Auto-generate days from start_date..end_date
        const dates = generateDatesInRange(values.start_date, values.end_date);
        const dayRows = dates.map((d, idx) => ({
          id: `${newTripId}__day${idx + 1}`,
          trip_id: newTripId,
          day_index: idx + 1,
          day_date: d,
          date_label: formatDateLabel(d),
          title: `Day ${idx + 1} · ${values.location || values.title}`,
          subtitle: '',
          color: DAY_COLORS[idx % DAY_COLORS.length],
          cover_url: '',
          transit_summary: '',
        }));
        if (dayRows.length > 0) {
          await supabase.from('hub_trip_days').insert(dayRows);
        }

        // Seed a couple of helpful starter checklist items
        await supabase.from('hub_trip_checklist').insert([
          { id: uid('chk'), trip_id: newTripId, text: '護照效期確認（6 個月以上）', done: false },
          { id: uid('chk'), trip_id: newTripId, text: '機票、住宿憑證與旅遊險', done: false },
          { id: uid('chk'), trip_id: newTripId, text: '當地網卡／eSIM 與行動電源', done: false },
        ]);

        if (data) {
          setTrips((prev) => [...prev, data as HubTrip]);
        }
        setTripModalOpen(false);
        showToast(`已建立「${values.title}」（自動產生 ${dayRows.length} 天行程）`);
        openTrip(newTripId);
      }
    } catch {
      showToast('儲存旅程失敗，請重試');
    } finally {
      setSavingTrip(false);
    }
  };

  const handleConfirmDeleteTrip = async () => {
    if (!tripToDelete) return;
    setDeletingTrip(true);
    try {
      await supabase.from('hub_trips').delete().eq('id', tripToDelete.id);
      setTrips((prev) => prev.filter((t) => t.id !== tripToDelete.id));
      if (activeTripId === tripToDelete.id) {
        backToHub();
      }
      setTripToDelete(null);
      showToast('已刪除旅程');
    } finally {
      setDeletingTrip(false);
    }
  };

  const activeTrip = activeTripId
    ? trips.find((t) => t.id === activeTripId) || null
    : null;

  return (
    <>
      {activeTrip ? (
        <TripDetailView
          trip={activeTrip}
          theme={theme}
          onChangeTheme={setTheme}
          onBackToHub={backToHub}
          onEditTrip={(t) => {
            setEditingTrip(t);
            setTripModalOpen(true);
          }}
          onTripUpdated={(updated) => {
            setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          }}
          onToast={showToast}
        />
      ) : (
        <HubViews
          trips={trips}
          stopCounts={stopCounts}
          loading={loading}
          hubTab={hubTab}
          theme={theme}
          onChangeTheme={setTheme}
          onChangeHubTab={setHubTab}
          onOpenTrip={openTrip}
          onCreateTrip={() => {
            setEditingTrip(null);
            setTripModalOpen(true);
          }}
          onEditTrip={(t) => {
            setEditingTrip(t);
            setTripModalOpen(true);
          }}
          onToast={showToast}
        />
      )}

      <TripFormModal
        open={tripModalOpen}
        editingTrip={editingTrip}
        saving={savingTrip}
        onClose={() => setTripModalOpen(false)}
        onSave={handleSaveTrip}
        onRequestDelete={(t) => {
          setTripModalOpen(false);
          setTripToDelete(t);
        }}
      />

      <ConfirmDeleteModal
        open={tripToDelete !== null}
        title="確認刪除此趟旅程？"
        description={
          tripToDelete
            ? `確定要刪除「${tripToDelete.title}」嗎？該趟旅程內的所有行程景點、機票住宿、超市、清單與分帳紀錄都會一併移除。`
            : ''
        }
        loading={deletingTrip}
        onCancel={() => setTripToDelete(null)}
        onConfirm={handleConfirmDeleteTrip}
      />

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[80] px-4 py-2 rounded-full bg-slate-900/95 text-white text-xs font-bold shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </>
  );
}
