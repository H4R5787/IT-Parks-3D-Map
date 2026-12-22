export type CompanyId =
  | 'TCS'
  | 'Wipro'
  | 'Infosys'
  | 'HCLTech'
  | 'Tech Mahindra'
  | 'Accenture'
  | 'IBM'
  | 'Google'
  | 'Cognizant'
  | 'Capgemini'
  | 'Microsoft'
  | 'Amazon'
  | 'Oracle'
  | 'LTIMindtree';

export type BuildingArchetype =
  | 'butterfly'
  | 'stepped_louvers'
  | 'pavilion_wings'
  | 'diagrid_cantilever'
  | 'biophilic_terraces'
  | 'chamfered_tower'
  | 'twin_bridge'
  | 'courtyard_quad';

export type LightingPreset = 'daylight' | 'golden' | 'night';
export type ModelMaterialStyle = 'realistic' | 'maquette' | 'blueprint';
export type CameraViewPreset = 'hero' | 'aerial' | 'front' | 'side';
export type WorkspaceLayout = 'split' | 'studio' | 'map';
export type MobileTab = 'map' | '3d' | 'list';
export type MapBasemap = 'street' | 'satellite' | 'light';

export interface FloorProgram {
  range: string;
  label: string;
  notes: string;
}

export interface BuildingPalette {
  glass: string;
  frame: string;
  podium: string;
  accent: string;
  water: string;
  roof: string;
}

export interface CampusDimensions {
  width: number;       // meters (approx footprint width)
  depth: number;       // meters (approx footprint depth)
  height: number;      // meters (total roof height)
  floors: number;      // primary above-ground floors
  wings: number;       // major connected wings/blocks
  builtUpSqFt: number; // approximate sq ft (single campus showcase block)
}

export interface Campus {
  id: string;
  name: string;
  shortLabel: string;
  company: CompanyId;
  city: string;
  corridor: string;
  address: string;
  lat: number;
  lng: number;
  archetype: BuildingArchetype;
  architecturalStyle: string;
  yearOpened: number;
  description: string;
  signatureFeatures: string[];
  floorPrograms: FloorProgram[];
  dimensions: CampusDimensions;
  palette: BuildingPalette;
  previewImage?: string;
  previewCaption: string;
  brandColor: string;
  sustainabilityNote: string;
}

export interface CampusFilterState {
  company: CompanyId | 'All';
  city: string | 'All';
  query: string;
}
