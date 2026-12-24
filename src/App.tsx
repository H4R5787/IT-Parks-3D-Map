import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Briefcase,
  Building2,
  ExternalLink,
  List,
  Loader2,
  Map as MapIcon,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Search,
} from 'lucide-react';
import { CAMPUSES, CITY_HUBS, COMPANY_LIST } from './data/campuses';
import {
  getCachedParkDataset,
  getParkOsmStats,
  loadParkDataset,
  REAL_IT_PARKS,
  type VerifiedParkMeta,
} from './data/osmParks';
import { getParkTransitData } from './data/osmParks/railways';
import type {
  Campus,
  CompanyId,
  MobileTab,
  WorkspaceLayout,
} from './types/campus';
import type { OsmBuildingProps, OsmParkDataset } from './types/osmPark';
import { buildGoogleMapsUrl, filterCampuses } from './utils/campusUtils';
import { forceFreshReload, isChunkLoadError } from './utils/dynamicImportRecovery';
import { CampusExplodedWorkspace } from './components/CampusExplodedWorkspace';
import { BuildingInspector } from './components/BuildingInspector';
import { RealMap3DPark } from './components/RealMap3DPark';
import { RealParkInspector } from './components/RealParkInspector';
import { OsmBuilding3DStudio } from './components/OsmBuilding3DStudio';
import { CareerSwitchGame } from './components/CareerSwitchGame';

type AppViewMode = 'parks' | 'buildings' | 'career';

const PARK_STATES = Array.from(
  REAL_IT_PARKS.reduce((acc, p) => {
    acc.set(p.state, (acc.get(p.state) ?? 0) + 1);
    return acc;
  }, new Map<string, number>()).entries()
).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

