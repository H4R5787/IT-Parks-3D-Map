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
import { REAL_IT_PARKS, type VerifiedParkMeta } from '../data/osmParks';
import { getParkTransitData } from '../data/osmParks/railways';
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
import {
  buildTransitCorridors,
  createInitialTrains,
  stepTransitTrains,
  type MapTrain,
  type TransitCorridor,
} from '../utils/mapTransit';

// Resolve MapLibre GL ES worker relative to the app base path so dev, prod, and GitHub Pages subpaths all work
if (typeof window !== 'undefined') {
  const base = import.meta.env.BASE_URL || './';
  const resolved = new URL(`${base.endsWith('/') ? base : `${base}/`}maplibre-gl-worker.mjs`, window.location.href).href;
  maplibregl.setWorkerUrl(resolved);
} else {
  maplibregl.setWorkerUrl('./maplibre-gl-worker.mjs');
}

type RealBasemap = 'satellite' | 'street' | 'light';
type MapCameraPreset = 'aerial3d' | 'top' | 'street' | 'overview' | 'reset';

const ZOOM_OUT_PARK_THRESHOLD = 13.6;

interface RealMap3DParkProps {
  parkMeta: VerifiedParkMeta;
  dataset: OsmParkDataset;
  selectedBuildingId: string | null;
  onSelectBuilding: (building: OsmBuildingProps | null) => void;
  onSelectPark?: (parkId: string) => void;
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
  onSelectPark,
  onOpenBuildingInterior,
  isExpanded = false,
  onToggleExpand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const customLayerRef = useRef<MapBuildingsCustomLayer | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const stationMarkersRef = useRef<maplibregl.Marker[]>([]);
  const parkMarkersRef = useRef<maplibregl.Marker[]>([]);
  const hubMarkersRef = useRef<maplibregl.Marker[]>([]);

  const [basemap, setBasemap] = useState<RealBasemap>('satellite');
  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [facadeMode, setFacadeMode] = useState<MapFacadeMode>('glass');
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [camPreset, setCamPreset] = useState<MapCameraPreset>('aerial3d');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [isZoomedOut, setIsZoomedOut] = useState<boolean>(false);
  const [transitCount, setTransitCount] = useState<number>(0);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [mountKey, setMountKey] = useState<number>(0);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const selectedIdRef = useRef(selectedBuildingId);
  selectedIdRef.current = selectedBuildingId;
  const onSelectRef = useRef(onSelectBuilding);
  onSelectRef.current = onSelectBuilding;
  const onSelectParkRef = useRef(onSelectPark);
  onSelectParkRef.current = onSelectPark;
  const onOpenInteriorRef = useRef(onOpenBuildingInterior);
  onOpenInteriorRef.current = onOpenBuildingInterior;
  const datasetRef = useRef(dataset);
  datasetRef.current = dataset;
  const isZoomedOutRef = useRef(false);

  const simRef = useRef<{
    roads: RoadPath[];
    walks: RoadPath[];
    vehicles: MapVehicle[];
    peds: MapPedestrian[];
    corridors: TransitCorridor[];
    trains: MapTrain[];
    refLat: number;
  }>({ roads: [], walks: [], vehicles: [], peds: [], corridors: [], trains: [], refLat: dataset.center[1] });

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

