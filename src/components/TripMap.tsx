import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { HubTripDay, HubTripStop } from '../types';

export interface FocusTarget {
  lat: number;
  lng: number;
  label: string;
  ts: number;
}

interface TripMapProps {
  days: HubTripDay[];
  stops: HubTripStop[];
  selectedDayId: string; // 'all' or specific day_id
  focusTarget: FocusTarget | null;
  onSelectDay?: (dayId: string) => void;
  onExportCsv?: () => void;
  className?: string;
}

export const TripMap: React.FC<TripMapProps> = ({
  days,
  stops,
  selectedDayId,
  focusTarget,
  onSelectDay,
  onExportCsv,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([35.6812, 139.7671], 6);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Re-render markers & polylines when days/stops/filter change
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const dayColorMap = new Map<string, string>();
    days.forEach((d) => dayColorMap.set(d.id, d.color || '#2563eb'));

    const visibleDays =
      selectedDayId === 'all' ? days : days.filter((d) => d.id === selectedDayId);

    const bounds: [number, number][] = [];

    visibleDays.forEach((day) => {
      const color = dayColorMap.get(day.id) || '#2563eb';
      const dayStops = stops
        .filter((s) => s.day_id === day.id && s.lat != null && s.lng != null)
        .sort((a, b) => a.sort_order - b.sort_order);

      const lineCoords: [number, number][] = [];

      dayStops.forEach((stop, idx) => {
        const lat = stop.lat as number;
        const lng = stop.lng as number;
        bounds.push([lat, lng]);
        lineCoords.push([lat, lng]);

        const icon = L.divIcon({
          className: '',
          html: `<div class="custom-pin-badge" style="background:${color};${
            stop.visited ? 'opacity:0.65;' : ''
          }">${idx + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const marker = L.marker([lat, lng], { icon }).addTo(layer);
        marker.bindPopup(
          `<div style="min-width:160px">
            <div style="font-size:11px;color:#64748b;font-weight:700">${day.date_label} ${
            stop.time || ''
          }</div>
            <div style="font-size:13px;font-weight:800;margin-top:2px">${stop.name}</div>
            ${
              stop.hours
                ? `<div style="font-size:11px;color:#475569;margin-top:2px">${stop.hours}</div>`
                : ''
            }
          </div>`
        );
      });

      if (lineCoords.length > 1) {
        L.polyline(lineCoords, {
          color,
          weight: 3,
          opacity: 0.72,
          dashArray: '6 6',
        }).addTo(layer);
      }
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else if (visibleDays[0]?.default_lat && visibleDays[0]?.default_lng) {
      map.setView([visibleDays[0].default_lat, visibleDays[0].default_lng], 11);
    }
  }, [days, stops, selectedDayId]);

  // Focus specific location when clicked
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || !focusTarget) return;

    map.setView([focusTarget.lat, focusTarget.lng], 15, { animate: true });
    L.popup()
      .setLatLng([focusTarget.lat, focusTarget.lng])
      .setContent(`<div style="font-size:12px;font-weight:800">${focusTarget.label}</div>`)
      .openOn(map);
  }, [focusTarget]);

  return (
    <div className={`flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm ${className}`}>
      <div className="px-3.5 py-2.5 border-b border-slate-200 space-y-2 bg-white">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            互動路線地圖
          </div>
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition"
            >
              匯出 CSV
            </button>
          )}
        </div>
        {onSelectDay && days.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => onSelectDay('all')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                selectedDayId === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              全部
            </button>
            {days.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDay(d.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                  selectedDayId === d.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: d.color }}
                />
                {d.date_label.split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={containerRef} className="w-full flex-1 min-h-[340px]" />
    </div>
  );
};
