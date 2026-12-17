import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import { getPinSvg, googleMapsStopUrl } from '../lib/presets';
import type { HubTripDay, HubTripStop } from '../types';

export interface FocusTarget {
  stopId?: string;
  lat: number;
  lng: number;
  label: string;
  ts: number;
}

interface TripMapProps {
  tripId: string;
  days: HubTripDay[];
  stops: HubTripStop[];
  selectedDayId: string;
  mapVisibleDays: string[];
  iconVersion: number;
  focusTarget: FocusTarget | null;
  onToggleAllDays: () => void;
  onToggleDay: (dayId: string) => void;
  onExportCsv: () => void;
}

export const TripMap: React.FC<TripMapProps> = ({
  tripId,
  days,
  stops,
  selectedDayId,
  mapVisibleDays,
  iconVersion,
  focusTarget,
  onToggleAllDays,
  onToggleDay,
  onExportCsv,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Record<string, L.Marker>>({});

  // Initialize Leaflet with Esri World Street Map (exact match to original index.html)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true }).setView([35.708, 139.755], 11);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 18,
      }
    ).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      markerMapRef.current = {};
    };
  }, []);

  // Re-render markers & polylines
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !markersLayer || !routeLayer) return;

    markersLayer.clearLayers();
    routeLayer.clearLayers();
    markerMapRef.current = {};

    const visibleDays = days.filter((d) => mapVisibleDays.includes(d.id));
    const focusLatLngs: [number, number][] = [];
    const allLatLngs: [number, number][] = [];

    visibleDays.forEach((day) => {
      const dayStops = stops
        .filter((s) => s.day_id === day.id)
        .sort((a, b) => a.sort_order - b.sort_order);

      const dayLatLngs: [number, number][] = [];
      dayStops.forEach((stop, idx) => {
        if (stop.lat == null || stop.lng == null) return;
        const pos: [number, number] = [stop.lat, stop.lng];
        dayLatLngs.push(pos);
        allLatLngs.push(pos);
        if (selectedDayId === day.id) focusLatLngs.push(pos);

        const isBackup = Boolean(stop.is_backup || (stop.cat_label && stop.cat_label.includes('備案')));
        const icon = L.divIcon({
          className: '',
          html: `<div class="wander-pin" style="background:${day.color};${
            isBackup ? 'opacity:0.82;border-style:dashed;' : ''
          }">${getPinSvg(stop)}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });

        const navHref = googleMapsStopUrl(stop);
        const marker = L.marker(pos, { icon }).bindPopup(`
          <div style="min-width:190px;font-family:Inter,'Noto Sans TC',sans-serif;">
            <div style="font-size:11px;font-weight:700;color:${day.color};">${day.date_label} #${idx + 1} · ${stop.cat_label || ''}</div>
            <div style="font-size:13px;font-weight:700;color:#0f172a;margin:2px 0;">${stop.name}</div>
            <div style="font-size:11px;color:#475569;margin-bottom:6px;">${stop.time || ''} ${
              stop.hours ? '｜' + stop.hours : ''
            }</div>
            <a href="${navHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;font-size:11px;font-weight:700;color:#1d4ed8;background:#eff6ff;border:1px solid #bfdbfe;padding:3px 8px;border-radius:6px;text-decoration:none;">Google 導航 ↗</a>
          </div>
        `);
        marker.addTo(markersLayer);
        markerMapRef.current[stop.id] = marker;
      });

      if (dayLatLngs.length > 1) {
        L.polyline(dayLatLngs, {
          color: day.color,
          weight: 3,
          opacity: 0.65,
          dashArray: '6,6',
        }).addTo(routeLayer);
      }
    });

    if (focusLatLngs.length > 0 && selectedDayId !== 'all') {
      map.fitBounds(L.latLngBounds(focusLatLngs), { padding: [45, 45], maxZoom: 14 });
    } else if (allLatLngs.length > 0 && tripId !== 'hokkaido-2026') {
      map.fitBounds(L.latLngBounds(allLatLngs), { padding: [45, 45], maxZoom: 13 });
    }
  }, [days, stops, mapVisibleDays, selectedDayId, iconVersion, tripId]);

  // Focus specific stop or location
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    const t = setTimeout(() => {
      map.invalidateSize();
      map.setView([focusTarget.lat, focusTarget.lng], 15, { animate: true });
      if (focusTarget.stopId && markerMapRef.current[focusTarget.stopId]) {
        markerMapRef.current[focusTarget.stopId].openPopup();
      } else {
        L.popup()
          .setLatLng([focusTarget.lat, focusTarget.lng])
          .setContent(`<strong style="font-size:13px">${focusTarget.label}</strong>`)
          .openOn(map);
      }
    }, 100);
    return () => clearTimeout(t);
  }, [focusTarget]);

  const flyToRegion = (region: 'hokkaido' | 'tokyo') => {
    const map = mapRef.current;
    if (!map) return;
    if (region === 'hokkaido') map.setView([43.35, 141.85], 8, { animate: true });
    else map.setView([35.708, 139.755], 12, { animate: true });
  };

  const allOn = days.length > 0 && mapVisibleDays.length === days.length;
  const isHokkaidoTrip = tripId === 'hokkaido-2026';

  return (
    <div className="h-full flex flex-col">
      <div className="px-4 py-2.5 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-rose-500" />
            <span className="text-xs font-bold text-slate-800">
              互動路線地圖（全天數多色圖示）
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {isHokkaidoTrip && (
              <>
                <button
                  type="button"
                  onClick={() => flyToRegion('hokkaido')}
                  className="px-2 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-semibold hover:bg-sky-100 transition"
                >
                  北海道
                </button>
                <button
                  type="button"
                  onClick={() => flyToRegion('tokyo')}
                  className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold hover:bg-rose-100 transition"
                >
                  東京
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onExportCsv}
              title="匯出 CSV 供 Google My Maps 匯入"
              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold hover:bg-slate-200 transition"
            >
              匯出 CSV
            </button>
          </div>
        </div>

        {/* Multi-day toggle legend bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={onToggleAllDays}
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap transition ${
              allOn
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            全部
          </button>
          {days.map((d) => {
            const active = mapVisibleDays.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onToggleDay(d.id)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap transition ${
                  active
                    ? 'bg-white text-slate-800 border-slate-300 shadow-xs'
                    : 'bg-slate-50 text-slate-400 border-slate-200 opacity-60'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: d.color }}
                />
                {d.date_label.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={containerRef} className="w-full h-[460px] lg:flex-1 z-10" />
    </div>
  );
};
