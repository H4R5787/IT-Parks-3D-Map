import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import {
  ArrowRight,
  Building2,
  MapPin,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Car,
  Footprints,
  X,
} from 'lucide-react';
import { getCachedParkDataset, loadParkDataset } from '../../data/osmParks';
import type { OsmParkDataset } from '../../types/osmPark';
import { formatLpa, formatSignedPct } from '../../utils/careerGame';
import {
  computeJourneyMetrics,
  evaluateJourneyFrame,
  resolveBuildingWalkSegment,
  type JourneyAct,
  type JourneyEndpoints,
} from '../../utils/switchJourney';

// Match relative worker URL convention for dev, prod, and GitHub Pages subpaths
if (typeof window !== 'undefined') {
  const base = import.meta.env.BASE_URL || './';
  const resolved = new URL(
    `${base.endsWith('/') ? base : `${base}/`}maplibre-gl-worker.mjs`,
    window.location.href
  ).href;
  maplibregl.setWorkerUrl(resolved);
} else {
  maplibregl.setWorkerUrl('./maplibre-gl-worker.mjs');
}

interface SwitchJourneyMapProps {
  journey: JourneyEndpoints;
  onClose: () => void;
  onExploreNewPark: (parkId: string) => void;
}

const TOTAL_DURATION_MS = 18000;

function setMarkerInnerVisible(
  ref: React.MutableRefObject<maplibregl.Marker | null>,
  visible: boolean
): void {
  const inner = ref.current?.getElement().querySelector('.marker-inner') as HTMLElement | null;
  if (inner) inner.style.display = visible ? 'flex' : 'none';
}

function createPinEl(label: string, sublabel: string, tone: 'origin' | 'dest'): HTMLElement {
  const el = document.createElement('div');
  const dotBg = tone === 'dest' ? '#10b981' : '#f59e0b';
  el.className = 'pointer-events-none select-none';
  el.innerHTML = `
    <div class="marker-inner" style="display:flex;flex-direction:column;align-items:center;">
      <div style="
        background:rgba(15,23,42,0.94);
        color:#f8fafc;
        border:1.5px solid ${dotBg};
        border-radius:8px;
        padding:4px 9px;
        font-family:'Plus Jakarta Sans',sans-serif;
        font-size:11.5px;
        font-weight:700;
        white-space:nowrap;
        box-shadow:0 8px 22px rgba(0,0,0,0.5);
        display:flex;
        align-items:center;
        gap:5px;
      ">
        <span style="width:7px;height:7px;border-radius:999px;background:${dotBg};display:inline-block;"></span>
        <span>${label}</span>
      </div>
      <div style="
        margin-top:2px;
        background:rgba(255,255,255,0.95);
        color:#0f172a;
        border-radius:4px;
        padding:1px 6px;
        font-family:'JetBrains Mono',monospace;
        font-size:9.5px;
        font-weight:600;
        white-space:nowrap;
        box-shadow:0 2px 8px rgba(0,0,0,0.3);
      ">${sublabel}</div>
      <div style="width:2px;height:20px;background:linear-gradient(to bottom, ${dotBg}, ${dotBg}44);"></div>
      <div style="width:8px;height:8px;border-radius:999px;background:${dotBg};border:2px solid #fff;"></div>
    </div>
  `;
  return el;
}

function createDoorwayEl(kind: 'exit' | 'enter'): HTMLElement {
  const isExit = kind === 'exit';
  const color = isExit ? '#f59e0b' : '#10b981';
  const label = isExit ? 'EXIT DOOR' : 'ENTRANCE';
  const el = document.createElement('div');
  el.className = 'pointer-events-none select-none';
  el.style.zIndex = '25';
  el.innerHTML = `
    <div class="marker-inner" style="display:none;flex-direction:column;align-items:center;position:relative;">
      <div class="door-frame" style="
        width:26px;
        height:30px;
        border-radius:6px 6px 2px 2px;
        background:rgba(15,23,42,0.94);
        border:2px solid ${color};
        box-shadow:0 0 16px ${color}aa;
        display:flex;
        align-items:center;
        justify-content:center;
        transition:box-shadow 180ms ease;
      ">
        <div class="door-glow" style="
          width:14px;
          height:22px;
          border-radius:3px 3px 0 0;
          background:${color};
          opacity:0.45;
          transition:opacity 180ms ease;
        "></div>
      </div>
      <div style="
        position:absolute;
        top:100%;
        left:50%;
        transform:translateX(-50%);
        margin-top:6px;
        background:${color};
        color:#0f172a;
        border-radius:4px;
        padding:1.5px 6px;
        font-family:'JetBrains Mono',monospace;
        font-size:8.5px;
        font-weight:800;
        letter-spacing:0.06em;
        white-space:nowrap;
        box-shadow:0 3px 10px rgba(0,0,0,0.55);
      ">${label}</div>
    </div>
  `;
  return el;
}

