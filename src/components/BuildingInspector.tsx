import React, { useState } from 'react';
import { Compass, ExternalLink, MapPin } from 'lucide-react';
import type { Campus } from '../types/campus';
import {
  buildGoogleMapsUrl,
  buildStreetViewUrl,
  estimateCampusStats,
  formatCoordinates,
} from '../utils/campusUtils';
import { ElevationBlueprint } from './ElevationBlueprint';

interface BuildingInspectorProps {
  campus: Campus;
}

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({ campus }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);

  // Reset fallback states when campus changes
  React.useEffect(() => {
    setImgFailed(false);
    setShowBlueprint(false);
  }, [campus.id]);

  const stats = estimateCampusStats(campus);
  const hasPhoto = Boolean(campus.previewImage) && !imgFailed && !showBlueprint;

  return (
    <section
      className="flex h-full flex-col overflow-y-auto bg-white studio-scroll"
      aria-label={`${campus.name} building details`}
      data-testid="building-inspector"
    >
      {/* Visual Preview: "How It Looks" */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-100 border-b border-slate-200">
        {hasPhoto ? (
          <img
            src={campus.previewImage}
            alt={`Exterior architectural preview of ${campus.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <ElevationBlueprint campus={campus} />
        )}

        {campus.previewImage && !imgFailed && (
          <button
            type="button"
            onClick={() => setShowBlueprint((p) => !p)}
            className="absolute bottom-2.5 right-2.5 rounded-md border border-slate-200 bg-white/95 px-2 py-1 text-[11px] font-medium text-slate-800 shadow-sm hover:bg-slate-100 cursor-pointer"
          >
            {showBlueprint ? 'Show photo' : 'Elevation drawing'}
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-5 px-5 py-4">
        {/* Heading + quiet unboxed metadata */}
        <div>
          <p className="text-[11.5px] font-medium text-slate-500">
            <span>{campus.company}</span>
            <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
            <span>{campus.city}</span>
            <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
            <span className="font-mono-tabular">Built {campus.yearOpened}</span>
          </p>
          <h2 className="mt-1.5 text-[17px] font-semibold leading-snug tracking-tight text-slate-900">
            {campus.name}
          </h2>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>{campus.address}</span>
          </p>
        </div>

        {/* External Google Maps & Street View actions */}
        <div className="flex items-center gap-2">
          <a
            href={buildGoogleMapsUrl(campus.lat, campus.lng, campus.name)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Google Maps
          </a>
          <a
            href={buildStreetViewUrl(campus.lat, campus.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            Street View
          </a>
        </div>

        {/* Description */}
        <div className="space-y-2 border-t border-slate-200/70 pt-4">
          <h3 className="text-xs font-semibold text-slate-900">Architectural overview</h3>
          <p className="text-[12.5px] leading-relaxed text-slate-600">{campus.description}</p>
          <p className="text-[11px] leading-relaxed text-slate-500">{campus.previewCaption}</p>
        </div>

        {/* Key Dimensions Grid (single-level subtle dividers, tabular numerals) */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-200/70 pt-4 text-xs">
          <div>
            <dt className="text-[11px] text-slate-500">Footprint</dt>
            <dd className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {campus.dimensions.width}m × {campus.dimensions.depth}m
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Height</dt>
            <dd className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {campus.dimensions.height}m ({campus.dimensions.floors} fl)
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Built-up area</dt>
            <dd className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {stats.formattedArea}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Floor-to-floor</dt>
            <dd className="mt-0.5 font-mono-tabular font-semibold text-slate-900">
              {stats.floorToFloorHeightM}m avg
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-[11px] text-slate-500">Reference coordinates</dt>
            <dd className="mt-0.5 font-mono-tabular text-[11px] font-medium text-slate-700">
              {formatCoordinates(campus.lat, campus.lng)}
            </dd>
          </div>
        </dl>

        {/* Signature architectural features */}
        <div className="space-y-2 border-t border-slate-200/70 pt-4">
          <h3 className="text-xs font-semibold text-slate-900">
            Facade features · {campus.architecturalStyle}
          </h3>
          <ul className="space-y-1.5 text-[12px] leading-snug text-slate-600">
            {campus.signatureFeatures.map((feat, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sky-500" aria-hidden="true" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Floor-by-floor stack */}
        <div className="space-y-2 border-t border-slate-200/70 pt-4">
          <h3 className="text-xs font-semibold text-slate-900">Level breakdown</h3>
          <div className="divide-y divide-slate-100">
            {campus.floorPrograms.map((fp, idx) => (
              <div key={idx} className="flex items-start gap-3 py-2 text-xs">
                <span className="w-16 shrink-0 font-mono-tabular font-semibold text-slate-800">
                  {fp.range}
                </span>
                <div>
                  <div className="font-medium text-slate-900">{fp.label}</div>
                  <div className="mt-0.5 text-[11.5px] leading-snug text-slate-500">{fp.notes}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sustainability */}
        <div className="border-t border-slate-200/70 pt-4 pb-2 text-xs leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-900">Climate design: </span>
          {campus.sustainabilityNote}
        </div>
      </div>
    </section>
  );
};
