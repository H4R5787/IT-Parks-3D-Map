import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Box,
  Compass,
  ExternalLink,
  RotateCcw,
  Search,
  TrainFront,
  X,
} from 'lucide-react';
import type { OsmBuildingProps, OsmParkDataset } from '../types/osmPark';
import type { VerifiedParkMeta } from '../data/osmParks';
import { getParkTransitData } from '../data/osmParks/railways';
import { CAMPUSES } from '../data/campuses';
import {
  ITPL_FACILITIES,
  ITPL_LAST_VERIFIED,
  ITPL_UNMATCHED_CAPITALAND_BLOCKS,
  ITPL_VERIFIED_SPECS,
  ITPL_VERIFIED_TENANTS,
  PLATFORM_SOURCES_AND_LIMITATIONS,
} from '../data/itplVerifiedDirectory';
import {
  buildGoogleMapsUrl,
  buildStreetViewUrl,
  formatCoordinates,
} from '../utils/campusUtils';

type InspectorTab = 'buildings' | 'companies' | 'sources';

interface RealParkInspectorProps {
  parkMeta: VerifiedParkMeta;
  dataset: OsmParkDataset;
  selectedBuilding: OsmBuildingProps | null;
  onSelectBuilding: (building: OsmBuildingProps | null) => void;
  onOpenBuildingInterior?: (building: OsmBuildingProps) => void;
  onOpenFlagshipCampus?: (campusId: string) => void;
}

function findMatchingCampusId(tenants: string[], city: string): string | null {
  for (const tenant of tenants) {
    const tLow = tenant.toLowerCase();
    const exact = CAMPUSES.find(
      (c) => tLow.includes(c.company.toLowerCase()) && c.city.toLowerCase() === city.toLowerCase()
    );
    if (exact) return exact.id;
    const any = CAMPUSES.find((c) => tLow.includes(c.company.toLowerCase()));
    if (any) return any.id;
  }
  return null;
}

