import React from 'react';
import {
  Box,
  Compass,
  ExternalLink,
  MapPin,
  X,
} from 'lucide-react';
import type { ITPark, ParkBuilding } from '../data/itParks';
import { CAMPUSES } from '../data/campuses';
import {
  buildGoogleMapsUrl,
  buildStreetViewUrl,
  formatCoordinates,
} from '../utils/campusUtils';
import { summarizeParkStats } from '../utils/parkTraffic';

interface ITParkInspectorProps {
  park: ITPark;
  selectedBuilding: ParkBuilding | null;
  onSelectBuilding: (building: ParkBuilding | null) => void;
  onOpenFlagshipCampus?: (campusId: string) => void;
}

const STYLE_LABELS: Record<ParkBuilding['style'], string> = {
  curtain: 'Glass curtain wall',
  stepped: 'Stepped terrace block',
  twin: 'Twin office towers',
  curved: 'Curved atrium facade',
  mall: 'Retail & dining hub',
};

function findMatchingCampusId(company: string, parkCity: string): string | null {
  const exactCity = CAMPUSES.find(
    (c) => c.company.toLowerCase() === company.toLowerCase() && c.city.toLowerCase() === parkCity.toLowerCase()
  );
  if (exactCity) return exactCity.id;
  const anyCity = CAMPUSES.find((c) => c.company.toLowerCase() === company.toLowerCase());
  return anyCity ? anyCity.id : null;
}

export const ITParkInspector: React.FC<ITParkInspectorProps> = ({
  park,
  selectedBuilding,
  onSelectBuilding,
  onOpenFlagshipCampus,
}) => {
  const stats = summarizeParkStats(park);
  const matchingCampusId = selectedBuilding
    ? findMatchingCampusId(selectedBuilding.company, park.city)
    : null;

  return (
    <section
      className="flex h-full flex-col overflow-y-auto bg-white studio-scroll"
      aria-label={`${park.name} directory and building details`}
      data-testid="it-park-inspector"
    >
      <div className="flex flex-1 flex-col gap-4 p-4">
        {/* Park Heading */}
        <div>
          <p className="text-xs font-medium text-slate-500">
            <span>{park.city}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{park.area}</span>
          </p>
          <h2 className="mt-1 text-base font-semibold leading-snug text-slate-900">
            {park.name}
          </h2>
          <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{park.address}</span>
          </p>
        </div>

        {/* External Google Maps & Street View Links */}
        <div className="flex items-center gap-2">
          <a
            href={buildGoogleMapsUrl(
              park.lat,
              park.lng,
              selectedBuilding ? `${selectedBuilding.company} ${selectedBuilding.name} ${park.shortName}` : park.name
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open in Google Maps
          </a>
          <a
            href={buildStreetViewUrl(park.lat, park.lng)}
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
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5"
            data-testid="selected-park-building"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: selectedBuilding.brandColor }}
                    aria-hidden="true"
                  />
                  <span>{selectedBuilding.company}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedBuilding.gateLabel}</span>
                </div>
                <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                  {selectedBuilding.name}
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

            <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-200/80">
              <div>
                <div className="text-[11px] text-slate-500">Floors</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {selectedBuilding.floors}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Approx ht</div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {Math.round(selectedBuilding.height / 0.42)}m
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Access</div>
                <div className="font-medium text-slate-900 capitalize">
                  {selectedBuilding.entranceSide}
                </div>
              </div>
            </div>

            <p className="text-[11.5px] text-slate-600">
              {STYLE_LABELS[selectedBuilding.style]} with active driveway drop-off and pedestrian entrance.
            </p>

            {matchingCampusId && onOpenFlagshipCampus && (
              <button
                type="button"
                onClick={() => onOpenFlagshipCampus(matchingCampusId)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                View exploded {selectedBuilding.company} building
              </button>
            )}
          </div>
        )}

        {/* Overview Description */}
        <p className="text-[12.5px] leading-relaxed text-slate-600 border-t border-slate-100 pt-3.5">
          {park.description}
        </p>

        {/* Key Park Metrics Grid */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3.5 text-xs">
          <div>
            <div className="text-slate-500">Buildings in park</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {stats.buildingCount} towers &amp; blocks
            </div>
          </div>
          <div>
            <div className="text-slate-500">Combined floors</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {stats.totalFloors} levels
            </div>
          </div>
          <div>
            <div className="text-slate-500">Land area</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {park.totalAcres} acres
            </div>
          </div>
          <div>
            <div className="text-slate-500">Built-up space</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {park.builtUpSqFt}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Roads &amp; avenues</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {stats.roadCount} connected lanes
            </div>
          </div>
          <div>
            <div className="text-slate-500">Active scene</div>
            <div className="mt-0.5 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
              {stats.vehicles} cars · {stats.pedestrians} people
            </div>
          </div>
          <div className="col-span-2">
            <div className="text-slate-500">Coordinates</div>
            <div className="mt-0.5 font-mono-tabular text-[11px] font-medium text-slate-800">
              {formatCoordinates(park.lat, park.lng)}
            </div>
          </div>
        </div>

        {/* Major Companies Present */}
        <div className="border-t border-slate-100 pt-3.5 text-xs">
          <h3 className="font-semibold text-slate-900">Companies inside this park</h3>
          <p className="mt-1 leading-relaxed text-slate-600">
            {stats.companies.join(', ')}
          </p>
        </div>

        {/* Interactive Buildings Directory inside this Park */}
        <div className="border-t border-slate-100 pt-3.5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-slate-900">
              Buildings in {park.shortName}
            </h3>
            <span className="font-mono-tabular text-[11px] text-slate-500">
              {park.buildings.length} total
            </span>
          </div>
          <p className="mb-2 text-[11px] text-slate-500">
            Click any row or tap a building in 3D to focus the camera on its facade and gate.
          </p>
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {park.buildings.map((bld) => {
              const isSelected = selectedBuilding?.id === bld.id;
              return (
                <button
                  key={bld.id}
                  type="button"
                  onClick={() => onSelectBuilding(bld)}
                  aria-pressed={isSelected}
                  className={`flex w-full items-center gap-2.5 py-2 px-1.5 text-left transition-colors cursor-pointer rounded ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: bld.brandColor }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      {bld.name}
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {bld.company} · {bld.gateLabel}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-slate-500">
                    {bld.floors} fl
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