function createBoyMarkerEl(): {
  root: HTMLElement;
  speechEl: HTMLElement;
  actorEl: HTMLElement;
} {
  const root = document.createElement('div');
  root.className = 'pointer-events-none select-none';
  root.style.zIndex = '40';

  const speechEl = document.createElement('div');
  speechEl.style.cssText = [
    'margin-bottom:10px',
    'background:rgba(255,255,255,0.96)',
    'color:#0f172a',
    'border:1px solid rgba(15,23,42,0.16)',
    'border-radius:999px',
    'padding:3px 10px',
    'font-family:"Plus Jakarta Sans",sans-serif',
    'font-size:11px',
    'font-weight:700',
    'white-space:nowrap',
    'box-shadow:0 8px 20px rgba(15,23,42,0.28)',
    'text-align:center',
  ].join(';');

  const actorEl = document.createElement('div');
  actorEl.style.cssText = 'display:flex;align-items:center;justify-content:center;';

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'display:flex;flex-direction:column;align-items:center;transform:translateY(-22px);';
  wrapper.appendChild(speechEl);
  wrapper.appendChild(actorEl);
  root.appendChild(wrapper);

  return { root, speechEl, actorEl };
}

function renderAvatarSvg(mode: 'walk-out' | 'drive' | 'fly' | 'walk-in'): string {
  if (mode === 'fly') {
    return `
      <div class="journey-float" style="position:relative;width:54px;height:54px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:2px;border-radius:999px;background:rgba(14,165,233,0.28);border:2px solid #38bdf8;box-shadow:0 0 22px rgba(56,189,248,0.6);"></div>
        <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
          <path d="M24 6c2.2 0 3.5 1.8 3.5 4.2v10.2l13.2 8.2c.8.5 1.3 1.3 1.3 2.2v1.6L27.5 27v8.5l4.4 3.2V42l-7.9-2.2L16.1 42v-3.3l4.4-3.2V27L6 32.4v-1.6c0-.9.5-1.7 1.3-2.2l13.2-8.2V10.2C20.5 7.8 21.8 6 24 6Z" fill="#0f172a" stroke="#f8fafc" stroke-width="1.6" stroke-linejoin="round"/>
          <circle cx="24" cy="18" r="5" fill="#38bdf8" stroke="#fff" stroke-width="1.5"/>
          <circle cx="24" cy="17.2" r="2.1" fill="#fde68a"/>
        </svg>
      </div>
    `;
  }

  if (mode === 'drive') {
    return `
      <div class="journey-bounce" style="position:relative;width:52px;height:40px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;bottom:2px;width:44px;height:10px;border-radius:999px;background:rgba(15,23,42,0.38);filter:blur(2px);"></div>
        <svg viewBox="0 0 60 40" width="52" height="36" aria-hidden="true">
          <rect x="6" y="16" width="48" height="14" rx="5" fill="#0284c7" stroke="#ffffff" stroke-width="2"/>
          <path d="M15 16l5-9h20l6 9z" fill="#0f172a" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
          <rect x="22" y="9" width="16" height="6" rx="2" fill="#bae6fd"/>
          <circle cx="30" cy="12" r="3" fill="#fde68a"/>
          <circle cx="17" cy="30" r="5.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="2"/>
          <circle cx="43" cy="30" r="5.5" fill="#0f172a" stroke="#e2e8f0" stroke-width="2"/>
          <rect x="49" y="19" width="4" height="4" rx="1" fill="#fef08a"/>
        </svg>
      </div>
    `;
  }

  // Crisp, lovable Software Engineer Boy carrying laptop backpack!
  const accentShirt = mode === 'walk-in' ? '#10b981' : '#0284c7';
  const badgeRing = mode === 'walk-in' ? 'rgba(16,185,129,0.4)' : 'rgba(14,165,233,0.35)';
  return `
    <div style="position:relative;width:48px;height:58px;display:flex;align-items:flex-end;justify-content:center;">
      <div class="journey-pulse-ring" style="position:absolute;bottom:0;width:30px;height:12px;border-radius:999px;background:${badgeRing};"></div>
      <div class="journey-walk" style="position:relative;z-index:2;">
        <svg viewBox="0 0 48 58" width="44" height="54" aria-hidden="true">
          <!-- Laptop Backpack -->
          <rect x="8" y="21" width="11" height="17" rx="4" fill="#1e293b" stroke="#f8fafc" stroke-width="1.5"/>
          <rect x="10.5" y="25" width="6" height="4" rx="1" fill="#38bdf8"/>
          <!-- Walking Legs -->
          <path class="journey-leg-a" d="M21 38 L16 52" stroke="#0f172a" stroke-width="4.8" stroke-linecap="round"/>
          <path class="journey-leg-b" d="M27 38 L33 51" stroke="#0f172a" stroke-width="4.8" stroke-linecap="round"/>
          <!-- Shoes -->
          <circle cx="15" cy="53" r="3" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
          <circle cx="34" cy="52" r="3" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>
          <!-- Torso (collared shirt) -->
          <rect x="15" y="20" width="18" height="20" rx="6" fill="${accentShirt}" stroke="#ffffff" stroke-width="2"/>
          <!-- ID Lanyard -->
          <path d="M21 21 L24 29 L27 21" fill="none" stroke="#f8fafc" stroke-width="1.5"/>
          <rect x="22" y="28.5" width="4" height="5" rx="0.8" fill="#fef08a" stroke="#0f172a" stroke-width="0.6"/>
          <!-- Head -->
          <circle cx="24" cy="12" r="8.2" fill="#fed7aa" stroke="#0f172a" stroke-width="1.6"/>
          <!-- Hair -->
          <path d="M16 11.5C16.2 6.2 20 3.8 24.4 3.8c4.4 0 7.6 2.6 7.8 7.4-2.2-1.8-4.8-2.6-8-2.6-3.2 0-5.8.8-8.2 2.9Z" fill="#0f172a"/>
          <!-- Eyes & Smile -->
          <circle cx="21.5" cy="12.5" r="1.2" fill="#0f172a"/>
          <circle cx="26.8" cy="12.5" r="1.2" fill="#0f172a"/>
          <path d="M21.5 15.8c1.4 1.4 3.6 1.4 5 0" fill="none" stroke="#0f172a" stroke-width="1.2" stroke-linecap="round"/>
          <!-- Waving Hand / Briefcase Arm -->
          <path d="M33 24 L40 20" stroke="${accentShirt}" stroke-width="4.2" stroke-linecap="round"/>
          <circle cx="40.5" cy="19.5" r="2.6" fill="#fed7aa" stroke="#0f172a" stroke-width="1.1"/>
        </svg>
      </div>
    </div>
  `;
}