export const RealParkInspector: React.FC<RealParkInspectorProps> = ({
  parkMeta,
  dataset,
  selectedBuilding,
  onSelectBuilding,
  onOpenBuildingInterior,
  onOpenFlagshipCampus,
}) => {
  const [tab, setTab] = useState<InspectorTab>('buildings');
  const [search, setSearch] = useState('');

  const isItpl = parkMeta.id === 'itpl-bangalore';
  const q = search.trim().toLowerCase();

  const transit = useMemo(() => getParkTransitData(parkMeta.id), [parkMeta.id]);
  const transitLineNames = useMemo(
    () => Array.from(new Set(transit.lines.map((l) => l.name))),
    [transit]
  );

  const namedBuildings = useMemo(
    () =>
      dataset.buildings.features
        .filter((f) => f.properties.isCore && f.properties.name)
        .map((f) => f.properties)
        .sort((a, b) => b.areaSqM - a.areaSqM),
    [dataset]
  );

  const filteredBuildings = useMemo(() => {
    if (!q) return namedBuildings;
    return namedBuildings.filter((b) => {
      const haystack = `${b.name} ${b.btype} ${b.tenants.join(' ')} ${b.note}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [namedBuildings, q]);

  const filteredCompanies = useMemo(() => {
    if (isItpl) {
      if (!q) return ITPL_VERIFIED_TENANTS;
      return ITPL_VERIFIED_TENANTS.filter((t) =>
        `${t.company} ${t.buildingName} ${t.floors} ${t.sector}`.toLowerCase().includes(q)
      );
    }
    const list = parkMeta.verifiedCompanies.map((c) => ({
      company: c,
      buildingName: parkMeta.shortName,
      buildingId: null as string | null,
      floors: 'Floor details unavailable',
      sector: 'Verified park occupant',
      sourceName: 'OpenStreetMap',
      verificationStatus: 'verified' as const,
      lastVerified: ITPL_LAST_VERIFIED,
      website: undefined as string | undefined,
      sourceUrl: undefined as string | undefined,
      note: undefined as string | undefined,
    }));
    if (!q) return list;
    return list.filter((c) => c.company.toLowerCase().includes(q));
  }, [isItpl, parkMeta, q]);

  const totalBuildings = dataset.buildings.features.length;
  const totalFloors = namedBuildings.reduce((acc, b) => acc + b.levels, 0);
  const targetLat = selectedBuilding ? selectedBuilding.cy : parkMeta.lat;
  const targetLng = selectedBuilding ? selectedBuilding.cx : parkMeta.lng;
  const targetLabel = selectedBuilding
    ? `${selectedBuilding.name} ${parkMeta.shortName}`
    : parkMeta.name;

  const matchingCampusId = selectedBuilding
    ? findMatchingCampusId(selectedBuilding.tenants, parkMeta.city)
    : null;

  const verifiedSpec =
    isItpl && selectedBuilding ? ITPL_VERIFIED_SPECS[selectedBuilding.name] ?? null : null;

  const buildingTenants =
    isItpl && selectedBuilding
      ? ITPL_VERIFIED_TENANTS.filter(
          (t) =>
            t.buildingId === selectedBuilding.id ||
            t.buildingName.toLowerCase().includes(selectedBuilding.name.toLowerCase())
        )
      : [];

  return (
    <section
      className="flex h-full flex-col overflow-y-auto bg-white studio-scroll"
      aria-label={`${parkMeta.name} real footprint details`}
      data-testid="real-park-inspector"
    >
      {/* Editorial Park Header */}
      <div className="px-5 pt-5 pb-4">
        <p className="text-[11.5px] font-medium text-slate-500">
          <span>{parkMeta.state}</span>
          <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
          <span>{parkMeta.city}</span>
          <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
          <span>{parkMeta.area}</span>
        </p>

        <h2 className="mt-1.5 text-[17px] font-semibold leading-snug tracking-tight text-slate-900">
          {parkMeta.name}
        </h2>

        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{parkMeta.address}</p>

        {transitLineNames.length > 0 && (
          <div className="mt-2.5 flex items-start gap-2 text-[11.5px] text-slate-700">
            <TrainFront className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="leading-snug">
              {transitLineNames.join(' · ')}
              {transit.stations.length > 0 && (
                <span className="text-slate-500">
                  {' '}({Array.from(new Set(transit.stations.map((s) => s.name))).join(', ')})
                </span>
              )}
            </span>
          </div>
        )}

        {parkMeta.infrastructure && (
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-slate-600">
            {parkMeta.infrastructure}
          </p>
        )}

        <div className="mt-4 flex items-center gap-2">
          <a
            href={buildGoogleMapsUrl(targetLat, targetLng, targetLabel)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Google Maps
          </a>
          <a
            href={buildStreetViewUrl(targetLat, targetLng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            Street View
          </a>
        </div>
      </div>

      {/* Full-Bleed Architectural Focus Band for Selected Building (zero nested cards!) */}
      {selectedBuilding && (
        <div
          className="border-y border-slate-200 bg-slate-50/90 px-5 py-4"
          data-testid="selected-real-building"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <span
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: selectedBuilding.color }}
                  aria-hidden="true"
                />
                <span className="capitalize">{selectedBuilding.btype.replace('_', ' ')}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  {verifiedSpec?.status === 'verified'
                    ? 'Verified data'
                    : /estimated/i.test(selectedBuilding.source)
                    ? 'Estimated height'
                    : 'Approximate exterior'}
                </span>
              </div>
              <h3 className="mt-1 text-[15px] font-semibold tracking-tight text-slate-900">
                {selectedBuilding.name || 'Mapped building'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectBuilding(null)}
              aria-label="Clear building selection"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-200/80 pt-3">
            <div>
              <dt className="text-[11px] text-slate-500">Footprint</dt>
              <dd className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                {selectedBuilding.widthM}m × {selectedBuilding.depthM}m
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Elevation</dt>
              <dd className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                {Math.round(selectedBuilding.height)}m · {selectedBuilding.levels} floors
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Ground area</dt>
              <dd className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                {selectedBuilding.areaSqM.toLocaleString()} m²
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">
                {verifiedSpec?.nlaSqFt ? 'Official NLA' : 'Ground sq ft'}
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                {verifiedSpec?.nlaSqFt
                  ? `${verifiedSpec.nlaSqFt.toLocaleString()} sq ft`
                  : `${selectedBuilding.areaSqFt.toLocaleString()} sq ft`}
              </dd>
            </div>
          </dl>

          {verifiedSpec && (
            <div className="mt-3 space-y-1 border-t border-slate-200/80 pt-2.5 text-[11.5px] text-slate-600">
              <div>
                <span className="text-slate-500">Structure: </span>
                <span className="font-medium text-slate-900">{verifiedSpec.structure}</span>
              </div>
              <div>
                <span className="text-slate-500">Parking: </span>
                <span>{verifiedSpec.parkingNote}</span>
              </div>
            </div>
          )}

          <div className="mt-3 border-t border-slate-200/80 pt-2.5">
            <div className="text-[11px] font-medium text-slate-500">Tenants &amp; floors</div>
            {buildingTenants.length > 0 ? (
              <div className="mt-1.5 divide-y divide-slate-200/60">
                {buildingTenants.map((t) => (
                  <div key={`${t.company}-${t.floors}`} className="py-1.5 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{t.company}</span>
                      {t.website && (
                        <a
                          href={t.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-700 hover:text-sky-900 shrink-0"
                        >
                          Site
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="text-slate-600">{t.floors}</div>
                    <div className="text-[10.5px] text-slate-400">
                      {t.sourceName} · Verified {t.lastVerified}
                    </div>
                  </div>
                ))}
              </div>
            ) : selectedBuilding.tenants.length > 0 ? (
              <p className="mt-1 text-xs font-medium text-slate-900">
                {selectedBuilding.tenants.join(', ')}
              </p>
            ) : (
              <p className="mt-1 text-[11.5px] text-slate-500">
                Exact tenant roster not publicly verified for this block.
              </p>
            )}
          </div>

          {selectedBuilding.note && (
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
              {selectedBuilding.note}
            </p>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] text-slate-400">
            <span>{formatCoordinates(selectedBuilding.cy, selectedBuilding.cx)}</span>
            <span className="truncate">{selectedBuilding.source}</span>
          </div>

          <div className="mt-3.5 flex flex-col gap-2">
            {onOpenBuildingInterior && (
              <button
                type="button"
                onClick={() => onOpenBuildingInterior(selectedBuilding)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500 cursor-pointer"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                Open 3D model &amp; interior
              </button>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onSelectBuilding(null)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Campus view
              </button>
              {matchingCampusId && onOpenFlagshipCampus && (
                <button
                  type="button"
                  onClick={() => onOpenFlagshipCampus(matchingCampusId)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                >
                  <Box className="h-3 w-3" aria-hidden="true" />
                  Flagship 3D
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clean Architectural Underline Section Tabs */}
      <div
        className="flex border-b border-slate-200 px-5"
        role="tablist"
        aria-label="Campus directory sections"
      >
        {(
          [
            { id: 'buildings', label: 'Buildings' },
            { id: 'companies', label: 'Companies' },
            { id: 'sources', label: 'Sources' },
          ] as const
        ).map(({ id, label }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`relative mr-5 py-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-600" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex flex-1 flex-col px-5 py-4">
        {tab !== 'sources' && (
          <div className="relative mb-3.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'buildings'
                  ? 'Filter buildings or blocks...'
                  : 'Search company, floor, building...'
              }
              aria-label={tab === 'buildings' ? 'Filter buildings in park' : 'Search verified companies'}
              className="h-8 w-full rounded-md border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600/15"
            />
          </div>
        )}

        {/* TAB 1: Real Buildings */}
        {tab === 'buildings' && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-slate-100 pb-4">
              <div>
                <dt className="text-[11px] text-slate-500">Footprints</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tracking-tight text-slate-900 tabular-nums">
                  {totalBuildings.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Named blocks</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tracking-tight text-slate-900 tabular-nums">
                  {namedBuildings.length}
                  <span className="ml-1 text-[11px] font-normal text-slate-500">
                    ({totalFloors} fl)
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Roads &amp; paths</dt>
                <dd className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                  {dataset.roads.features.length} roads · {dataset.walkways.features.length} paths
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500">Green spaces</dt>
                <dd className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                  {dataset.greens.features.length} zones
                </dd>
              </div>
            </dl>

            <div className="divide-y divide-slate-100">
              {filteredBuildings.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No buildings match “{search}”.
                </p>
              ) : (
                filteredBuildings.map((bld) => {
                  const isSelected = selectedBuilding?.id === bld.id;
                  return (
                    <button
                      key={bld.id}
                      type="button"
                      onClick={() => onSelectBuilding(bld)}
                      aria-pressed={isSelected}
                      className={`-mx-2 flex w-[calc(100%+16px)] items-center gap-2.5 rounded-md px-2.5 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-50/80 ring-1 ring-inset ring-sky-600/15'
                          : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: bld.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12.5px] font-semibold text-slate-900">
                          {bld.name}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500">
                          {bld.tenants.length > 0
                            ? bld.tenants.slice(0, 2).join(', ')
                            : `${bld.widthM}×${bld.depthM}m · ${bld.areaSqM.toLocaleString()} m²`}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono-tabular text-[11px] font-medium text-slate-500">
                        {bld.levels} fl
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {!isItpl && totalBuildings < 15 && (
              <div className="border-t border-slate-100 pt-3 text-[11.5px] leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-800">Coverage note: </span>
                {parkMeta.dataNote}
              </div>
            )}

            {isItpl && (
              <div className="border-t border-slate-100 pt-3.5 text-[11.5px] text-slate-600">
                <div className="font-semibold text-slate-900">Unmatched CapitaLand blocks</div>
                <p className="mt-1 leading-relaxed text-slate-500">
                  Verified in CapitaLand’s directory but not yet labeled by name inside the current OSM extract:
                </p>
                <ul className="mt-2 space-y-1">
                  {ITPL_UNMATCHED_CAPITALAND_BLOCKS.map((ub) => (
                    <li key={ub.name} className="font-medium text-slate-800 tabular-nums">
                      {ub.name} · {ub.structure} · {ub.nlaSqFt?.toLocaleString()} sq ft
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Verified Companies */}
        {tab === 'companies' && (
          <div className="space-y-2.5">
            <p className="text-[11.5px] leading-relaxed text-slate-500">
              {isItpl
                ? `Verified directory with floor details where public (verified ${ITPL_LAST_VERIFIED}).`
                : 'Verified occupants recorded for this IT park.'}
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {filteredCompanies.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No companies match “{search}”.
                </p>
              ) : (
                filteredCompanies.map((item) => {
                  const matchedFeat = item.buildingId
                    ? dataset.buildings.features.find((f) => f.properties.id === item.buildingId)
                    : null;
                  return (
                    <div key={`${item.company}-${item.buildingName}`} className="py-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">{item.company}</div>
                          <div className="mt-0.5 text-[11.5px] text-slate-600">{item.buildingName}</div>
                          <div className="text-[11px] text-slate-500">{item.floors}</div>
                        </div>
                        {matchedFeat && (
                          <button
                            type="button"
                            onClick={() => onSelectBuilding(matchedFeat.properties)}
                            className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                          >
                            Locate
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
                        <span>
                          {item.sourceName} · {item.lastVerified}
                        </span>
                        {item.website && (
                          <a
                            href={item.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium text-sky-700 hover:text-sky-900 shrink-0"
                          >
                            Website
                            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Sources, APIs & Limitations */}
        {tab === 'sources' && (
          <div className="space-y-4 text-[11.5px] leading-relaxed text-slate-600">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">Data sources</h3>
              <ul className="mt-1.5 space-y-1.5">
                {PLATFORM_SOURCES_AND_LIMITATIONS.dataSources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>

            {isItpl && (
              <div className="border-t border-slate-100 pt-3.5">
                <h3 className="text-xs font-semibold text-slate-900">Mapped gates, transit &amp; parking</h3>
                <ul className="mt-1.5 space-y-1.5">
                  {ITPL_FACILITIES.map((fac) => (
                    <li key={fac.name}>
                      <span className="font-medium text-slate-900">{fac.name}</span> — {fac.coordinatesNote}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t border-slate-100 pt-3.5">
              <h3 className="text-xs font-semibold text-slate-900">Rendering stack</h3>
              <ul className="mt-1.5 space-y-1.5">
                {PLATFORM_SOURCES_AND_LIMITATIONS.technologies.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-3.5">
              <h3 className="text-xs font-semibold text-slate-900">Accuracy &amp; limitations</h3>
              <ul className="mt-1.5 space-y-1.5">
                {PLATFORM_SOURCES_AND_LIMITATIONS.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
