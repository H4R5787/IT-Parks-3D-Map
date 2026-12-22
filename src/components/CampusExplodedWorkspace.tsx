import React, { useEffect, useMemo, useState } from 'react';
import { Box, Building2, RotateCcw } from 'lucide-react';
import type { Campus, MobileTab, WorkspaceLayout } from '../types/campus';
import type { OsmBuildingFeature, OsmBuildingProps, OsmParkDataset } from '../types/osmPark';
import type { VerifiedParkMeta } from '../data/osmParks';
import { CAMPUS_OSM_MAPS } from '../data/campusMaps';
import { OsmBuilding3DStudio } from './OsmBuilding3DStudio';
import { RealMap3DPark } from './RealMap3DPark';
import { Campus3DViewer } from './Campus3DViewer';

interface CampusExplodedWorkspaceProps {
  campus: Campus;
  layout: WorkspaceLayout;
  mobileTab: MobileTab;
  onToggleExpand: () => void;
}

function isReliableHeroFeature(feat: OsmBuildingFeature | undefined | null): feat is OsmBuildingFeature {
  if (!feat) return false;
  const p = feat.properties;
  if (p.areaSqM < 450) return false;
  if (/dlf city centre|convention|canteen|metro|station|panchayat|police|community center/i.test(p.name || '')) {
    return false;
  }
  return true;
}