function emptyFeatureCollection() {
  return { type: 'FeatureCollection' as const, features: [] };
}

export const SwitchJourneyMap: React.FC<SwitchJourneyMapProps> = ({
  journey,
  onClose,
  onExploreNewPark,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const originPinRef = useRef<maplibregl.Marker | null>(null);
  const destPinRef = useRef<maplibregl.Marker | null>(null);
  const exitDoorRef = useRef<maplibregl.Marker | null>(null);
  const enterDoorRef = useRef<maplibregl.Marker | null>(null);
  const boyMarkerRef = useRef<maplibregl.Marker | null>(null);
  const boyUiRef = useRef<{ speechEl: HTMLElement; actorEl: HTMLElement } | null>(null);
  const lastAvatarModeRef = useRef<string>('');
  const lastActRef = useRef<JourneyAct | null>(null);
  const lastFramedExitIdRef = useRef<string | null>(null);
  const lastFramedEnterIdRef = useRef<string | null>(null);

  const [originDataset, setOriginDataset] = useState<OsmParkDataset | null>(() =>
    getCachedParkDataset(journey.fromParkId)
  );
  const [destDataset, setDestDataset] = useState<OsmParkDataset | null>(() =>
    getCachedParkDataset(journey.toParkId)
  );
  const [mapReady, setMapReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [contextLost, setContextLost] = useState(false);

  const metrics = useMemo(() => computeJourneyMetrics(journey), [journey]);

  const exitWalk = useMemo(
    () =>
      resolveBuildingWalkSegment(
        originDataset,
        journey.fromLngLat,
        journey.fromCompany,
        journey.fromParkName,
        'exit'
      ),
    [originDataset, journey.fromLngLat, journey.fromCompany, journey.fromParkName]
  );

  const enterWalk = useMemo(
    () =>
      resolveBuildingWalkSegment(
        destDataset,
        journey.toLngLat,
        journey.toCompany,
        journey.toParkName,
        'enter'
      ),
    [destDataset, journey.toLngLat, journey.toCompany, journey.toParkName]
  );

  const frame = useMemo(
    () => evaluateJourneyFrame(progress, journey, metrics, exitWalk, enterWalk),
    [progress, journey, metrics, exitWalk, enterWalk]
  );

  // Load real OSM 3D building footprints for BOTH origin & destination IT parks
  useEffect(() => {
    let cancelled = false;
    loadParkDataset(journey.fromParkId)
      .then((ds) => {
        if (!cancelled) setOriginDataset(ds);
      })
      .catch(() => {});
    loadParkDataset(journey.toParkId)
      .then((ds) => {
        if (!cancelled) setDestDataset(ds);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [journey.fromParkId, journey.toParkId]);

  // Initialize MapLibre GL map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = new maplibregl.Map({
      container: el,
      style: {
        version: 8,
        sources: {
          satellite: {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: 'Tiles &copy; Esri · Buildings &copy; OpenStreetMap',
          },
          'origin-blds': { type: 'geojson', data: emptyFeatureCollection() },
          'dest-blds': { type: 'geojson', data: emptyFeatureCollection() },
          'route-arc': {
            type: 'geojson',
            data: {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: metrics.arcCoords },
            },
          },
          'walk-paths': {
            type: 'geojson',
            data: emptyFeatureCollection(),
          },
        },
        layers: [
          {
            id: 'satellite-base',
            type: 'raster',
            source: 'satellite',
          },
          {
            id: 'origin-blds-3d',
            type: 'fill-extrusion',
            source: 'origin-blds',
            paint: {
              'fill-extrusion-color': ['case', ['boolean', ['get', 'isTarget'], false], '#f59e0b', '#cbd5e1'],
              'fill-extrusion-height': ['coalesce', ['get', 'height'], 24],
              'fill-extrusion-base': ['coalesce', ['get', 'base'], 0],
              'fill-extrusion-opacity': 0.88,
            },
          },
          {
            id: 'dest-blds-3d',
            type: 'fill-extrusion',
            source: 'dest-blds',
            paint: {
              'fill-extrusion-color': ['case', ['boolean', ['get', 'isTarget'], false], '#10b981', '#e2e8f0'],
              'fill-extrusion-height': ['coalesce', ['get', 'height'], 24],
              'fill-extrusion-base': ['coalesce', ['get', 'base'], 0],
              'fill-extrusion-opacity': 0.9,
            },
          },
          {
            id: 'route-arc-glow',
            type: 'line',
            source: 'route-arc',
            paint: {
              'line-color': metrics.mode === 'flight' ? '#38bdf8' : '#0ea5e9',
              'line-width': 7,
              'line-opacity': 0.28,
            },
          },
          {
            id: 'route-arc-line',
            type: 'line',
            source: 'route-arc',
            paint: {
              'line-color': metrics.mode === 'flight' ? '#f8fafc' : '#38bdf8',
              'line-width': 3,
              'line-dasharray': metrics.mode === 'flight' ? [2, 1.5] : [1, 0],
            },
          },
          {
            id: 'walk-paths-bg',
            type: 'line',
            source: 'walk-paths',
            paint: {
              'line-color': '#0f172a',
              'line-width': 11,
              'line-opacity': 0.55,
            },
            layout: { 'line-cap': 'round', 'line-join': 'round' },
          },
          {
            id: 'walk-paths-line',
            type: 'line',
            source: 'walk-paths',
            paint: {
              'line-color': ['get', 'color'],
              'line-width': 4,
              'line-dasharray': [1.6, 1.2],
            },
            layout: { 'line-cap': 'round', 'line-join': 'round' },
          },
        ],
      },
      center: [
        (exitWalk.doorLngLat[0] + exitWalk.gateLngLat[0]) / 2,
        (exitWalk.doorLngLat[1] + exitWalk.gateLngLat[1]) / 2,
      ],
      zoom: 17.35,
      pitch: 48,
      bearing: 0,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    const canvas = map.getCanvas();
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    map.on('load', () => {
      // Rooftop building label pins (elevated above north half so boy on south footpath never collides!)
      const originPin = new maplibregl.Marker({
        element: createPinEl(
          `OUT · ${journey.fromCompany}`,
          `${journey.fromParkName}, ${journey.fromCity}`,
          'origin'
        ),
        anchor: 'bottom',
        offset: [0, -34],
      })
        .setLngLat(exitWalk.roofAnchorLngLat)
        .addTo(map);
      originPinRef.current = originPin;

      const destPin = new maplibregl.Marker({
        element: createPinEl(
          `NEW · ${journey.toCompany}`,
          `${journey.toParkName}, ${journey.toCity}`,
          'dest'
        ),
        anchor: 'bottom',
        offset: [0, -34],
      })
        .setLngLat(enterWalk.roofAnchorLngLat)
        .addTo(map);
      destPinRef.current = destPin;

      // Ground-level glowing doorway markers right outside each building front facade
      exitDoorRef.current = new maplibregl.Marker({
        element: createDoorwayEl('exit'),
        anchor: 'bottom',
      })
        .setLngLat(exitWalk.insideDoorLngLat)
        .addTo(map);

      enterDoorRef.current = new maplibregl.Marker({
        element: createDoorwayEl('enter'),
        anchor: 'bottom',
      })
        .setLngLat(enterWalk.insideDoorLngLat)
        .addTo(map);

      // Animated Boy Marker
      const boyUi = createBoyMarkerEl();
      boyUiRef.current = { speechEl: boyUi.speechEl, actorEl: boyUi.actorEl };
      boyUi.actorEl.innerHTML = renderAvatarSvg('walk-out');
      lastAvatarModeRef.current = 'walk-out';

      const boyMarker = new maplibregl.Marker({ element: boyUi.root, anchor: 'bottom' })
        .setLngLat(exitWalk.doorLngLat)
        .addTo(map);
      boyMarkerRef.current = boyMarker;

      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      originPinRef.current = null;
      destPinRef.current = null;
      exitDoorRef.current = null;
      enterDoorRef.current = null;
      boyMarkerRef.current = null;
      boyUiRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [journey.fromParkId, journey.toParkId]);

  // Push loaded 3D building footprints & walking paths into MapLibre sources
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const decorate = (ds: OsmParkDataset | null, targetId: string | null) => {
      if (!ds) return emptyFeatureCollection();
      return {
        type: 'FeatureCollection' as const,
        features: ds.buildings.features.map((f) => ({
          ...f,
          properties: {
            ...f.properties,
            isTarget: f.properties.id === targetId,
          },
        })),
      };
    };

    const origSrc = map.getSource('origin-blds') as maplibregl.GeoJSONSource | undefined;
    if (origSrc) origSrc.setData(decorate(originDataset, exitWalk.buildingId));

    const destSrc = map.getSource('dest-blds') as maplibregl.GeoJSONSource | undefined;
    if (destSrc) destSrc.setData(decorate(destDataset, enterWalk.buildingId));

    // Keep rooftop pins on northern roof & doorways strictly on exterior south facade once OSM loads
    originPinRef.current?.setLngLat(exitWalk.roofAnchorLngLat);
    destPinRef.current?.setLngLat(enterWalk.roofAnchorLngLat);
    exitDoorRef.current?.setLngLat(exitWalk.insideDoorLngLat);
    enterDoorRef.current?.setLngLat(enterWalk.insideDoorLngLat);

    const walkSrc = map.getSource('walk-paths') as maplibregl.GeoJSONSource | undefined;
    if (walkSrc) {
      walkSrc.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { color: '#f59e0b' },
            geometry: {
              type: 'LineString',
              coordinates: [exitWalk.insideDoorLngLat, exitWalk.doorLngLat, exitWalk.gateLngLat],
            },
          },
          {
            type: 'Feature',
            properties: { color: '#10b981' },
            geometry: {
              type: 'LineString',
              coordinates: [enterWalk.gateLngLat, enterWalk.doorLngLat, enterWalk.insideDoorLngLat],
            },
          },
        ],
      });
    }

    // Re-frame camera once real OSM building geometry resolves while user is viewing that act
    if (lastActRef.current === 'exit' && exitWalk.buildingId && lastFramedExitIdRef.current !== exitWalk.buildingId) {
      lastFramedExitIdRef.current = exitWalk.buildingId;
      map.flyTo({
        center: [
          (exitWalk.roofAnchorLngLat[0] + exitWalk.gateLngLat[0]) / 2,
          (exitWalk.roofAnchorLngLat[1] + exitWalk.gateLngLat[1]) / 2,
        ],
        zoom: 17.35,
        pitch: 46,
        bearing: 0,
        duration: 800,
      });
    } else if (
      lastActRef.current === 'enter' &&
      enterWalk.buildingId &&
      lastFramedEnterIdRef.current !== enterWalk.buildingId
    ) {
      lastFramedEnterIdRef.current = enterWalk.buildingId;
      map.flyTo({
        center: [
          (enterWalk.roofAnchorLngLat[0] + enterWalk.gateLngLat[0]) / 2,
          (enterWalk.roofAnchorLngLat[1] + enterWalk.gateLngLat[1]) / 2,
        ],
        zoom: 17.35,
        pitch: 46,
        bearing: 0,
        duration: 800,
      });
    }
  }, [mapReady, originDataset, destDataset, exitWalk, enterWalk]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying || !mapReady) return;
    let rafId = 0;
    let prevTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(100, now - prevTs);
      prevTs = now;
      setProgress((prev) => {
        const next = prev + (dt * speed) / TOTAL_DURATION_MS;
        if (next >= 1) {
          setIsPlaying(false);
          return 1;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, mapReady]);

  // Update animated boy marker position, speech bubble, avatar mode, & act-based camera choreography
  useEffect(() => {
    const map = mapRef.current;
    const boy = boyMarkerRef.current;
    const ui = boyUiRef.current;
    if (!map || !boy || !ui || !mapReady) return;

    boy.setLngLat(frame.position);
    ui.speechEl.textContent = frame.speech;
    if (lastAvatarModeRef.current !== frame.avatarMode) {
      ui.actorEl.innerHTML = renderAvatarSvg(frame.avatarMode);
      lastAvatarModeRef.current = frame.avatarMode;
    }
    // Scale & fade boy when literally emerging out of / stepping into building doorway!
    ui.actorEl.style.transformOrigin = 'bottom center';
    ui.actorEl.style.transform = `scale(${frame.avatarScale.toFixed(2)})`;
    ui.actorEl.style.opacity = frame.avatarOpacity.toFixed(2);
    ui.actorEl.style.transition = 'transform 120ms linear, opacity 120ms linear';

    if (frame.avatarMode === 'fly') {
      const planeSvg = ui.actorEl.querySelector('svg');
      if (planeSvg) {
        (planeSvg as SVGSVGElement).style.transform = `rotate(${Math.round(frame.headingDeg)}deg)`;
      }
    }

    // Highlight glowing doorway portal when opening/entering
    const exitOpen = frame.doorState === 'exit-open';
    const enterOpen = frame.doorState === 'enter-open' || frame.doorState === 'inside';
    const exitGlow = exitDoorRef.current?.getElement().querySelector('.door-glow') as HTMLElement | null;
    if (exitGlow) exitGlow.style.opacity = exitOpen ? '1' : '0.35';
    const exitFrame = exitDoorRef.current?.getElement().querySelector('.door-frame') as HTMLElement | null;
    if (exitFrame) {
      exitFrame.style.boxShadow = exitOpen
        ? '0 0 26px rgba(245,158,11,0.95)'
        : '0 0 12px rgba(245,158,11,0.5)';
    }
    const enterGlow = enterDoorRef.current?.getElement().querySelector('.door-glow') as HTMLElement | null;
    if (enterGlow) enterGlow.style.opacity = enterOpen ? '1' : '0.35';
    const enterFrame = enterDoorRef.current?.getElement().querySelector('.door-frame') as HTMLElement | null;
    if (enterFrame) {
      enterFrame.style.boxShadow = enterOpen
        ? '0 0 26px rgba(16,185,129,0.95)'
        : '0 0 12px rgba(16,185,129,0.5)';
    }

    // Always sync marker inner visibility (independent of MapLibre's outer element opacity/transform!)
    setMarkerInnerVisible(exitDoorRef, frame.act === 'exit');
    setMarkerInnerVisible(enterDoorRef, frame.act === 'enter');
    setMarkerInnerVisible(originPinRef, frame.act !== 'enter');
    setMarkerInnerVisible(destPinRef, frame.act !== 'exit');

    if (lastActRef.current !== frame.act) {
      lastActRef.current = frame.act;
      // Hide long cross-country arc line during building close-ups so rooftops stay crisp
      const showArc = frame.act === 'travel';
      if (map.getLayer('route-arc-line')) {
        map.setPaintProperty('route-arc-line', 'line-opacity', showArc ? 1 : 0.1);
      }
      if (map.getLayer('route-arc-glow')) {
        map.setPaintProperty('route-arc-glow', 'line-opacity', showArc ? 0.3 : 0.03);
      }
      if (map.getLayer('walk-paths-bg')) {
        map.setPaintProperty('walk-paths-bg', 'line-opacity', showArc ? 0 : 0.55);
      }
      if (map.getLayer('walk-paths-line')) {
        map.setPaintProperty('walk-paths-line', 'line-opacity', showArc ? 0 : 1);
      }

      if (frame.act === 'exit') {
        lastFramedExitIdRef.current = exitWalk.buildingId;
        map.flyTo({
          center: [
            (exitWalk.roofAnchorLngLat[0] + exitWalk.gateLngLat[0]) / 2,
            (exitWalk.roofAnchorLngLat[1] + exitWalk.gateLngLat[1]) / 2,
          ],
          zoom: 17.35,
          pitch: 46,
          bearing: 0,
          duration: 1200,
        });
      } else if (frame.act === 'travel') {
        if (metrics.mode === 'walk') {
          map.flyTo({
            center: enterWalk.gateLngLat,
            zoom: 16.5,
            pitch: 46,
            bearing: 0,
            duration: 1500,
          });
        } else {
          const bounds = new maplibregl.LngLatBounds(journey.fromLngLat, journey.fromLngLat);
          bounds.extend(journey.toLngLat);
          map.fitBounds(bounds, {
            padding: { top: 165, bottom: 165, left: 100, right: 100 },
            pitch: metrics.mode === 'flight' ? 24 : 38,
            bearing: 0,
            duration: 1600,
            maxZoom: 13.5,
          });
        }
      } else {
        lastFramedEnterIdRef.current = enterWalk.buildingId;
        map.flyTo({
          center: [
            (enterWalk.roofAnchorLngLat[0] + enterWalk.gateLngLat[0]) / 2,
            (enterWalk.roofAnchorLngLat[1] + enterWalk.gateLngLat[1]) / 2,
          ],
          zoom: 17.35,
          pitch: 46,
          bearing: 0,
          duration: 1600,
        });
      }
    }
  }, [frame, mapReady, exitWalk, enterWalk, journey, metrics.mode]);

  const handleJumpToAct = (act: JourneyAct) => {
    lastActRef.current = null;
    if (act === 'exit') setProgress(0.02);
    else if (act === 'travel') setProgress(0.32);
    else setProgress(0.69);
    setIsPlaying(true);
  };

  const handleReplay = () => {
    lastActRef.current = null;
    setProgress(0);
    setIsPlaying(true);
  };

  const ModeIcon =
    metrics.mode === 'flight' ? Plane : metrics.mode === 'walk' ? Footprints : Car;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950"
      role="dialog"
      aria-modal="true"
      aria-label={`Animated switch journey from ${journey.fromCompany} to ${journey.toCompany}`}
    >
      {/* Map Canvas */}
      <div ref={containerRef} className="relative h-full w-full flex-1" />

      {contextLost && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6 text-center text-white">
          <div className="max-w-sm space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-5">
            <p className="text-sm font-bold">3D Map Context Lost</p>
            <p className="text-xs text-slate-300">
              Hardware graphics reset while animating the switch journey.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 h-8 cursor-pointer rounded-lg bg-sky-600 px-4 text-xs font-semibold text-white"
            >
              Back to Career
            </button>
          </div>
        </div>
      )}

      {/* Top Glass Header Strip */}
      <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4">
        <div className="pointer-events-auto mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-950/85 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 ring-1 ring-inset ring-sky-400/30">
              <ModeIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold sm:text-sm">
                <span className="text-amber-300">{journey.fromCompany}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="text-emerald-400">{journey.toCompany}</span>
                {typeof journey.hikePct === 'number' && journey.hikePct > 0 && (
                  <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-bold text-emerald-300 ring-1 ring-inset ring-emerald-400/30">
                    {formatSignedPct(journey.hikePct)} hike
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-300">
                <span className="truncate">{metrics.travelLabel}</span>
                {typeof journey.fromFixedLpa === 'number' &&
                  typeof journey.toFixedLpa === 'number' && (
                    <span className="font-mono-tabular text-slate-200">
                      · {formatLpa(journey.fromFixedLpa)} → {formatLpa(journey.toFixedLpa)}
                    </span>
                  )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onExploreNewPark(journey.toParkId)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Explore {journey.toCompany} Campus</span>
              <span className="sm:hidden">3D Map</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close switch journey"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-200 transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Cinema Timeline Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 sm:p-4">
        <div className="pointer-events-auto mx-auto max-w-4xl space-y-2.5 rounded-xl border border-white/15 bg-slate-950/88 p-3.5 text-white shadow-2xl backdrop-blur-md">
          {/* Live Act Scrubber Buttons */}
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            {(
              [
                {
                  id: 'exit' as const,
                  label: `1. Exit ${journey.fromCompany}`,
                  sub: journey.fromCity,
                },
                {
                  id: 'travel' as const,
                  label:
                    metrics.mode === 'flight'
                      ? `2. Fly to ${journey.toCity}`
                      : metrics.mode === 'walk'
                      ? '2. Walk Across'
                      : `2. Go to ${journey.toParkName}`,
                  sub: `${Math.max(1, Math.round(metrics.distanceKm))} km`,
                },
                {
                  id: 'enter' as const,
                  label: `3. Enter ${journey.toCompany}`,
                  sub: journey.toCity,
                },
              ] as const
            ).map((step) => {
              const isActive = frame.act === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleJumpToAct(step.id)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    isActive
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="truncate font-semibold">{step.label}</div>
                  <div className="mt-0.5 truncate font-mono-tabular text-[10px] text-slate-400">
                    {step.sub}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Progress Bar + Playback Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (progress >= 1) handleReplay();
                else setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pause journey' : 'Play journey'}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-sky-500 text-slate-950 transition-colors hover:bg-sky-400"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay journey"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <div className="relative flex-1 min-w-[120px]">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                aria-label="Journey timeline scrubber"
                onChange={(e) => {
                  const val = Number(e.target.value) / 1000;
                  setProgress(val);
                  setIsPlaying(false);
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-sky-400"
              />
            </div>

            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
              className="h-8 cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2.5 font-mono-tabular text-[11px] font-semibold text-slate-200 hover:bg-white/15"
            >
              {speed}x
            </button>

            <div className="hidden items-center gap-1 text-[11px] text-slate-300 md:flex">
              <MapPin className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              <span className="truncate max-w-[180px]">{frame.speech}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
