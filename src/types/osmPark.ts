export interface OsmBuildingProps {
  id: string;
  name: string;
  btype: string;
  levels: number;
  height: number;
  base: number;
  areaSqM: number;
  areaSqFt: number;
  widthM: number;
  depthM: number;
  cx: number;
  cy: number;
  isCore: boolean;
  color: string;
  tenants: string[];
  note: string;
  source: string;
}

export interface OsmBuildingFeature {
  type: 'Feature';
  properties: OsmBuildingProps;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface OsmLineFeature {
  type: 'Feature';
  properties: {
    id: string;
    kind: string;
    name?: string;
    oneway?: boolean;
  };
  geometry: {
    type: 'LineString';
    coordinates: number[][];
  };
}

export interface OsmPolygonFeature {
  type: 'Feature';
  properties: {
    id: string;
    kind: string;
  };
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface OsmPoi {
  name: string;
  kind: string;
  lon: number;
  lat: number;
}

export interface OsmParkDataset {
  key: string;
  id: string;
  center: [number, number]; // [lng, lat]
  zoom: number;
  pitch: number;
  bearing: number;
  buildings: {
    type: 'FeatureCollection';
    features: OsmBuildingFeature[];
  };
  roads: {
    type: 'FeatureCollection';
    features: OsmLineFeature[];
  };
  walkways: {
    type: 'FeatureCollection';
    features: OsmLineFeature[];
  };
  greens: {
    type: 'FeatureCollection';
    features: OsmPolygonFeature[];
  };
  pois: OsmPoi[];
}

export type TransitMode = 'metro' | 'rail' | 'tram';

export interface OsmRailLine {
  id: string;
  mode: TransitMode;
  kind: string;
  name: string;
  elevated: boolean;
  coords: Array<[number, number]>; // [lng, lat]
  lengthM: number;
}

export interface OsmStationPoi {
  id: string;
  name: string;
  kind: 'metro' | 'light_rail' | 'monorail' | 'tram' | 'rail';
  lon: number;
  lat: number;
}

export interface ParkTransitData {
  lines: OsmRailLine[];
  stations: OsmStationPoi[];
}

