import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Layers, ExternalLink } from 'lucide-react';
import type { Campus, MapBasemap } from '../types/campus';
import { buildGoogleMapsUrl } from '../utils/campusUtils';

export interface MapPoint {
  id: string;
  label: string;
  name: string;
  lat: number;
  lng: number;
  brandColor: string;
}

interface CampusMapProps {
  campuses?: Campus[];
  selectedCampus?: Campus;
  onSelectCampus?: (campus: Campus) => void;
  points?: MapPoint[];
  selectedPointId?: string;
  onSelectPoint?: (id: string) => void;
  unitLabel?: { singular: string; plural: string };
  focusHub?: { lat: number; lng: number; zoom: number; nonce: number } | null;
}

const TILE_LAYERS: Record<
  MapBasemap,
  { url: string; attribution: string; label: string; maxZoom: number }
> = {
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    label: 'Light',
    maxZoom: 19,
  },
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    label: 'Street',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    label: 'Satellite',
    maxZoom: 18,
  },
};

export const CampusMap: React.FC<CampusMapProps> = ({
  campuses = [],
  selectedCampus,
  onSelectCampus,
  points,
  selectedPointId,
  onSelectPoint,
  unitLabel,
  focusHub,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const pendingViewRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);

  const items: MapPoint[] = points
    ? points
    : campuses.map((c) => ({
        id: c.id,
        label: c.shortLabel,
        name: c.name,
        lat: c.lat,
        lng: c.lng,
        brandColor: c.brandColor,
      }));

  const activeId = points ? (selectedPointId ?? items[0]?.id ?? '') : (selectedCampus?.id ?? items[0]?.id ?? '');
  const activeItem = items.find((i) => i.id === activeId) ?? items[0];
  const singular = unitLabel?.singular ?? (points ? 'IT park' : 'campus');
  const plural = unitLabel?.plural ?? (points ? 'IT parks' : 'campuses');

  const onSelectRef = useRef<(id: string) => void>(() => {});
  onSelectRef.current = (id: string) => {
    if (points && onSelectPoint) {
      onSelectPoint(id);
    } else if (onSelectCampus) {
      const found = campuses.find((c) => c.id === id);
      if (found) onSelectCampus(found);
    }
  };

  const [basemap, setBasemap] = useState<MapBasemap>('street');

  const safeMoveTo = (map: L.Map, lat: number, lng: number, zoom: number, animate = true) => {
    const size = map.getSize();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || size.x < 24 || size.y < 24) {
      pendingViewRef.current = { lat, lng, zoom };
      return;
    }
    pendingViewRef.current = null;
    if (animate) {
      map.flyTo([lat, lng], zoom, { duration: 0.75 });
    } else {
      map.setView([lat, lng], zoom, { animate: false });
    }
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !activeItem) return;

    const map = L.map(el, {
      center: [activeItem.lat, activeItem.lng],
      zoom: 13,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const cfg = TILE_LAYERS.street;
    const tile = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    mapRef.current = map;
    tileRef.current = tile;

    const ro = new ResizeObserver(() => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 24 || rect.height < 24) return;
      map.invalidateSize({ animate: false });
      const pending = pendingViewRef.current;
      if (pending) {
        pendingViewRef.current = null;
        map.setView([pending.lat, pending.lng], pending.zoom, { animate: false });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile basemap cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_LAYERS[basemap];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
  }, [basemap]);

  // Sync map markers
  const itemsSignature = items.map((i) => `${i.id}:${i.lat}:${i.lng}:${i.label}`).join('|');
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set(items.map((c) => c.id));
    markersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        markersRef.current.delete(id);
      }
    });

    items.forEach((item) => {
      const isActive = item.id === activeId;
      const iconHtml = `
        <div class="campus-pin ${isActive ? 'is-active' : ''}" style="background-color:${isActive ? item.brandColor : '#0f172a'}">
          <span class="campus-pin-swatch" style="background-color:${isActive ? '#ffffff' : item.brandColor}"></span>
          <span>${item.label}</span>
        </div>
      `;

      const icon = L.divIcon({
        html: iconHtml,
        className: 'campus-pin-wrapper',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const existing = markersRef.current.get(item.id);
      if (existing) {
        existing.setIcon(icon);
        existing.setLatLng([item.lat, item.lng]);
        existing.setZIndexOffset(isActive ? 1000 : 100);
      } else {
        const marker = L.marker([item.lat, item.lng], {
          icon,
          title: item.name,
          zIndexOffset: isActive ? 1000 : 100,
        }).addTo(map);

        marker.on('click', () => {
          onSelectRef.current(item.id);
        });
        markersRef.current.set(item.id, marker);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsSignature, activeId]);

  // Fly smoothly to nearby items; snap instantly across cities so tiles render immediately
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeItem) return;
    const currentZoom = Number.isFinite(map.getZoom()) ? map.getZoom() : 13;
    const center = map.getCenter();
    const distDeg = Math.hypot(center.lat - activeItem.lat, center.lng - activeItem.lng);
    safeMoveTo(map, activeItem.lat, activeItem.lng, Math.max(currentZoom, 13), distDeg < 0.8);
  }, [activeItem?.id, activeItem?.lat, activeItem?.lng]);

  // Respond to city hub jump selector
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusHub) return;
    safeMoveTo(map, focusHub.lat, focusHub.lng, focusHub.zoom, true);
  }, [focusHub]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map || items.length === 0) return;
    const size = map.getSize();
    if (size.x < 24 || size.y < 24) return;
    const bounds = L.latLngBounds(items.map((c) => [c.lat, c.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200" data-testid="campus-map">
      <div ref={containerRef} className="campus-map-container h-full w-full" />

      {/* Top-Left Basemap Switcher */}
      <div className="absolute top-3 left-3 z-[400] flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-0.5 shadow-sm">
        <Layers className="mx-1.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        {(Object.keys(TILE_LAYERS) as MapBasemap[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setBasemap(mode)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              basemap === mode
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {TILE_LAYERS[mode].label}
          </button>
        ))}
      </div>

      {/* Top-Right Fit All & Google Maps Deep Link */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleFitAll}
          aria-label={`Zoom to fit all filtered ${plural}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white/95 px-2.5 text-xs font-medium text-slate-800 shadow-sm hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Fit all</span>
        </button>

        {activeItem && (
          <a
            href={buildGoogleMapsUrl(activeItem.lat, activeItem.lng, activeItem.name)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-900 bg-slate-900 px-2.5 text-xs font-medium text-white shadow-sm hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Google Maps</span>
          </a>
        )}
      </div>

      {/* Bottom-Left Subtle Count Caption */}
      <div className="pointer-events-none absolute bottom-2.5 left-3 z-[400] rounded bg-white/90 px-2 py-1 text-[11px] font-medium text-slate-700 shadow-sm">
        <span className="font-mono-tabular">{items.length}</span> {items.length === 1 ? singular : plural} pinned
      </div>
    </div>
  );
};