  const updateLabelLayout = (map: maplibregl.Map) => {
    const zoom = map.getZoom();
    const zOut = zoom < ZOOM_OUT_PARK_THRESHOLD;
    if (zOut !== isZoomedOutRef.current) {
      isZoomedOutRef.current = zOut;
      setIsZoomedOut(zOut);
    }

    if (!zOut) {
      // Campus 3D view: show station badges + non-colliding building labels; hide zoom-out pins & hubs
      parkMarkersRef.current.forEach((m) => {
        m.getElement().style.display = 'none';
      });
      hubMarkersRef.current.forEach((m) => {
        m.getElement().style.display = 'none';
      });
      stationMarkersRef.current.forEach((m) => {
        m.getElement().style.display = '';
      });

      // Screen-space collision avoidance: station badges & active building get top priority
      const occupied: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const pad = 4;
      const boxFor = (m: maplibregl.Marker, estW: number, estH: number, yShift = 0) => {
        const pt = map.project(m.getLngLat());
        return {
          x1: pt.x - estW / 2 - pad,
          x2: pt.x + estW / 2 + pad,
          y1: pt.y - estH - yShift - pad,
          y2: pt.y - yShift + pad,
        };
      };
      const overlaps = (a: { x1: number; y1: number; x2: number; y2: number }) =>
        occupied.some((b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1);

      // Reserve station badge boxes first
      for (const sm of stationMarkersRef.current) {
        const txt = sm.getElement().textContent ?? '';
        occupied.push(boxFor(sm, Math.max(92, txt.length * 6.8 + 18), 22, 24));
      }

      // Reserve active selected building label second
      const activeId = selectedIdRef.current ?? '';
      for (const bm of markersRef.current) {
        const el = bm.getElement();
        el.style.display = '';
        if (el.getAttribute('data-building-id') === activeId) {
          el.classList.remove('is-collided');
          const txt = el.textContent ?? '';
          occupied.push(boxFor(bm, Math.max(66, txt.length * 6.6 + 18), 22, 6));
        }
      }

      // Place remaining building labels without overlapping station badges or higher-priority labels
      for (const bm of markersRef.current) {
        const el = bm.getElement();
        if (el.getAttribute('data-building-id') === activeId) continue;
        const txt = el.textContent ?? '';
        const box = boxFor(bm, Math.max(60, txt.length * 6.3 + 16), 20, 6);
        if (overlaps(box)) {
          el.classList.add('is-collided');
        } else {
          el.classList.remove('is-collided');
          occupied.push(box);
        }
      }
      return;
    }

    // Zoomed-out overview: hide campus labels & station badges
    markersRef.current.forEach((m) => {
      m.getElement().style.display = 'none';
    });
    stationMarkersRef.current.forEach((m) => {
      m.getElement().style.display = 'none';
    });

    // Country / regional zoom (< 8.2): group close metro areas under clean clickable hub pills,
    // while keeping EVERY individual IT park dot clickable & expanding its full name on hover.
    const useHubs = zoom < 8.2;
    const clusteredParkIds = new Set<string>();
    const activeHubKeys = new Set<string>();

    if (useHubs) {
      hubMarkersRef.current.forEach((hm) => {
        const el = hm.getElement();
        const key = el.getAttribute('data-hub-key') ?? '';
        const count = Number(el.getAttribute('data-hub-count') ?? '0');
        const show = count > 1;
        el.style.display = show ? '' : 'none';
        if (show) {
          activeHubKeys.add(key);
          const ids = (el.getAttribute('data-park-ids') ?? '').split(',').filter(Boolean);
          ids.forEach((id) => clusteredParkIds.add(id));
        }
      });
    } else {
      hubMarkersRef.current.forEach((hm) => {
        hm.getElement().style.display = 'none';
      });
    }

    // Track placed label boxes so standalone labels never pile on top of each other either
    const placed: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const pad = 4;
    const checkBox = (m: maplibregl.Marker, w: number, h: number) => {
      const p = map.project(m.getLngLat());
      return { x1: p.x - w / 2 - pad, x2: p.x + w / 2 + pad, y1: p.y - h - pad, y2: p.y + pad };
    };
    const hits = (a: { x1: number; y1: number; x2: number; y2: number }) =>
      placed.some((b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1);

    // Reserve hub pill footprints first
    hubMarkersRef.current.forEach((hm) => {
      const key = hm.getElement().getAttribute('data-hub-key') ?? '';
      if (!activeHubKeys.has(key)) return;
      const txt = hm.getElement().textContent ?? '';
      placed.push(checkBox(hm, Math.max(82, txt.length * 6.8 + 20), 26));
    });

    parkMarkersRef.current.forEach((pm) => {
      const el = pm.getElement();
      const pid = el.getAttribute('data-park-pin') ?? '';
      el.style.display = '';
      if (clusteredParkIds.has(pid)) {
        el.classList.add('is-dot-only');
        return;
      }
      const txt = el.textContent ?? '';
      const box = checkBox(pm, Math.max(84, txt.length * 6.6 + 22), 24);
      if (hits(box)) {
        el.classList.add('is-dot-only');
      } else {
        el.classList.remove('is-dot-only');
        placed.push(box);
      }
    });
  };

  const syncAllParkPins = (map: maplibregl.Map, activeParkId: string) => {
    parkMarkersRef.current.forEach((m) => m.remove());
    parkMarkersRef.current = [];
    hubMarkersRef.current.forEach((m) => m.remove());
    hubMarkersRef.current = [];

    // Group nearby metro hubs for clean non-overlapping country-zoom overview
    const getHubKey = (park: VerifiedParkMeta) => {
      const c = park.city;
      if (c === 'Gurugram' || c === 'Noida' || c === 'New Delhi') return 'Delhi NCR';
      if (c === 'Mumbai' || c === 'Navi Mumbai' || c === 'Thane') return 'Mumbai';
      if (c === 'Chandigarh' || c === 'Mohali') return 'Chandigarh';
      return c;
    };

    const hubMap = new Map<string, VerifiedParkMeta[]>();
    for (const park of REAL_IT_PARKS) {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('data-park-pin', park.id);
      const isCurrent = park.id === activeParkId;
      el.className = `real-map-park-pin${isCurrent ? ' is-current' : ''}`;
      el.title = `${park.name} — ${park.city}, ${park.state}`;
      el.innerHTML = `<span class="pin-dot" style="background:${park.brandColor}"></span><span class="pin-label">${park.shortName}</span>`;
      el.style.display = isZoomedOutRef.current ? '' : 'none';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelectParkRef.current) {
          onSelectParkRef.current(park.id);
        } else {
          map.flyTo({ center: [park.lng, park.lat], zoom: 16.4, pitch: 56, bearing: 18, duration: 750 });
        }
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([park.lng, park.lat])
        .addTo(map);
      parkMarkersRef.current.push(marker);

      const hk = getHubKey(park);
      const arr = hubMap.get(hk) ?? [];
      arr.push(park);
      hubMap.set(hk, arr);
    }

    // Create clickable city hub pills for metro areas with >= 2 IT parks
    hubMap.forEach((parks, hubName) => {
      if (parks.length < 2) return;
      const avgLng = parks.reduce((s, p) => s + p.lng, 0) / parks.length;
      const avgLat = parks.reduce((s, p) => s + p.lat, 0) / parks.length;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'real-map-city-hub';
      el.setAttribute('data-hub-key', hubName);
      el.setAttribute('data-hub-count', String(parks.length));
      el.setAttribute('data-park-ids', parks.map((p) => p.id).join(','));
      el.title = `Zoom in to view all ${parks.length} IT parks in ${hubName}`;
      el.innerHTML = `<span>${hubName}</span><span class="hub-count">${parks.length}</span>`;
      el.style.display = 'none';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const lngs = parks.map((p) => p.lng);
        const lats = parks.map((p) => p.lat);
        const bounds = new maplibregl.LngLatBounds(
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)]
        );
        map.fitBounds(bounds, { padding: { top: 96, bottom: 108, left: 72, right: 72 }, maxZoom: 11.8, duration: 700 });
      });
      // Slight nudge for Bengaluru vs Chennai so labels stay distinct even at country zoom
      const offset: [number, number] =
        hubName === 'Bengaluru'
          ? [-22, 6]
          : hubName === 'Chennai'
          ? [24, -8]
          : hubName === 'Mumbai'
          ? [-18, -6]
          : hubName === 'Pune'
          ? [22, 12]
          : [0, -10];
      const marker = new maplibregl.Marker({ element: el, anchor: 'center', offset })
        .setLngLat([avgLng, avgLat])
        .addTo(map);
      hubMarkersRef.current.push(marker);
    });
  };

  const syncLabels = (map: maplibregl.Map, ds: OsmParkDataset) => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    stationMarkersRef.current.forEach((m) => m.remove());
    stationMarkersRef.current = [];

    const transit = getParkTransitData(ds.id);
    const stations = transit.stations.slice(0, 5);

    const isDuplicateStationBuilding = (name: string, cx: number, cy: number) => {
      const low = name.toLowerCase();
      if (!low.includes('metro') && !low.includes('station')) return false;
      return stations.some((st) => Math.hypot((st.lon - cx) * 111000, (st.lat - cy) * 111000) < 140);
    };

    const coreBuildings = ds.buildings.features.filter(
      (f) => f.properties.isCore && f.properties.name && !isDuplicateStationBuilding(f.properties.name, f.properties.cx, f.properties.cy)
    );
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

    // Add real OpenStreetMap Metro & Railway station badges raised cleanly above the viaduct
    for (const st of stations) {
      const el = document.createElement('div');
      el.className = `real-map-station-label${st.kind === 'rail' ? ' is-rail' : ''}`;
      el.innerHTML = `<span class="st-mode">${st.kind === 'rail' ? 'RAIL' : 'METRO'}</span><span>${st.name}</span>`;
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -30] })
        .setLngLat([st.lon, st.lat])
        .addTo(map);
      stationMarkersRef.current.push(marker);
    }

    syncAllParkPins(map, ds.id);
    updateLabelLayout(map);
  };

  const resetTrafficForDataset = (ds: OsmParkDataset) => {
    const refLat = ds.center[1];
    const roads = buildRoadPaths(ds.roads.features, refLat, 40).sort((a, b) => b.totalM - a.totalM);
    const walks = buildRoadPaths(ds.walkways.features, refLat, 20).sort((a, b) => b.totalM - a.totalM);
    const { vehicles, pedestrians } = createInitialMapTraffic(roads, walks, refLat, 92, 120, 108);
    const transit = getParkTransitData(ds.id);
    const corridors = buildTransitCorridors(transit, ds.center[0], ds.center[1], 950);
    const trains = createInitialTrains(corridors, refLat);
    setTransitCount(corridors.length);
    simRef.current = { roads, walks, vehicles, peds: pedestrians, corridors, trains, refLat };
  };

  // Mount MapLibre GL once (or remount on manual restore)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setContextLost(false);

    resetTrafficForDataset(datasetRef.current);

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: createStyle('satellite', datasetRef.current),
        center: datasetRef.current.center,
        zoom: datasetRef.current.zoom,
        pitch: datasetRef.current.pitch,
        bearing: datasetRef.current.bearing,
        maxPitch: 76,
        attributionControl: { compact: true },
      });
    } catch {
      setContextLost(true);
      return;
    }

    const canvasEl = map.getCanvas();
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', onLost);
    canvasEl.addEventListener('webglcontextrestored', onRestored);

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
      customLayerRef.current?.updateTrains(simRef.current.trains);
    };

    map.on('zoom', () => {
      updateLabelLayout(map);
    });
    map.on('moveend', () => {
      updateLabelLayout(map);
    });

    map.on('load', () => {
      const bLayer = new MapBuildingsCustomLayer(datasetRef.current, lighting, facadeMode);
      bLayer.setTransitCorridors(simRef.current.corridors);
      customLayerRef.current = bLayer;
      map.addLayer(bLayer);
      bindInteractions();
      syncLabels(map, datasetRef.current);
      applySelectionPaint(map, selectedIdRef.current);
      applyLightingToMap(map, lighting);
      pushTrafficSources();
    });

    // Smooth live movement loop (realistic 3D cars, taxis, buses, bikes, walking humans & metro/rail trains)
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
        stepTransitTrains(
          simRef.current.trains,
          simRef.current.corridors,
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
      stationMarkersRef.current.forEach((m) => m.remove());
      stationMarkersRef.current = [];
      parkMarkersRef.current.forEach((m) => m.remove());
      parkMarkersRef.current = [];
      hubMarkersRef.current.forEach((m) => m.remove());
      hubMarkersRef.current = [];
      canvasEl.removeEventListener('webglcontextlost', onLost);
      canvasEl.removeEventListener('webglcontextrestored', onRestored);
      customLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mountKey]);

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
      customLayerRef.current?.setTransitCorridors(simRef.current.corridors);
      customLayerRef.current?.updateActors(simRef.current.vehicles, simRef.current.peds);
      customLayerRef.current?.updateTrains(simRef.current.trains);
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
    updateLabelLayout(map);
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
    } else if (preset === 'overview') {
      map.flyTo({
        center: [79.0, 20.9],
        zoom: 4.1,
        pitch: 0,
        bearing: 0,
        padding: { top: 52, bottom: 116, left: 20, right: 20 },
        duration: 700,
      });
    } else if (preset === 'reset' || preset === 'aerial3d') {
      map.flyTo({ center: dataset.center, zoom: dataset.zoom, pitch: dataset.pitch, bearing: dataset.bearing, duration: 550 });
    }
  };

  const useDarkHud = basemap === 'satellite' || lighting === 'night';
  const namedCount = dataset.buildings.features.filter((f) => f.properties.isCore).length;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-950 select-none"
      data-testid="real-map-3d-park"
      data-park={dataset.id}
      data-basemap={basemap}
      data-lighting={lighting}
    >
      <div ref={containerRef} className="h-full w-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/92 p-6 text-center text-white backdrop-blur-sm">
          <div className="max-w-xs space-y-3">
            <p className="text-sm font-semibold tracking-tight">Satellite 3D map paused</p>
            <p className="text-xs leading-relaxed text-slate-300">
              Your browser paused the map graphics context while rendering multiple 3D views. Click below to restore it.
            </p>
            <button
              type="button"
              onClick={() => setMountKey((k) => k + 1)}
              className="inline-flex h-8 items-center justify-center rounded-md bg-sky-500 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
            >
              Restore 3D map
            </button>
          </div>
        </div>
      )}

      {/* Collision-Free Responsive Top Spatial HUD Row */}
      <div className="pointer-events-none absolute inset-x-3 top-3 sm:inset-x-4 sm:top-4 z-10 flex flex-col items-start gap-2 sm:flex-row sm:items-start sm:justify-between">
        {/* Top-Left Frosted Spatial Title Plate */}
        <div
          className={`pointer-events-none w-full max-w-full sm:w-auto sm:max-w-[min(360px,52%)] rounded-xl border px-3.5 py-2.5 backdrop-blur-md shadow-xl transition-colors duration-200 ${
            useDarkHud
              ? 'border-white/14 bg-slate-950/76 text-white'
              : 'border-slate-900/10 bg-white/90 text-slate-900'
          }`}
        >
          <p className={`truncate text-[10.5px] font-medium tracking-[0.02em] ${useDarkHud ? 'text-slate-300/90' : 'text-slate-500'}`}>
            {isZoomedOut
              ? `India · ${new Set(REAL_IT_PARKS.map((p) => p.state)).size} states & union territories`
              : `${parkMeta.city} · ${parkMeta.state}`}
          </p>
          <h2 className="mt-0.5 truncate text-[14.5px] font-semibold leading-tight tracking-tight whitespace-nowrap">
            {isZoomedOut ? `All ${REAL_IT_PARKS.length} IT Park Locations` : parkMeta.shortName}
          </h2>
          <p className={`mt-1 truncate text-[11px] tabular-nums ${useDarkHud ? 'text-slate-300' : 'text-slate-600'}`}>
            {isZoomedOut
              ? 'Click any city hub to zoom in, or select a park pin'
              : `${dataset.buildings.features.length} buildings · ${namedCount} named · ${dataset.roads.features.length} roads${transitCount > 0 ? ' · Transit' : ''}`}
          </p>
        </div>

        {/* Top-Right Frosted Basemap Switcher & Expand */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <div
            className={`flex items-center gap-0.5 rounded-lg border p-1 backdrop-blur-md shadow-xl transition-colors duration-200 ${
              useDarkHud
                ? 'border-white/14 bg-slate-950/76'
                : 'border-slate-900/10 bg-white/90'
            }`}
            role="group"
            aria-label="Map imagery layer"
          >
            <Layers
              className={`mx-1.5 hidden h-3.5 w-3.5 sm:block ${useDarkHud ? 'text-slate-400' : 'text-slate-500'}`}
              aria-hidden="true"
            />
            {(['satellite', 'street', 'light'] as RealBasemap[]).map((bm) => (
              <button
                key={bm}
                type="button"
                onClick={() => setBasemap(bm)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  basemap === bm
                    ? useDarkHud
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'bg-slate-900 text-white shadow-sm'
                    : useDarkHud
                    ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                    : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900'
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
              className={`inline-flex h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium backdrop-blur-md shadow-xl transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                useDarkHud
                  ? 'border-white/14 bg-slate-950/76 text-slate-100 hover:bg-slate-900/90'
                  : 'border-slate-900/10 bg-white/90 text-slate-800 hover:bg-white'
              }`}
            >
              {isExpanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
              <span className="hidden md:inline">{isExpanded ? 'Exit' : 'Expand'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Cohesive Single-Row Obsidian Frosted Studio Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((p) => !p)}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-md border border-white/12 bg-slate-950/72 px-2.5 py-0.5 text-[10.5px] font-medium text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-900 hover:text-white cursor-pointer"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" /> Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" /> Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div className="no-scrollbar pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl border border-white/14 bg-slate-950/82 px-2 py-1.5 text-slate-100 shadow-2xl backdrop-blur-md">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause traffic and people' : 'Resume traffic and people'}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                playing
                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  : 'bg-white/12 text-white hover:bg-white/20'
              }`}
            >
              {playing ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
              {playing ? 'Pause' : 'Play'}
            </button>

            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Traffic speed">
              {[0.5, 1, 2].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded-md px-1.5 py-1 font-mono-tabular text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    speed === s ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Building interior visibility">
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
                  className={`rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    facadeMode === m.id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Lighting mood">
              {(
                [
                  { id: 'daylight', label: 'Day', Icon: Sun },
                  { id: 'golden', label: 'Golden', Icon: Sunset },
                  { id: 'night', label: 'Night', Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLighting(id)}
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    lighting === id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" /> {label}
                </button>
              ))}
            </div>

            <span className="h-3.5 w-px shrink-0 bg-white/14" aria-hidden="true" />

            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white/6 p-0.5" role="group" aria-label="Map angle">
              {(
                [
                  { id: 'aerial3d', label: '3D' },
                  { id: 'top', label: 'Top view' },
                  { id: 'street', label: 'Street' },
                  { id: 'overview', label: 'All Parks' },
                  { id: 'reset', label: 'Reset' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCamPreset(c.id)}
                  className={`rounded-md px-1.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    camPreset === c.id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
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