export const CampusExplodedWorkspace: React.FC<CampusExplodedWorkspaceProps> = ({
  campus,
  layout,
  mobileTab,
  onToggleExpand,
}) => {
  const [dataset, setDataset] = useState<OsmParkDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [modelMode, setModelMode] = useState<'osm' | 'showcase'>('osm');

  const entry = CAMPUS_OSM_MAPS[campus.id];

  useEffect(() => {
    let cancelled = false;
    if (!entry) {
      setDataset(null);
      setSelectedBuildingId(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    entry
      .load()
      .then((ds) => {
        if (cancelled) return;
        setDataset(ds);
        const hero = ds.buildings.features.find((f) => f.properties.id === entry.heroBuildingId);
        if (isReliableHeroFeature(hero)) {
          setSelectedBuildingId(hero.properties.id);
          setModelMode('osm');
        } else {
          setSelectedBuildingId(null);
          setModelMode('showcase');
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setDataset(null);
        setSelectedBuildingId(null);
        setModelMode('showcase');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [campus.id, entry]);

  const parkMeta = useMemo<VerifiedParkMeta>(
    () => {
      const CITY_TO_STATE: Record<string, string> = {
        Bengaluru: 'Karnataka',
        Mysuru: 'Karnataka',
        Mangaluru: 'Karnataka',
        Hyderabad: 'Telangana',
        Pune: 'Maharashtra',
        Mumbai: 'Maharashtra',
        Thane: 'Maharashtra',
        'Navi Mumbai': 'Maharashtra',
        Chennai: 'Tamil Nadu',
        Kolkata: 'West Bengal',
        Gurugram: 'Haryana',
        Noida: 'Uttar Pradesh',
        Gandhinagar: 'Gujarat',
        Chandigarh: 'Chandigarh',
        Kochi: 'Kerala',
        Thiruvananthapuram: 'Kerala',
        Bhubaneswar: 'Odisha',
        Jaipur: 'Rajasthan',
        Indore: 'Madhya Pradesh',
      };
      return {
        id: campus.id,
        name: campus.name,
        shortName: campus.shortLabel,
        state: CITY_TO_STATE[campus.city] ?? 'India',
        city: campus.city,
        area: campus.corridor,
        address: campus.address,
        lat: campus.lat,
        lng: campus.lng,
        brandColor: campus.brandColor,
        description: campus.description,
        verifiedCompanies: [campus.company],
        dataNote:
          'Real-world footprints & street network from OpenStreetMap over Esri World Imagery satellite tiles. Heights without OSM tags are estimated from campus disclosures.',
      };
    },
    [campus]
  );

  const heroFeature = useMemo(() => {
    if (!dataset || !entry?.heroBuildingId) return null;
    const found = dataset.buildings.features.find((f) => f.properties.id === entry.heroBuildingId);
    return isReliableHeroFeature(found) ? found : null;
  }, [dataset, entry]);

  const activeOsmFeature = useMemo(() => {
    if (!dataset) return null;
    if (selectedBuildingId) {
      const found = dataset.buildings.features.find((f) => f.properties.id === selectedBuildingId);
      if (found) return found;
    }
    return heroFeature;
  }, [dataset, selectedBuildingId, heroFeature]);

  const isViewingNeighbor =
    Boolean(activeOsmFeature && heroFeature && activeOsmFeature.properties.id !== heroFeature.properties.id);

  const showExactOsmStudio = Boolean(activeOsmFeature && modelMode === 'osm');

  const handleSelectMapBuilding = (bld: OsmBuildingProps | null) => {
    if (!bld) {
      setSelectedBuildingId(heroFeature ? heroFeature.properties.id : null);
      return;
    }
    setSelectedBuildingId(bld.id);
    setModelMode('osm');
  };

  const extraHeaderAction = (
    <div className="flex items-center gap-1.5">
      {isViewingNeighbor && heroFeature && (
        <button
          type="button"
          onClick={() => setSelectedBuildingId(heroFeature.properties.id)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white/95 px-2 text-xs font-medium text-slate-800 shadow-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          title={`Return to ${campus.shortLabel}`}
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span className="hidden xl:inline">{campus.shortLabel}</span>
        </button>
      )}
      {activeOsmFeature && (
        <div
          className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white/95 p-0.5 shadow-md"
          role="group"
          aria-label="3D model source"
        >
          <button
            type="button"
            onClick={() => setModelMode('osm')}
            className={`inline-flex h-full items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              modelMode === 'osm' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Building2 className="h-3 w-3" aria-hidden="true" />
            Real 3D
          </button>
          <button
            type="button"
            onClick={() => setModelMode('showcase')}
            className={`inline-flex h-full items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              modelMode === 'showcase' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Box className="h-3 w-3" aria-hidden="true" />
            Concept
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Top Exploded 3D Building Studio (Exact real OSM footprint by default) */}
      <div
        className={`${
          mobileTab === '3d' ? 'flex' : 'hidden lg:flex'
        } ${
          layout === 'map'
            ? 'lg:hidden'
            : layout === 'studio'
            ? 'h-full flex-1'
            : 'h-full lg:h-[56%] lg:border-b lg:border-slate-200'
        } min-h-[260px] w-full flex-col relative`}
      >
        {showExactOsmStudio && activeOsmFeature ? (
          <OsmBuilding3DStudio
            feature={activeOsmFeature}
            parkMeta={parkMeta}
            onBackToMap={onToggleExpand}
            hideBackButton
            extraHeaderAction={extraHeaderAction}
            isExpanded={layout === 'studio'}
            onToggleExpand={onToggleExpand}
          />
        ) : (
          <div className="relative flex h-full w-full flex-col">
            <Campus3DViewer
              campus={campus}
              isExpanded={layout === 'studio'}
              onToggleExpand={onToggleExpand}
            />
            {activeOsmFeature && (
              <div className="pointer-events-auto absolute top-3.5 right-36 z-20 hidden sm:flex items-center gap-1.5">
                {extraHeaderAction}
              </div>
            )}
            {!loading && !activeOsmFeature && (
              <div className="pointer-events-none absolute bottom-16 left-3.5 z-10 rounded-md border border-amber-200 bg-amber-50/95 px-2.5 py-1 text-[11px] font-medium text-amber-900 shadow-sm">
                Sparse OSM footprint at this coordinate · showing architectural concept model
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Real 3D Satellite Map (Exact same engine as IT Parks 3D Map) */}
      <div
        className={`${
          mobileTab === 'map' ? 'flex' : 'hidden lg:flex'
        } ${
          layout === 'studio'
            ? 'lg:hidden'
            : layout === 'map'
            ? 'h-full flex-1'
            : 'h-full lg:h-[44%]'
        } min-h-[240px] w-full flex-col relative bg-slate-200`}
      >
        {dataset ? (
          <RealMap3DPark
            parkMeta={parkMeta}
            dataset={dataset}
            selectedBuildingId={selectedBuildingId}
            onSelectBuilding={handleSelectMapBuilding}
            onOpenBuildingInterior={(bld) => {
              setSelectedBuildingId(bld.id);
              setModelMode('osm');
            }}
            isExpanded={layout === 'map'}
            onToggleExpand={onToggleExpand}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
            {loading ? `Loading real 3D satellite map for ${campus.shortLabel}…` : 'Real satellite map unavailable'}
          </div>
        )}
      </div>
    </div>
  );
};
