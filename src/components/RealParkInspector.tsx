import React, { useMemo, useState } from 'react';
import {
  Box,
  Building2,
  Compass,
  ExternalLink,
  Info,
  MapPin,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { OsmBuildingProps, OsmParkDataset } from '../types/osmPark';
import type { VerifiedParkMeta } from '../data/osmParks';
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
      <div className="flex flex-1 flex-col gap-3.5 p-4">
        {/* Heading */}
        <div>
          <p className="text-xs font-medium text-slate-500">
            <span>{parkMeta.state}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{parkMeta.city}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{parkMeta.area}</span>
          </p>
          <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900">
            {parkMeta.name}
          </h2>
          <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{parkMeta.address}</span>
          </p>
          {parkMeta.infrastructure && (
            <p className="mt-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-800">Infrastructure: </span>
              {parkMeta.infrastructure}
            </p>
          )}
        </div>

        {/* External Google Maps & Street View */}
        <div className="flex items-center gap-2">
          <a
            href={buildGoogleMapsUrl(targetLat, targetLng, targetLabel)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open in Google Maps
          </a>
          <a
            href={buildStreetViewUrl(targetLat, targetLng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            Street View
          </a>
        </div>

        {/* Selected Building Focus Card */}
        {selectedBuilding && (
          <div
            className="space-y-2.5 rounded-lg border border-sky-200 bg-sky-50/60 p-3"
            data-testid="selected-real-building"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: selectedBuilding.color }}
                    aria-hidden="true"
                  />
                  <span className="capitalize">{selectedBuilding.btype.replace('_', ' ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {verifiedSpec?.status === 'verified'
                      ? 'Verified'
                      : /estimated/i.test(selectedBuilding.source)
                      ? 'Est. height'
                      : 'Approx. exterior'}
                  </span>
                </div>
                <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                  {selectedBuilding.name || 'Mapped building'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectBuilding(null)}
                aria-label="Clear building selection"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-sky-200/70 pt-2 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Footprint size</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {selectedBuilding.widthM}m × {selectedBuilding.depthM}m
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Height / Floors</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {Math.round(selectedBuilding.height)}m ({selectedBuilding.levels} fl)
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Ground area</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {selectedBuilding.areaSqM.toLocaleString()} m²
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  {verifiedSpec?.nlaSqFt ? 'Official NLA' : 'Ground sq ft'}
                </div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {verifiedSpec?.nlaSqFt
                    ? `${verifiedSpec.nlaSqFt.toLocaleString()} sq ft`
                    : `${selectedBuilding.areaSqFt.toLocaleString()} sq ft`}
                </div>
              </div>
            </div>

            {verifiedSpec && (
              <div className="space-y-1 border-t border-sky-200/70 pt-2 text-[11px] text-slate-700">
                <div>
                  <span className="font-medium text-slate-500">Structure: </span>
                  <span className="font-semibold text-slate-900">{verifiedSpec.structure}</span>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Parking: </span>
                  <span>{verifiedSpec.parkingNote}</span>
                </div>
              </div>
            )}

            <div className="border-t border-sky-200/70 pt-2 text-xs">
              <div className="text-[11px] font-medium text-slate-500">
                Verified tenants / floor directory
              </div>
              {buildingTenants.length > 0 ? (
                <div className="mt-1 space-y-1.5">
                  {buildingTenants.map((t) => (
                    <div key={`${t.company}-${t.floors}`} className="rounded bg-white/80 px-2 py-1.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{t.company}</span>
                        {t.website && (
                          <a
                            href={t.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-700 hover:underline shrink-0"
                          >
                            Site
                          </a>
                        )}
                      </div>
                      <div className="text-slate-600">{t.floors}</div>
                      <div className="text-[10px] text-slate-400">
                        Source: {t.sourceName} · Verified {t.lastVerified}
                      </div>
                    </div>
                  ))}
                </div>
              ) : selectedBuilding.tenants.length > 0 ? (
                <div className="mt-0.5 font-medium text-slate-900">
                  {selectedBuilding.tenants.join(', ')}
                </div>
              ) : (
                <div className="mt-0.5 text-[11.5px] text-slate-500">
                  Information unavailable — exact tenant roster not verified for this block.
                </div>
              )}
            </div>

            {selectedBuilding.note && (
              <p className="text-[11px] leading-snug text-slate-600">{selectedBuilding.note}</p>
            )}

            <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10.5px] text-slate-500">
              <span>{formatCoordinates(selectedBuilding.cy, selectedBuilding.cx)}</span>
              <span>{selectedBuilding.source}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              {onOpenBuildingInterior && (
                <button
                  type="button"
                  onClick={() => onOpenBuildingInterior(selectedBuilding)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  Open 3D model &amp; interior
                </button>
              )}

              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectBuilding(null)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Campus view
                </button>
                {matchingCampusId && onOpenFlagshipCampus && (
                  <button
                    type="button"
                    onClick={() => onOpenFlagshipCampus(matchingCampusId)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Box className="h-3 w-3" aria-hidden="true" />
                    Flagship model
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Section Tabs: Buildings | Companies | Sources */}
        <div
          className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1"
          role="tablist"
          aria-label="Campus directory sections"
        >
          {(
            [
              { id: 'buildings', label: 'Buildings', icon: Building2 },
              { id: 'companies', label: 'Companies', icon: Search },
              { id: 'sources', label: 'Sources', icon: Info },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center justify-center gap-1 rounded px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3 w-3" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {/* Search inside Buildings or Companies */}
        {tab !== 'sources' && (
          <div className="relative">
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
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {/* TAB 1: Real Buildings */}
        {tab === 'buildings' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-slate-100 py-2.5 text-xs">
              <div>
                <div className="text-slate-500">Mapped footprints</div>
                <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
                  {totalBuildings} real OSM
                </div>
              </div>
              <div>
                <div className="text-slate-500">Named major blocks</div>
                <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
                  {namedBuildings.length} ({totalFloors} fl)
                </div>
              </div>
              <div>
                <div className="text-slate-500">Mapped streets</div>
                <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
                  {dataset.roads.features.length} roads · {dataset.walkways.features.length} paths
                </div>
              </div>
              <div>
                <div className="text-slate-500">Green zones</div>
                <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
                  {dataset.greens.features.length} parks &amp; lawns
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredBuildings.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">No buildings match “{search}”.</p>
              ) : (
                filteredBuildings.map((bld) => {
                  const isSelected = selectedBuilding?.id === bld.id;
                  return (
                    <button
                      key={bld.id}
                      type="button"
                      onClick={() => onSelectBuilding(bld)}
                      aria-pressed={isSelected}
                      className={`flex w-full items-center gap-2.5 rounded px-1.5 py-2 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-sky-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: bld.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-slate-900">
                          {bld.name}
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {bld.tenants.length > 0
                            ? bld.tenants.slice(0, 2).join(', ')
                            : `${bld.widthM}×${bld.depthM}m · ${bld.areaSqM.toLocaleString()} m²`}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono-tabular text-[11px] text-slate-500">
                        {bld.levels} fl
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {!isItpl && totalBuildings < 15 && (
              <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] leading-snug text-slate-700">
                <span className="font-semibold text-slate-900">OSM coverage note: </span>
                {parkMeta.dataNote}
              </div>
            )}

            {isItpl && (
              <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-slate-700">
                <div className="font-semibold text-slate-900">Unmatched CapitaLand blocks</div>
                <p className="mt-0.5 leading-snug text-slate-600">
                  These verified ITPL buildings are in CapitaLand’s directory but not yet labeled by name inside the current OSM polygon extract:
                </p>
                <ul className="mt-1.5 space-y-1">
                  {ITPL_UNMATCHED_CAPITALAND_BLOCKS.map((ub) => (
                    <li key={ub.name} className="font-medium text-slate-800">
                      {ub.name} — {ub.structure} · {ub.nlaSqFt?.toLocaleString()} sq ft NLA
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Verified Companies */}
        {tab === 'companies' && (
          <div className="space-y-2">
            <p className="text-[11px] text-slate-500">
              {isItpl
                ? `Verified directory with floor details where public (last verified ${ITPL_LAST_VERIFIED}). Click any mapped building to fly there.`
                : 'Verified occupants listed for this park.'}
            </p>
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {filteredCompanies.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">No companies match “{search}”.</p>
              ) : (
                filteredCompanies.map((item) => {
                  const matchedFeat = item.buildingId
                    ? dataset.buildings.features.find((f) => f.properties.id === item.buildingId)
                    : null;
                  return (
                    <div key={`${item.company}-${item.buildingName}`} className="py-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900">{item.company}</div>
                          <div className="text-[11px] text-slate-600">{item.buildingName}</div>
                          <div className="text-[10.5px] text-slate-500">{item.floors}</div>
                        </div>
                        {matchedFeat && (
                          <button
                            type="button"
                            onClick={() => onSelectBuilding(matchedFeat.properties)}
                            className="shrink-0 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[10.5px] font-medium text-sky-800 hover:bg-sky-100 cursor-pointer"
                          >
                            Locate
                          </button>
                        )}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span>
                          {item.sourceName} · Verified {item.lastVerified}
                        </span>
                        {item.website && (
                          <a
                            href={item.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-700 hover:underline shrink-0"
                          >
                            Website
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
          <div className="space-y-3 text-[11.5px] leading-relaxed text-slate-700">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">Data sources</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                {PLATFORM_SOURCES_AND_LIMITATIONS.dataSources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>

            {isItpl && (
              <div className="border-t border-slate-100 pt-2.5">
                <h3 className="text-xs font-semibold text-slate-900">Mapped gates, transit &amp; parking</h3>
                <ul className="mt-1 space-y-1 text-slate-600">
                  {ITPL_FACILITIES.map((fac) => (
                    <li key={fac.name}>
                      <span className="font-medium text-slate-800">{fac.name}:</span> {fac.coordinatesNote}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t border-slate-100 pt-2.5">
              <h3 className="text-xs font-semibold text-slate-900">Rendering stack</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                {PLATFORM_SOURCES_AND_LIMITATIONS.technologies.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-2.5">
              <h3 className="text-xs font-semibold text-slate-900">Accuracy &amp; limitations</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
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