export default function App() {
  const [viewMode, setViewMode] = useState<AppViewMode>('parks');

  // Real-Map 3D IT Parks state (default: ITPL Whitefield Bangalore)
  const [selectedParkId, setSelectedParkId] = useState<string>(REAL_IT_PARKS[0].id);
  const [selectedOsmBuildingId, setSelectedOsmBuildingId] = useState<string | null>(null);
  const [inspectingOsmBuildingId, setInspectingOsmBuildingId] = useState<string | null>(null);
  const [parkSearchQuery, setParkSearchQuery] = useState<string>('');
  const [parkStateFilter, setParkStateFilter] = useState<string>('All');
  const [parkCityFilter, setParkCityFilter] = useState<string>('All');
  const [loadedDataset, setLoadedDataset] = useState<{ id: string; data: OsmParkDataset } | null>(() => {
    const initial = getCachedParkDataset(REAL_IT_PARKS[0].id);
    return initial ? { id: REAL_IT_PARKS[0].id, data: initial } : null;
  });
  const [parkLoadError, setParkLoadError] = useState<string | null>(null);
  const [parkRetryNonce, setParkRetryNonce] = useState<number>(0);

  // Single-Building Exploded Studio state
  const [selectedId, setSelectedId] = useState<string>(CAMPUSES[0].id);
  const [companyFilter, setCompanyFilter] = useState<CompanyId | 'All'>('All');
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Shared workspace layout & responsive state
  const [layout, setLayout] = useState<WorkspaceLayout>('split');
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [mobileTab, setMobileTab] = useState<MobileTab>('3d');
  const [mobileGuideOpen, setMobileGuideOpen] = useState<boolean>(false);
  const [focusHub, setFocusHub] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);

  const availableParkCities = useMemo(() => {
    const source =
      parkStateFilter === 'All'
        ? REAL_IT_PARKS
        : REAL_IT_PARKS.filter((p) => p.state === parkStateFilter);
    return Array.from(new Set(source.map((p) => p.city))).sort((a, b) => a.localeCompare(b));
  }, [parkStateFilter]);

  const filteredParks = useMemo(() => {
    const q = parkSearchQuery.trim().toLowerCase();
    return REAL_IT_PARKS.filter((park) => {
      if (parkStateFilter !== 'All' && park.state !== parkStateFilter) return false;
      if (parkCityFilter !== 'All' && park.city !== parkCityFilter) return false;
      if (!q) return true;
      const ds = getCachedParkDataset(park.id);
      const bldgNames = ds
        ? ds.buildings.features
            .filter((f) => f.properties.isCore)
            .map((f) => `${f.properties.name} ${f.properties.tenants.join(' ')}`)
            .join(' ')
        : '';
      const haystack = [
        park.name,
        park.shortName,
        park.state,
        park.city,
        park.area,
        park.address,
        park.verifiedCompanies.join(' '),
        bldgNames,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [parkStateFilter, parkCityFilter, parkSearchQuery]);

  const selectedPark: VerifiedParkMeta = useMemo(() => {
    const direct = REAL_IT_PARKS.find((p) => p.id === selectedParkId);
    if (direct) return direct;
    return filteredParks[0] ?? REAL_IT_PARKS[0];
  }, [selectedParkId, filteredParks]);

  useEffect(() => {
    const cached = getCachedParkDataset(selectedPark.id);
    if (cached) {
      setLoadedDataset({ id: selectedPark.id, data: cached });
      setParkLoadError(null);
      return;
    }
    let cancelled = false;
    setParkLoadError(null);
    loadParkDataset(selectedPark.id)
      .then((data) => {
        if (!cancelled) {
          setLoadedDataset({ id: selectedPark.id, data });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setParkLoadError(err instanceof Error ? err.message : 'Unable to load park map data');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPark.id, parkRetryNonce]);

  const selectedDataset =
    loadedDataset && loadedDataset.id === selectedPark.id
      ? loadedDataset.data
      : getCachedParkDataset(selectedPark.id);
  const isParkLoading = !selectedDataset && !parkLoadError;

  const selectedOsmBuildingFeature = useMemo(() => {
    if (!selectedOsmBuildingId || !selectedDataset) return null;
    return (
      selectedDataset.buildings.features.find(
        (f) => f.properties.id === selectedOsmBuildingId
      ) ?? null
    );
  }, [selectedDataset, selectedOsmBuildingId]);

  const selectedOsmBuilding: OsmBuildingProps | null = selectedOsmBuildingFeature?.properties ?? null;

  const inspectingOsmBuildingFeature = useMemo(() => {
    if (!inspectingOsmBuildingId || !selectedDataset) return null;
    return (
      selectedDataset.buildings.features.find(
        (f) => f.properties.id === inspectingOsmBuildingId
      ) ?? null
    );
  }, [selectedDataset, inspectingOsmBuildingId]);

  const filteredCampuses = useMemo(
    () =>
      filterCampuses(CAMPUSES, {
        company: companyFilter,
        city: cityFilter,
        query: searchQuery,
      }),
    [companyFilter, cityFilter, searchQuery]
  );

  const selectedCampus: Campus = useMemo(() => {
    const direct = CAMPUSES.find((c) => c.id === selectedId);
    if (direct) return direct;
    return filteredCampuses[0] ?? CAMPUSES[0];
  }, [selectedId, filteredCampuses]);

  const handleSelectPark = (parkId: string) => {
    setSelectedParkId(parkId);
    setSelectedOsmBuildingId(null);
    setInspectingOsmBuildingId(null);
    if (window.innerWidth < 1024 && mobileTab === 'list') {
      setMobileTab('3d');
    }
  };

  const handleOpenBuildingInterior = (bld: OsmBuildingProps) => {
    setSelectedOsmBuildingId(bld.id);
    setInspectingOsmBuildingId(bld.id);
    setMobileGuideOpen(false);
    setMobileTab('3d');
  };

  const handleSelectCampus = (campus: Campus) => {
    setSelectedId(campus.id);
    if (window.innerWidth < 1024 && mobileTab === 'list') {
      setMobileTab('3d');
    }
  };

  const handleOpenFlagshipCampus = (campusId: string) => {
    setSelectedId(campusId);
    setViewMode('buildings');
    setLayout('split');
    setMobileGuideOpen(false);
    setMobileTab('3d');
  };

  const handleViewParkFromCareer = (parkId: string) => {
    setSelectedParkId(parkId);
    setSelectedOsmBuildingId(null);
    setInspectingOsmBuildingId(null);
    setViewMode('parks');
    setInspectorOpen(true);
    setMobileGuideOpen(false);
    setMobileTab('3d');
  };

  const handleCityChange = (city: string) => {
    setCityFilter(city);
    const hub = CITY_HUBS.find((h) => h.name === (city === 'All' ? 'All Cities' : city));
    if (hub) {
      setFocusHub({ lat: hub.lat, lng: hub.lng, zoom: hub.zoom, nonce: Date.now() });
    }
  };

  const handleStateFilterChange = (nextState: string) => {
    setParkStateFilter(nextState);
    if (nextState !== 'All') {
      const stillValid = REAL_IT_PARKS.some(
        (p) => p.state === nextState && p.city === parkCityFilter
      );
      if (!stillValid) setParkCityFilter('All');
    }
  };

  const handleResetParkFilters = () => {
    setParkStateFilter('All');
    setParkCityFilter('All');
    setParkSearchQuery('');
  };

  const handleResetFilters = () => {
    setCompanyFilter('All');
    setCityFilter('All');
    setSearchQuery('');
    const india = CITY_HUBS[0];
    setFocusHub({ lat: india.lat, lng: india.lng, zoom: india.zoom, nonce: Date.now() });
  };

  const hasActiveParkFilters =
    parkStateFilter !== 'All' || parkCityFilter !== 'All' || parkSearchQuery.trim() !== '';
  const hasActiveFilters =
    companyFilter !== 'All' || cityFilter !== 'All' || searchQuery.trim() !== '';

  const headerMapsUrl =
    viewMode === 'parks'
      ? buildGoogleMapsUrl(
          selectedOsmBuilding ? selectedOsmBuilding.cy : selectedPark.lat,
          selectedOsmBuilding ? selectedOsmBuilding.cx : selectedPark.lng,
          selectedOsmBuilding
            ? `${selectedOsmBuilding.name} ${selectedPark.shortName}`
            : selectedPark.name
        )
      : buildGoogleMapsUrl(selectedCampus.lat, selectedCampus.lng, selectedCampus.name);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 balanced single-row zones */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200/90 bg-white px-3.5 sm:px-5 lg:h-14 lg:gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setViewMode('parks');
            setLayout('split');
            setInspectorOpen(true);
          }}
          className="inline-flex items-center gap-2.5 text-[14.5px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-950 text-sky-400 shadow-sm"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
              <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" strokeOpacity="0.65" />
            </svg>
          </span>
          <span>Campus3D Atlas</span>
        </a>

        <nav
          aria-label="Workspace view"
          className="hidden h-full items-center gap-7 text-[13px] font-medium text-slate-500 md:flex"
        >
          <button
            type="button"
            onClick={() => {
              setViewMode('parks');
              setLayout('split');
            }}
            className={`relative flex h-full cursor-pointer items-center transition-colors duration-150 whitespace-nowrap shrink-0 ${
              viewMode === 'parks' ? 'text-slate-950 font-semibold' : 'hover:text-slate-900'
            }`}
          >
            IT Parks 3D Map
            {viewMode === 'parks' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-600" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('buildings');
              setLayout('split');
            }}
            className={`relative flex h-full cursor-pointer items-center transition-colors duration-150 whitespace-nowrap shrink-0 ${
              viewMode === 'buildings' ? 'text-slate-950 font-semibold' : 'hover:text-slate-900'
            }`}
          >
            Exploded buildings
            {viewMode === 'buildings' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-600" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('career');
              setMobileGuideOpen(false);
              setMobileTab('3d');
            }}
            className={`relative flex h-full cursor-pointer items-center gap-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 ${
              viewMode === 'career' ? 'text-slate-950 font-semibold' : 'hover:text-slate-900'
            }`}
          >
            Career Switch
            {viewMode === 'career' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-600" aria-hidden="true" />
            )}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode !== 'career' && (
            <button
              type="button"
              onClick={() => setInspectorOpen((prev) => !prev)}
              aria-pressed={inspectorOpen}
              className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 lg:inline-flex"
            >
              {inspectorOpen ? (
                <PanelRightClose className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              )}
              {viewMode === 'parks' ? 'Park details' : 'Building guide'}
            </button>
          )}

          <a
            href={headerMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sm:hidden">Maps</span>
            <span className="hidden sm:inline">Open in Google Maps</span>
          </a>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {viewMode === 'career' ? (
          <CareerSwitchGame onViewParkOnMap={handleViewParkFromCareer} />
        ) : (
        <>
        {/* Left Directory Sidebar */}
        <aside
          aria-label={viewMode === 'parks' ? 'IT parks directory' : 'Company campus directory'}
          className={`${
            mobileTab === 'list' ? 'flex w-full' : 'hidden'
          } min-h-0 shrink-0 flex-col border-r border-slate-200/90 bg-white lg:flex lg:w-[276px]`}
        >
          {/* Mobile mode switcher inside directory */}
          <div className="flex gap-1 border-b border-slate-200/90 bg-slate-50 p-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => setViewMode('parks')}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'parks' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              IT Parks
            </button>
            <button
              type="button"
              onClick={() => setViewMode('buildings')}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'buildings' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exploded
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('career');
                setMobileGuideOpen(false);
                setMobileTab('3d');
              }}
              className="flex-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 cursor-pointer"
            >
              Career
            </button>
          </div>

          {viewMode === 'parks' ? (
            <>
              <div className="space-y-2 border-b border-slate-200/80 bg-slate-50/50 p-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={parkSearchQuery}
                    onChange={(e) => setParkSearchQuery(e.target.value)}
                    placeholder="Search ITPL, Discoverer, TCS..."
                    aria-label="Search IT parks, buildings, and companies"
                    className="h-8 w-full rounded-md border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <select
                    value={parkStateFilter}
                    onChange={(e) => handleStateFilterChange(e.target.value)}
                    aria-label="Filter IT parks by state"
                    className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                  >
                    <option value="All">All states &amp; UTs ({PARK_STATES.length})</option>
                    {PARK_STATES.map(([state, count]) => (
                      <option key={state} value={state}>
                        {state} ({count})
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <select
                      value={parkCityFilter}
                      onChange={(e) => setParkCityFilter(e.target.value)}
                      aria-label="Filter IT parks by city"
                      className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                    >
                      <option value="All">All cities</option>
                      {availableParkCities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>

                    {hasActiveParkFilters && (
                      <button
                        type="button"
                        onClick={handleResetParkFilters}
                        aria-label="Reset IT park filters"
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200/70 bg-white px-4 py-2 text-[11px] text-slate-500">
                <span>
                  <span className="font-mono-tabular font-semibold text-slate-900">
                    {filteredParks.length}
                  </span>{' '}
                  {filteredParks.length === 1 ? 'IT park' : 'IT parks'}
                </span>
                <span className="tabular-nums">{PARK_STATES.length} states &amp; UTs</span>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto studio-scroll divide-y divide-slate-100">
                {filteredParks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2.5 p-6 text-center">
                    <p className="text-xs font-medium text-slate-700">
                      No IT parks match those filters
                    </p>
                    <button
                      type="button"
                      onClick={handleResetParkFilters}
                      className="mt-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Show all IT parks
                    </button>
                  </div>
                ) : (
                  filteredParks.map((park) => {
                    const isSelected = park.id === selectedPark.id;
                    const stats = getParkOsmStats(park.id);
                    const tr = getParkTransitData(park.id);
                    const hasMetro = tr.lines.some((l) => l.mode === 'metro');
                    const hasRail = tr.lines.some((l) => l.mode === 'rail');
                    const transitTag = hasMetro ? 'Metro' : hasRail ? 'Rail' : null;
                    return (
                      <button
                        key={park.id}
                        type="button"
                        onClick={() => handleSelectPark(park.id)}
                        aria-pressed={isSelected}
                        className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? 'bg-sky-50/75 ring-1 ring-inset ring-sky-600/15'
                            : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                                isSelected ? 'bg-sky-600' : 'bg-slate-300'
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className={`truncate text-[12.5px] tracking-tight ${
                                isSelected ? 'font-semibold text-slate-950' : 'font-medium text-slate-900'
                              }`}
                            >
                              {park.shortName}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono-tabular text-[10px] font-medium text-slate-500">
                            {stats.buildings > 0 ? `${stats.named} named` : 'Satellite'}
                          </span>
                        </div>
                        <div className="truncate pl-3.5 text-[11px] text-slate-500">
                          {park.city}, {park.state}
                          <span aria-hidden="true" className="mx-1 text-slate-300">·</span>
                          {stats.buildings > 0 ? `${stats.buildings} blds` : `${stats.roads} roads`}
                          {transitTag && (
                            <>
                              <span aria-hidden="true" className="mx-1 text-slate-300">·</span>
                              <span className="font-medium text-slate-700">{transitTag}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-0.5 truncate pl-3.5 text-[10.5px] text-slate-400">
                          {park.verifiedCompanies.slice(0, 4).join(', ')}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-slate-200/80 bg-slate-50/60 p-3">
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('buildings');
                    setLayout('split');
                  }}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  <Box className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  Exploded buildings · {CAMPUSES.length}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2 border-b border-slate-200/80 bg-slate-50/50 p-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search TCS, Wipro, Pune..."
                    aria-label="Search corporate campuses"
                    className="h-8 w-full rounded-md border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={cityFilter}
                    onChange={(e) => handleCityChange(e.target.value)}
                    aria-label="Filter by city"
                    className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15"
                  >
                    <option value="All">All cities</option>
                    {CITY_HUBS.slice(1).map((hub) => (
                      <option key={hub.name} value={hub.name}>
                        {hub.name}
                      </option>
                    ))}
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      aria-label="Reset filters"
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Reset
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by company">
                  <button
                    type="button"
                    onClick={() => setCompanyFilter('All')}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      companyFilter === 'All'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    All
                  </button>
                  {COMPANY_LIST.map((co) => (
                    <button
                      key={co}
                      type="button"
                      onClick={() => setCompanyFilter(co)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        companyFilter === co
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {co === 'Tech Mahindra' ? 'TechM' : co}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200/70 bg-white px-4 py-2 text-[11px] text-slate-500">
                <span>
                  <span className="font-mono-tabular font-semibold text-slate-900">
                    {filteredCampuses.length}
                  </span>{' '}
                  {filteredCampuses.length === 1 ? 'campus' : 'campuses'}
                </span>
                <span>Select to inspect</span>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto studio-scroll divide-y divide-slate-100">
                {filteredCampuses.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2.5 p-6 text-center">
                    <p className="text-xs font-medium text-slate-700">
                      No campuses match those filters
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                    >
                      Show all campuses
                    </button>
                  </div>
                ) : (
                  filteredCampuses.map((campus) => {
                    const isSelected = campus.id === selectedCampus.id;
                    return (
                      <button
                        key={campus.id}
                        type="button"
                        onClick={() => handleSelectCampus(campus)}
                        aria-pressed={isSelected}
                        className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? 'bg-sky-50/75 ring-1 ring-inset ring-sky-600/15'
                            : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px]"
                          style={{ backgroundColor: campus.brandColor }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12.5px] font-semibold tracking-tight text-slate-900">
                            {campus.shortLabel}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500">
                            {campus.company} · {campus.city}
                          </div>
                          <div className="mt-0.5 truncate text-[10.5px] font-mono-tabular text-slate-400">
                            {campus.dimensions.floors} fl · {campus.dimensions.height}m ·{' '}
                            {campus.previewImage ? 'Photo + 3D' : 'Elevation + 3D'}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </aside>

        {/* Center Spatial Stage */}
        <div
          className={`${
            mobileTab === 'list' || mobileGuideOpen ? 'hidden lg:flex' : 'flex'
          } min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}
        >
          {viewMode === 'parks' ? (
            <div className="flex h-full w-full min-h-0 flex-1">
              {isParkLoading ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-900 text-slate-200">
                  <Loader2 className="h-6 w-6 animate-spin text-sky-400" aria-hidden="true" />
                  <p className="text-xs font-medium">Loading {selectedPark.shortName} 3D map…</p>
                </div>
              ) : parkLoadError || !selectedDataset ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
                  <div className="max-w-md space-y-1.5">
                    <p className="text-sm font-semibold text-slate-900">
                      Could not load {selectedPark.shortName}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {isChunkLoadError(parkLoadError)
                        ? 'This park data file could not be fetched. If a newer version was just deployed, reload the page to sync the latest files.'
                        : parkLoadError || 'Dataset unavailable.'}
                    </p>
                    {parkLoadError && isChunkLoadError(parkLoadError) && (
                      <p className="pt-1 font-mono text-[10.5px] break-all text-slate-400">
                        {parkLoadError}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setParkLoadError(null);
                        setParkRetryNonce((n) => n + 1);
                      }}
                      className="h-8 cursor-pointer rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                    >
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={forceFreshReload}
                      className="h-8 cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Reload latest version
                    </button>
                  </div>
                </div>
              ) : inspectingOsmBuildingFeature ? (
                <OsmBuilding3DStudio
                  feature={inspectingOsmBuildingFeature}
                  parkMeta={selectedPark}
                  onBackToMap={() => setInspectingOsmBuildingId(null)}
                  isExpanded={!inspectorOpen}
                  onToggleExpand={() => setInspectorOpen((prev) => !prev)}
                />
              ) : (
                <RealMap3DPark
                  parkMeta={selectedPark}
                  dataset={selectedDataset}
                  selectedBuildingId={selectedOsmBuildingId}
                  onSelectBuilding={(bld) => {
                    setSelectedOsmBuildingId(bld ? bld.id : null);
                    if (bld && window.innerWidth >= 1024) setInspectorOpen(true);
                  }}
                  onSelectPark={handleSelectPark}
                  onOpenBuildingInterior={handleOpenBuildingInterior}
                  isExpanded={!inspectorOpen}
                  onToggleExpand={() => setInspectorOpen((prev) => !prev)}
                />
              )}
            </div>
          ) : (
            <CampusExplodedWorkspace
              campus={selectedCampus}
              layout={layout}
              mobileTab={mobileTab}
              onToggleExpand={() =>
                setLayout((prev) => (prev === 'studio' ? 'split' : 'studio'))
              }
              onSetLayout={setLayout}
            />
          )}
        </div>

        {/* Right Details Inspector */}
        <aside
          aria-label={viewMode === 'parks' ? 'Selected IT park details' : 'Selected building architectural details'}
          className={`${
            mobileGuideOpen
              ? 'flex w-full'
              : inspectorOpen
              ? 'hidden lg:flex lg:w-[328px] xl:w-[360px]'
              : 'hidden'
          } min-h-0 shrink-0 flex-col border-l border-slate-200/90 bg-white`}
        >
          {viewMode === 'parks' ? (
            selectedDataset ? (
              <RealParkInspector
                parkMeta={selectedPark}
                dataset={selectedDataset}
                selectedBuilding={selectedOsmBuilding}
                onSelectBuilding={(bld) => {
                  setSelectedOsmBuildingId(bld ? bld.id : null);
                  if (!bld) setInspectingOsmBuildingId(null);
                }}
                onOpenBuildingInterior={handleOpenBuildingInterior}
                onOpenFlagshipCampus={handleOpenFlagshipCampus}
              />
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-xs text-slate-500">
                Loading park details…
              </div>
            )
          ) : (
            <BuildingInspector campus={selectedCampus} />
          )}
        </aside>
        </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="flex h-12 shrink-0 items-center justify-around border-t border-slate-200/90 bg-white md:hidden"
      >
        <button
          type="button"
          onClick={() => {
            if (viewMode === 'career') setViewMode('parks');
            setMobileGuideOpen(false);
            setMobileTab('3d');
          }}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
            viewMode !== 'career' && !mobileGuideOpen && mobileTab === '3d'
              ? 'text-sky-700 font-semibold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <MapIcon className="h-4 w-4" aria-hidden="true" />
          <span>{viewMode === 'buildings' ? '3D Model' : '3D Map'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('career');
            setMobileGuideOpen(false);
            setMobileTab('3d');
          }}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
            viewMode === 'career'
              ? 'text-sky-700 font-semibold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Briefcase className="h-4 w-4" aria-hidden="true" />
          <span>Career</span>
        </button>

        {viewMode !== 'career' && (
          <button
            type="button"
            onClick={() => {
              setMobileGuideOpen(true);
            }}
            className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
              mobileGuideOpen ? 'text-sky-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            <span>Details</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (viewMode === 'career') setViewMode('parks');
            setMobileGuideOpen(false);
            setMobileTab('list');
          }}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
            viewMode !== 'career' && !mobileGuideOpen && mobileTab === 'list'
              ? 'text-sky-700 font-semibold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <List className="h-4 w-4" aria-hidden="true" />
          <span>{viewMode === 'buildings' ? 'Campuses' : 'Parks'}</span>
        </button>
      </nav>
    </div>
  );
}
