import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Sun,
  Sunset,
} from 'lucide-react';
import type { LightingPreset } from '../types/campus';
import type { OsmBuildingProps, OsmParkDataset } from '../types/osmPark';
import type { VerifiedParkMeta } from '../data/osmParks';
import {
  MapBuildingsCustomLayer,
  type MapFacadeMode,
} from '../three/mapBuildingsLayer';
import {
  buildRoadPaths,
  createInitialMapTraffic,
  stepMapTraffic,
  type MapPedestrian,
  type MapVehicle,
  type RoadPath,
} from '../utils/mapTraffic';

// Point MapLibre GL to the bundled ES worker inside /public so Vite dev & prod both load reliably
maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');

type RealBasemap = 'satellite' | 'street' | 'light';
type MapCameraPreset = 'aerial3d' | 'top' | 'street' | 'reset';

interface RealMap3DParkProps {
  parkMeta: VerifiedParkMeta;
  dataset: OsmParkDataset;
  selectedBuildingId: string | null;
  onSelectBuilding: (building: OsmBuildingProps | null) => void;
  onOpenBuildingInterior?: (building: OsmBuildingProps) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

const BASEMAP_URLS: Record<RealBasemap, { tiles: string[]; attribution: string; label: string; maxzoom: number }> = {
  satellite: {
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'Tiles &copy; Esri · Geometry &copy; OpenStreetMap',
    label: 'Satellite',
    maxzoom: 19,
  },
  street: {
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '&copy; OpenStreetMap contributors',
    label: 'Street',
    maxzoom: 19,
  },
  light: {
    tiles: ['https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'],
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    label: 'Light',
    maxzoom: 19,
  },
};

function createStyle(basemap: RealBasemap, dataset: OsmParkDataset): maplibregl.StyleSpecification {
  const bcfg = BASEMAP_URLS[basemap];
  return {
    version: 8,
    sources: {
      basemap: {
        type: 'raster',
        tiles: bcfg.tiles,
        tileSize: 256,
        maxzoom: bcfg.maxzoom,
        attribution: bcfg.attribution,
      },
      greens: { type: 'geojson', data: dataset.greens },
      roads: { type: 'geojson', data: dataset.roads },
      walkways: { type: 'geojson', data: dataset.walkways },
      buildings: { type: 'geojson', data: dataset.buildings },
    },
    layers: [
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap',
        paint: {
          'raster-opacity': 1,
          'raster-brightness-max': 1,
          'raster-saturation': 0,
        },
      },
      {
        id: 'greens-layer',
        type: 'fill',
        source: 'greens',
        paint: {
          'fill-color': '#22c55e',
          'fill-opacity': basemap === 'satellite' ? 0.16 : 0.28,
        },
      },
      {
        id: 'roads-casing',
        type: 'line',
        source: 'roads',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': basemap === 'satellite' ? 'rgba(15,23,42,0.48)' : 'rgba(51,65,85,0.45)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 3, 17, 10, 19, 18],
        },
      },
      {
        id: 'roads-dash',
        type: 'line',
        source: 'roads',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': basemap === 'satellite' ? 'rgba(248,250,252,0.55)' : 'rgba(255,255,255,0.72)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.5, 17, 1.3],
          'line-dasharray': [2.5, 2.5],
        },
      },
      {
        id: 'walkways-layer',
        type: 'line',
        source: 'walkways',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': basemap === 'satellite' ? 'rgba(226,232,240,0.65)' : 'rgba(100,116,139,0.55)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 17, 2.4],
          'line-dasharray': [1.5, 1.5],
        },
      },
      {
        id: 'buildings-footprint-outline',
        type: 'line',
        source: 'buildings',
        paint: {
          'line-color': '#38bdf8',
          'line-width': ['case', ['==', ['get', 'id'], ''], 3, 0],
        },
      },
    ],
  };
}

