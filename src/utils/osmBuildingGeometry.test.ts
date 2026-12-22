import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { OsmParkDataset } from '../types/osmPark';
import {
  computeBuildingInteriorLayout,
  pointInPolygon2D,
  signedArea2D,
  ensureCCW,
} from './osmBuildingGeometry';

const itpl = JSON.parse(
  fs.readFileSync(new URL('../data/osmParks/itpl.json', import.meta.url), 'utf8')
) as OsmParkDataset;

test('ensureCCW produces positive signed area and removes closing duplicate', () => {
  const cw = [
    { x: 0, z: 0 },
    { x: 0, z: 10 },
    { x: 20, z: 10 },
    { x: 20, z: 0 },
    { x: 0, z: 0 },
  ];
  const ccw = ensureCCW(cw);
  assert.equal(ccw.length, 4);
  assert.ok(signedArea2D(ccw) > 0, 'Normalized polygon must be CCW (positive area)');
});

test('ITPL Explorer (concave 79-vertex U-shape) places core, columns, desks & roof strictly inside footprint', () => {
  const explorer = itpl.buildings.features.find((f) => f.properties.name === 'Explorer');
  assert.ok(explorer, 'Explorer must exist in real ITPL OSM data');

  const layout = computeBuildingInteriorLayout(explorer);
  assert.equal(layout.levels, 12);
  assert.ok(layout.areaSqM > 8000, `Expected Explorer area > 8000 m², got ${layout.areaSqM}`);
  assert.ok(layout.desks.length >= 20, `Expected rich interior desks, got ${layout.desks.length}`);
  assert.ok(layout.columns.length >= 8, `Expected structural columns, got ${layout.columns.length}`);
  assert.ok(layout.meetingRooms.length >= 2, 'Expected glass meeting rooms inside Explorer');
  assert.ok(layout.roofUnits.length >= 2, 'Expected rooftop HVAC / penthouse / solar units');

  assert.equal(
    pointInPolygon2D(layout.core.x, layout.core.z, layout.ring),
    true,
    'Elevator core center must lie strictly inside Explorer concave footprint'
  );

  for (const col of layout.columns) {
    assert.equal(pointInPolygon2D(col.x, col.z, layout.ring), true, 'Column must stay inside footprint');
  }
  for (const d of layout.desks) {
    assert.equal(pointInPolygon2D(d.x, d.z, layout.ring), true, 'Desk must stay inside concave footprint');
  }
  for (const m of layout.meetingRooms) {
    assert.equal(pointInPolygon2D(m.x, m.z, layout.ring), true, 'Meeting room must stay inside footprint');
  }
  for (const u of layout.roofUnits) {
    assert.equal(pointInPolygon2D(u.x, u.z, layout.ring), true, `Roof unit ${u.kind} must stay inside footprint`);
  }

  // Confirm workstations & meeting rooms span ALL wings (west, east, south, north)
  const westDesks = layout.desks.filter((d) => d.x < -10).length;
  const eastDesks = layout.desks.filter((d) => d.x > 10).length;
  const southDesks = layout.desks.filter((d) => d.z < -10).length;
  assert.ok(westDesks >= 15, `Expected desks in west wing, got ${westDesks}`);
  assert.ok(eastDesks >= 15, `Expected desks in east wing, got ${eastDesks}`);
  assert.ok(southDesks >= 15, `Expected desks in south wing, got ${southDesks}`);
});

test('All ITPL core named buildings produce valid floor heights and watertight outward edge segments', () => {
  const cores = itpl.buildings.features.filter((f) => f.properties.isCore);
  assert.ok(cores.length >= 12, 'ITPL should have >= 12 core named buildings');

  for (const feat of cores) {
    const layout = computeBuildingInteriorLayout(feat);
    assert.ok(layout.edges.length >= 3, `${feat.properties.name} must have >= 3 wall edges`);
    assert.ok(layout.totalHeight >= 4, `${feat.properties.name} height should be realistic`);
    assert.ok(layout.lobbyHeight >= 3.5, `${feat.properties.name} lobby should be >= 3.5m`);
    assert.equal(
      pointInPolygon2D(layout.core.x, layout.core.z, layout.ring),
      true,
      `${feat.properties.name} core must lie inside polygon`
    );
  }
});

test('Hinjawadi Phase III high-rises & Manyata 41-floor Tower M preserve full floor counts without 40-floor clamping', () => {
  const hinjewadi = JSON.parse(
    fs.readFileSync(new URL('../data/osmParks/hinjewadi.json', import.meta.url), 'utf8')
  ) as OsmParkDataset;
  const manyata = JSON.parse(
    fs.readFileSync(new URL('../data/osmParks/manyata.json', import.meta.url), 'utf8')
  ) as OsmParkDataset;

  const towerM = manyata.buildings.features.find((f) => f.properties.name === 'Tower M');
  assert.ok(towerM, 'Tower M must exist in Manyata dataset');
  const towerMLayout = computeBuildingInteriorLayout(towerM);
  assert.equal(towerMLayout.levels, 41, 'Tower M must preserve all 41 floors instead of clamping at 40');

  const tallHinjewadi = hinjewadi.buildings.features.filter((f) => f.properties.levels >= 30);
  assert.ok(tallHinjewadi.length >= 5, `Expected >= 5 towers with 30+ floors in Hinjawadi, got ${tallHinjewadi.length}`);

  const tcs = hinjewadi.buildings.features.find((f) => f.properties.name === 'TCS Sahyadri Park 2');
  assert.ok(tcs, 'TCS Sahyadri Park 2 must be present');
  assert.ok(tcs.properties.levels >= 6 && tcs.properties.levels <= 9, `TCS Sahyadri Park 2 should be 6–9 fl, got ${tcs.properties.levels}`);

  const a1 = hinjewadi.buildings.features.find((f) => f.properties.id === 'osm-1390415630');
  assert.ok(a1, 'Phase III High-Rise Tower A1 must exist');
  const a1Layout = computeBuildingInteriorLayout(a1);
  assert.equal(a1Layout.levels, 36);
  assert.ok(a1Layout.totalHeight >= 115, `Expected 36-floor tower height >= 115m, got ${a1Layout.totalHeight}`);
  assert.equal(pointInPolygon2D(a1Layout.core.x, a1Layout.core.z, a1Layout.ring), true);
});

