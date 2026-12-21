import React from 'react';
import { Box, Compass, ExternalLink, MapPin, X } from 'lucide-react';
import type { OsmBuildingProps, OsmParkDataset } from '../types/osmPark';
import type { VerifiedParkMeta } from '../data/osmParks';
import { CAMPUSES } from '../data/campuses';
import {
  buildGoogleMapsUrl,
  buildStreetViewUrl,
  formatCoordinates,
} from '../utils/campusUtils';

interface RealParkInspectorProps {
  parkMeta: VerifiedParkMeta;
  dataset: OsmParkDataset;
  selectedBuilding: OsmBuildingProps | null;
  onSelectBuilding: (building: OsmBuildingProps | null) => void;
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
  onOpenFlagshipCampus,
}) => {
  const namedBuildings = dataset.buildings.features
    .filter((f) => f.properties.isCore && f.properties.name)
    .map((f) => f.properties)
    .sort((a, b) => b.areaSqM - a.areaSqM);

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

  return (
    <section
      className="flex h-full flex-col overflow-y-auto bg-white studio-scroll"
      aria-label={`${parkMeta.name} real footprint details`}
      data-testid="real-park-inspector"
    >
      <div className="flex flex-1 flex-col gap-4 p-4">
        {/* Heading */}
        <div>
          <p className="text-xs font-medium text-slate-500">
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
                  <span>{selectedBuilding.source}</span>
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
                <div className="text-[11px] text-slate-500">Ground sq ft</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {selectedBuilding.areaSqFt.toLocaleString()} sq ft
                </div>
              </div>
            </div>

            {selectedBuilding.tenants.length > 0 && (
              <div className="border-t border-sky-200/70 pt-2 text-xs">
                <div className="text-[11px] font-medium text-slate-500">Verified tenants / occupants</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {selectedBuilding.tenants.join(', ')}
                </div>
              </div>
            )}

            {selectedBuilding.note && (
              <p className="text-[11.5px] leading-snug text-slate-600">{selectedBuilding.note}</p>
            )}

            <div className="font-mono-tabular text-[10.5px] text-slate-500">
              {formatCoordinates(selectedBuilding.cy, selectedBuilding.cx)}
            </div>

            {matchingCampusId && onOpenFlagshipCampus && (
              <button
                type="button"
                onClick={() => onOpenFlagshipCampus(matchingCampusId)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                Open exploded 3D studio
              </button>
            )}
          </div>
        )}

        {/* Park Overview */}
        <p className="border-t border-slate-100 pt-3.5 text-[12.5px] leading-relaxed text-slate-600">
          {parkMeta.description}
        </p>

        {/* Real OSM Counts Grid */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3.5 text-xs">
          <div>
            <div className="text-slate-500">Mapped buildings</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {totalBuildings} real footprints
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

        {/* Verified Companies */}
        <div className="border-t border-slate-100 pt-3.5 text-xs">
          <h3 className="font-semibold text-slate-900">Verified companies inside park</h3>
          <p className="mt-1 leading-relaxed text-slate-700">
            {parkMeta.verifiedCompanies.join(', ')}
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{parkMeta.dataNote}</p>
        </div>

        {/* Real Named Buildings List */}
        <div className="border-t border-slate-100 pt-3.5">
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">
              Real buildings in {parkMeta.shortName}
            </h3>
            <span className="font-mono-tabular text-[11px] text-slate-500">
              {namedBuildings.length} named
            </span>
          </div>
          <p className="mb-2 text-[11px] text-slate-500">
            Click any building in the list or inside the 3D map to inspect its real size and tenants.
          </p>
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {namedBuildings.map((bld) => {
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
                      {bld.tenants.length > 0 ? bld.tenants.slice(0, 2).join(', ') : `${bld.widthM}×${bld.depthM}m · ${bld.areaSqM.toLocaleString()} m²`}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-slate-500">
                    {bld.levels} fl
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