export const RealMap3DPark: React.FC<RealMap3DParkProps> = ({
  parkMeta,
  dataset,
  selectedBuildingId,
  onSelectBuilding,
  onOpenBuildingInterior,
  isExpanded = false,
  onToggleExpand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const customLayerRef = useRef<MapBuildingsCustomLayer | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const [basemap, setBasemap] = useState<RealBasemap>('satellite');
  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [facadeMode, setFacadeMode] = useState<MapFacadeMode>('glass');
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [camPreset, setCamPreset] = useState<MapCameraPreset>('aerial3d');
  const [dockOpen, setDockOpen] = useState<boolean>(true);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const selectedIdRef = useRef(selectedBuildingId);
  selectedIdRef.current = selectedBuildingId;
  const onSelectRef = useRef(onSelectBuilding);
  onSelectRef.current = onSelectBuilding;
  const onOpenInteriorRef = useRef(onOpenBuildingInterior);
  onOpenInteriorRef.current = onOpenBuildingInterior;
  const datasetRef = useRef(dataset);
  datasetRef.current = dataset;

  const simRef = useRef<{
    roads: RoadPath[];
    walks: RoadPath[];
    vehicles: MapVehicle[];
    peds: MapPedestrian[];
    refLat: number;
  }>({ roads: [], walks: [], vehicles: [], peds: [], refLat: dataset.center[1] });

  const applySelectionPaint = (map: maplibregl.Map, activeId: string | null) => {
    const idVal = activeId ?? '';
    customLayerRef.current?.setSelectedId(activeId);
    if (map.getLayer('buildings-footprint-outline')) {
      map.setPaintProperty('buildings-footprint-outline', 'line-width', [
        'case',
        ['==', ['get', 'id'], idVal],
        4,
        0,
      ]);
    }

    markersRef.current.forEach((m) => {
      const el = m.getElement();
      const mid = el.getAttribute('data-building-id');
      if (mid === idVal) {
        el.classList.add('is-active');
      } else {
        el.classList.remove('is-active');
      }
    });
  };

  const applyLightingToMap = (map: maplibregl.Map, preset: LightingPreset) => {
    if (!map.isStyleLoaded()) return;
    const brightness = preset === 'night' ? 0.34 : preset === 'golden' ? 0.88 : 1;
    const saturation = preset === 'night' ? -0.45 : preset === 'golden' ? 0.12 : 0;
    const lightColor = preset === 'night' ? '#93c5fd' : preset === 'golden' ? '#ffcf8f' : '#ffffff';
    const lightInt = preset === 'night' ? 0.25 : preset === 'golden' ? 0.52 : 0.42;

    if (map.getLayer('basemap-layer')) {
      map.setPaintProperty('basemap-layer', 'raster-brightness-max', brightness);
      map.setPaintProperty('basemap-layer', 'raster-saturation', saturation);
    }
    if (map.getLayer('roads-casing')) {
      map.setPaintProperty(
        'roads-casing',
        'line-color',
        preset === 'night' ? 'rgba(56,189,248,0.24)' : 'rgba(15,23,42,0.48)'
      );
    }
    map.setLight({
      anchor: 'viewport',
      color: lightColor,
      intensity: lightInt,
      position: preset === 'golden' ? [1.6, 230, 58] : [1.3, 210, 35],
    });
    customLayerRef.current?.applyLighting(preset);
  };

  const syncLabels = (map: maplibregl.Map, ds: OsmParkDataset) => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const coreBuildings = ds.buildings.features.filter((f) => f.properties.isCore && f.properties.name);
    for (const feat of coreBuildings) {
      const p = feat.properties;
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('data-building-id', p.id);
      el.className = `real-map-bldg-label${p.id === selectedIdRef.current ? ' is-active' : ''}`;
      el.title = `${p.name} (${p.levels} fl · ${p.areaSqM.toLocaleString()} m²)`;
      const shortName = p.name
        .replace('The Den Bengaluru, LXR Hotels and Resorts', 'The Den Hotel')
        .replace('Vivanta Bengaluru (Whitefield)', 'Vivanta Taj')
        .replace('Pattandur Agrahara Metro', 'ITPL Metro')
        .replace('Brigade Bhuwalka Icon', 'Brigade Icon')
        .replace('Hilton Garden Inn Bengaluru Embassy Manyata Business Park', 'Hilton Garden Inn')
        .replace('Hilton Bengaluru Embassy Manyata Business Park', 'Hilton Manyata')
        .replace('Manyata Convention Centre', 'Convention Ctr');
      const offset: [number, number] =
        p.name === 'Innovator'
          ? [-18, -14]
          : p.name === 'Concourse'
          ? [0, 6]
          : p.name === 'Discoverer'
          ? [16, -10]
          : [0, -6];
      el.innerHTML = `<span class="dot" style="background:${p.color}"></span><span>${shortName}</span>`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectRef.current(p);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', offset })
        .setLngLat([p.cx, p.cy])
        .addTo(map);
      markersRef.current.push(marker);
    }
  };

  const resetTrafficForDataset = (ds: OsmParkDataset) => {
    const refLat = ds.center[1];
    const roads = buildRoadPaths(ds.roads.features, refLat, 40).sort((a, b) => b.totalM - a.totalM);
    const walks = buildRoadPaths(ds.walkways.features, refLat, 20).sort((a, b) => b.totalM - a.totalM);
    const { vehicles, pedestrians } = createInitialMapTraffic(roads, walks, refLat, 92, 120, 108);
    simRef.current = { roads, walks, vehicles, peds: pedestrians, refLat };
  };

  // Mount MapLibre GL once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    resetTrafficForDataset(datasetRef.current);

    const map = new maplibregl.Map({
      container: el,
      style: createStyle('satellite', datasetRef.current),
      center: datasetRef.current.center,
      zoom: datasetRef.current.zoom,
      pitch: datasetRef.current.pitch,
      bearing: datasetRef.current.bearing,
      maxPitch: 76,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    mapRef.current = map;

    const bindInteractions = () => {
      map.on('click', (e: maplibregl.MapMouseEvent) => {
        const layer = customLayerRef.current;
        if (!layer) return;
        const canvas = map.getCanvas();
        const hit = layer.pickBuildingAtPoint(e.point.x, e.point.y, canvas.clientWidth, canvas.clientHeight);
        if (hit) {
          onSelectRef.current(hit.properties);
        }
      });
      map.on('dblclick', (e: maplibregl.MapMouseEvent) => {
        const layer = customLayerRef.current;
        if (!layer || !onOpenInteriorRef.current) return;
        const canvas = map.getCanvas();
        const hit = layer.pickBuildingAtPoint(e.point.x, e.point.y, canvas.clientWidth, canvas.clientHeight);
        if (hit) {
          e.preventDefault();
          onSelectRef.current(hit.properties);
          onOpenInteriorRef.current(hit.properties);
        }
      });
      map.on('mousemove', (e: maplibregl.MapMouseEvent) => {
        const layer = customLayerRef.current;
        if (!layer) return;
        const canvas = map.getCanvas();
        const hit = layer.pickBuildingAtPoint(e.point.x, e.point.y, canvas.clientWidth, canvas.clientHeight);
        canvas.style.cursor = hit ? 'pointer' : '';
      });
    };

    const pushTrafficSources = () => {
      customLayerRef.current?.updateActors(simRef.current.vehicles, simRef.current.peds);
    };

    map.on('load', () => {
      const bLayer = new MapBuildingsCustomLayer(datasetRef.current, lighting, facadeMode);
      customLayerRef.current = bLayer;
      map.addLayer(bLayer);
      bindInteractions();
      syncLabels(map, datasetRef.current);
      applySelectionPaint(map, selectedIdRef.current);
      applyLightingToMap(map, lighting);
      pushTrafficSources();
    });

    // Smooth live movement loop (realistic 3D cars, taxis, buses, bikes & walking humans)
    let timer = 0;
    let disposed = false;
    let lastTs = performance.now();
    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.22, (now - lastTs) / 1000);
      lastTs = now;
      if (playingRef.current && map.isStyleLoaded()) {
        stepMapTraffic(
          simRef.current.vehicles,
          simRef.current.peds,
          simRef.current.roads,
          simRef.current.walks,
          simRef.current.refLat,
          dt,
          speedRef.current
        );
        pushTrafficSources();
      }
      timer = window.setTimeout(loop, 100);
    };
    timer = window.setTimeout(loop, 180);

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(el);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      customLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap tiles (Satellite / Street / Light)
  const firstBasemap = useRef(true);
  useEffect(() => {
    if (firstBasemap.current) {
      firstBasemap.current = false;
      return;
    }
    const map = mapRef.current;
    if (!map) return;
    const applyBasemap = () => {
      const src = map.getSource('basemap') as maplibregl.RasterTileSource | undefined;
      const cfg = BASEMAP_URLS[basemap];
      if (src && typeof src.setTiles === 'function') {
        src.setTiles(cfg.tiles);
      }
      if (map.getLayer('greens-layer')) {
        map.setPaintProperty('greens-layer', 'fill-opacity', basemap === 'satellite' ? 0.16 : 0.28);
      }
      if (map.getLayer('roads-casing')) {
        map.setPaintProperty(
          'roads-casing',
          'line-color',
          lighting === 'night'
            ? 'rgba(56,189,248,0.42)'
            : basemap === 'satellite'
            ? 'rgba(15,23,42,0.48)'
            : 'rgba(51,65,85,0.42)'
        );
      }
    };
    if (map.isStyleLoaded()) {
      applyBasemap();
    } else {
      map.once('load', applyBasemap);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  // Swap real OSM dataset cleanly when user changes IT park
  const firstPark = useRef(true);
  useEffect(() => {
    if (firstPark.current) {
      firstPark.current = false;
      return;
    }
    const map = mapRef.current;
    if (!map) return;
    resetTrafficForDataset(dataset);
    const updateData = () => {
      const g = map.getSource('greens') as maplibregl.GeoJSONSource | undefined;
      const r = map.getSource('roads') as maplibregl.GeoJSONSource | undefined;
      const w = map.getSource('walkways') as maplibregl.GeoJSONSource | undefined;
      const b = map.getSource('buildings') as maplibregl.GeoJSONSource | undefined;
      if (!b) return false;
      g?.setData(dataset.greens);
      r?.setData(dataset.roads);
      w?.setData(dataset.walkways);
      b.setData(dataset.buildings);
      customLayerRef.current?.setDataset(dataset);
      customLayerRef.current?.updateActors(simRef.current.vehicles, simRef.current.peds);
      syncLabels(map, dataset);
      applySelectionPaint(map, selectedIdRef.current);
      applyLightingToMap(map, lighting);
      return true;
    };
    if (!updateData()) {
      map.once('styledata', () => {
        updateData();
      });
    }
    map.jumpTo({
      center: dataset.center,
      zoom: dataset.zoom,
      pitch: dataset.pitch,
      bearing: dataset.bearing,
    });
    setCamPreset('aerial3d');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset.id]);

  // Highlight and focus selected building inside the real map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applySelectionPaint(map, selectedBuildingId);
    if (selectedBuildingId) {
      const found = dataset.buildings.features.find((f) => f.properties.id === selectedBuildingId);
      if (found) {
        const maxSpan = Math.max(found.properties.widthM || 40, found.properties.depthM || 40);
        const targetZoom = maxSpan >= 140 ? 16.0 : maxSpan >= 90 ? 16.5 : Math.max(17.2, dataset.zoom + 0.4);
        map.flyTo({
          center: [found.properties.cx, found.properties.cy],
          zoom: targetZoom,
          pitch: 58,
          bearing: map.getBearing(),
          duration: 650,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBuildingId]);

  // Lighting mood toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyLightingToMap(map, lighting);
  }, [lighting]);

  // Facade / interior visibility mode (Glass | Cutaway | X-Ray)
  useEffect(() => {
    customLayerRef.current?.applyFacadeMode(facadeMode);
  }, [facadeMode]);

  const handleCamPreset = (preset: MapCameraPreset) => {
    setCamPreset(preset);
    const map = mapRef.current;
    if (!map) return;
    if (preset === 'top') {
      map.flyTo({ center: dataset.center, zoom: dataset.zoom + 0.1, pitch: 0, bearing: 0, duration: 550 });
    } else if (preset === 'street') {
      const streetCenter: [number, number] =
        dataset.id === 'itpl-bangalore' ? [77.73742, 12.98445] : dataset.center;
      map.flyTo({ center: streetCenter, zoom: 18.4, pitch: 66, bearing: 10, duration: 600 });
    } else if (preset === 'reset' || preset === 'aerial3d') {
      map.flyTo({ center: dataset.center, zoom: dataset.zoom, pitch: dataset.pitch, bearing: dataset.bearing, duration: 550 });
    }
  };

  const isDark = lighting === 'night';
  const namedCount = dataset.buildings.features.filter((f) => f.properties.isCore).length;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-900 select-none"
      data-testid="real-map-3d-park"
      data-park={dataset.id}
      data-basemap={basemap}
      data-lighting={lighting}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-Left Clean Title & Live Real-Data Summary */}
      <div
        className={`pointer-events-none absolute top-3.5 left-3.5 z-10 max-w-[calc(100%-28px)] sm:max-w-[calc(100%-300px)] rounded-lg border px-3 py-2 shadow-md ${
          isDark
            ? 'border-slate-700 bg-slate-900/92 text-slate-50'
            : 'border-slate-200 bg-white/95 text-slate-900'
        }`}
      >
        <h2 className="truncate text-sm font-semibold tracking-tight whitespace-nowrap">
          {parkMeta.shortName} · Real Map 3D
        </h2>
        <p className={`mt-0.5 truncate text-[11px] font-mono-tabular ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          {dataset.buildings.features.length} real buildings ({namedCount} named) · {dataset.roads.features.length} roads · Simulated traffic
        </p>
      </div>

      {/* Top-Right Basemap Switcher & Expand (stacks neatly below title on narrow mobile) */}
      <div className="absolute top-[74px] left-3.5 sm:top-3.5 sm:left-auto sm:right-3.5 z-10 flex items-center gap-1.5">
        <div
          className={`flex items-center gap-0.5 rounded-lg border p-0.5 shadow-md ${
            isDark ? 'border-slate-700 bg-slate-900/92' : 'border-slate-200 bg-white/95'
          }`}
          role="group"
          aria-label="Map imagery layer"
        >
          <Layers className={`mx-1 hidden h-3.5 w-3.5 sm:block ${isDark ? 'text-slate-400' : 'text-slate-500'}`} aria-hidden="true" />
          {(['satellite', 'street', 'light'] as RealBasemap[]).map((bm) => (
            <button
              key={bm}
              type="button"
              onClick={() => setBasemap(bm)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                basemap === bm
                  ? isDark
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-900 text-white'
                  : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {BASEMAP_URLS[bm].label}
            </button>
          ))}
        </div>

        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Exit full screen' : 'Expand 3D map'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium shadow-md whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-900/92 text-slate-100 hover:bg-slate-800'
                : 'border-slate-200 bg-white/95 text-slate-800 hover:bg-slate-100'
            }`}
          >
            {isExpanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
            <span className="hidden md:inline">{isExpanded ? 'Exit full' : 'Expand'}</span>
          </button>
        )}
      </div>

      {/* Single-Row Collapsible Control Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-t-md border border-slate-700/80 bg-slate-900/92 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 hover:text-white cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" /> Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" /> Show controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto rounded-lg border border-slate-700/80 bg-slate-900/94 px-2.5 py-1.5 text-slate-100 shadow-lg">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause traffic and people' : 'Resume traffic and people'}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
            >
              {playing ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
              {playing ? 'Pause' : 'Play'}
            </button>

            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Traffic speed">
              {[0.5, 1, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded px-1.5 py-1 font-mono-tabular text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    speed === s ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>

            <span className="h-4 w-px shrink-0 bg-slate-700" aria-hidden="true" />

            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Building interior visibility">
              {(
                [
                  { id: 'glass', label: 'Glass' },
                  { id: 'cutaway', label: 'Interior' },
                  { id: 'xray', label: 'X-Ray' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFacadeMode(m.id)}
                  className={`rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    facadeMode === m.id ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <span className="h-4 w-px shrink-0 bg-slate-700" aria-hidden="true" />

            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Lighting mood">
              <button
                type="button"
                onClick={() => setLighting('daylight')}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  lighting === 'daylight' ? 'bg-amber-100 text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="h-3 w-3" aria-hidden="true" /> Day
              </button>
              <button
                type="button"
                onClick={() => setLighting('golden')}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  lighting === 'golden' ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sunset className="h-3 w-3" aria-hidden="true" /> Golden
              </button>
              <button
                type="button"
                onClick={() => setLighting('night')}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                  lighting === 'night' ? 'bg-indigo-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="h-3 w-3" aria-hidden="true" /> Night
              </button>
            </div>

            <span className="h-4 w-px shrink-0 bg-slate-700" aria-hidden="true" />

            <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-slate-800 p-0.5" role="group" aria-label="Map angle">
              {(
                [
                  { id: 'aerial3d', label: '3D Aerial' },
                  { id: 'top', label: 'Top view' },
                  { id: 'street', label: 'Street' },
                  { id: 'reset', label: 'Reset' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCamPreset(c.id)}
                  className={`rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    camPreset === c.id ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
