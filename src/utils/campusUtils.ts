import type { Campus, CampusFilterState } from '../types/campus';

/**
 * Filter campuses by company, city, and free-text query (matches name, city,
 * corridor, company, or architectural style).
 */
export function filterCampuses(campuses: Campus[], filters: CampusFilterState): Campus[] {
  const q = filters.query.trim().toLowerCase();
  return campuses.filter((campus) => {
    if (filters.company !== 'All' && campus.company !== filters.company) {
      return false;
    }
    if (filters.city !== 'All' && campus.city !== filters.city) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      campus.name,
      campus.shortLabel,
      campus.company,
      campus.city,
      campus.corridor,
      campus.address,
      campus.architecturalStyle,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Build a direct Google Maps link for opening a campus location externally.
 */
export function buildGoogleMapsUrl(lat: number, lng: number, label?: string): string {
  const query = label ? `${label} ${lat.toFixed(5)},${lng.toFixed(5)}` : `${lat.toFixed(5)},${lng.toFixed(5)}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Build a direct Google Street View panorama link at the campus coordinates.
 */
export function buildStreetViewUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/**
 * Compute ideal Three.js perspective camera distance so the building fills
 * the frame comfortably across varying aspect ratios and building footprints.
 */
export function computeCameraDistanceForBuilding(
  width: number,
  depth: number,
  height: number,
  fovDegrees = 38
): number {
  const footprintRadius = Math.hypot(width, depth) * 0.5;
  const effectiveRadius = Math.hypot(footprintRadius, height * 0.65);
  const fovRad = (fovDegrees * Math.PI) / 180;
  const distance = (effectiveRadius / Math.sin(fovRad / 2)) * 0.9;
  return Math.max(30, Math.min(260, Math.round(distance * 10) / 10));
}

/**
 * Compute the vertical Y offset for a given floor plate or structural slice
 * when the user drags the Explode Floors slider (0 = assembled, 1 = fully exploded).
 */
export function calculateFloorElevation(
  floorIndex: number,
  baseFloorHeight: number,
  explodeFactor: number,
  totalFloors: number
): number {
  const clampedExplode = Math.max(0, Math.min(1, explodeFactor));
  const safeIndex = Math.max(0, floorIndex);
  const extraGap = clampedExplode * Math.max(1.4, baseFloorHeight * 1.15);
  const centeredBias = totalFloors > 1 ? 0 : 0;
  return safeIndex * (baseFloorHeight + extraGap) + centeredBias;
}

/**
 * Calculate summary architectural metrics for display in the inspector panel.
 */
export function estimateCampusStats(campus: Campus): {
  footprintSqM: number;
  floorToFloorHeightM: number;
  aspectRatio: number;
  formattedArea: string;
} {
  const { width, depth, height, floors, builtUpSqFt } = campus.dimensions;
  const footprintSqM = Math.round(width * depth);
  const floorToFloorHeightM = Math.round((height / Math.max(1, floors)) * 10) / 10;
  const aspectRatio = Math.round((Math.max(width, depth) / Math.max(1, Math.min(width, depth))) * 100) / 100;
  const formattedArea =
    builtUpSqFt >= 1_000_000
      ? `${(builtUpSqFt / 1_000_000).toFixed(2)}M sq ft`
      : `${Math.round(builtUpSqFt / 1000)}k sq ft`;

  return { footprintSqM, floorToFloorHeightM, aspectRatio, formattedArea };
}

/**
 * Format decimal latitude/longitude into readable N/S/E/W coordinates.
 */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}
