import test from 'node:test';
import assert from 'node:assert/strict';
import itplRaw from '../data/osmParks/itpl.json' with { type: 'json' };
import type { OsmParkDataset } from '../types/osmPark';
import {
  buildPersonPolygon,
  buildRoadPaths,
  buildVehiclePolygon,
  createInitialMapTraffic,
  stepMapTraffic,
} from './mapTraffic';

const itpl = itplRaw as unknown as OsmParkDataset;

test('ITPL real OSM dataset contains verified blocks and excludes unverified assumptions', () => {
  const names = itpl.buildings.features.map((f) => f.properties.name);
  for (const expected of ['Discoverer', 'Innovator', 'Creator', 'Explorer', 'Pioneer', 'Anchor', 'Anchor Annex', 'Victor', 'Aviator', 'Voyager', 'Park Square Mall']) {
    assert.ok(names.includes(expected), `Expected real ITPL block ${expected}`);
  }
  // Verify Explorer does not claim Infosys and Victor does not claim Google
  const explorer = itpl.buildings.features.find((f) => f.properties.name === 'Explorer');
  const victor = itpl.buildings.features.find((f) => f.properties.name === 'Victor');
  assert.ok(explorer && !explorer.properties.tenants.includes('Infosys'));
  assert.ok(victor && !victor.properties.tenants.includes('Google'));
  assert.ok(explorer.properties.areaSqM > 8000, 'Explorer should keep its massive real-world footprint');
});

test('mapTraffic drives vehicles and pedestrians along real OSM road paths', () => {
  const refLat = itpl.center[1];
  const roads = buildRoadPaths(itpl.roads.features, refLat, 45);
  const walks = buildRoadPaths(itpl.walkways.features, refLat, 25);
  assert.ok(roads.length > 20, 'Should extract real OSM drivable roads');
  assert.ok(walks.length > 10, 'Should extract real OSM walkways');

  const { vehicles, pedestrians } = createInitialMapTraffic(roads, walks, refLat, 30, 40, 7);
  assert.equal(vehicles.length, 30);
  assert.equal(pedestrians.length, 40);

  const startLon = vehicles[0].lon;
  const startLat = vehicles[0].lat;
  const pedStartLon = pedestrians[0].lon;
  const pedStartLat = pedestrians[0].lat;

  for (let i = 0; i < 10; i++) {
    stepMapTraffic(vehicles, pedestrians, roads, walks, refLat, 0.2, 1);
  }

  assert.ok(
    Math.hypot(vehicles[0].lon - startLon, vehicles[0].lat - startLat) > 0.00001,
    'Vehicle should move along its real OSM road'
  );
  assert.ok(
    Math.hypot(pedestrians[0].lon - pedStartLon, pedestrians[0].lat - pedStartLat) > 0.00001,
    'Pedestrian should walk along real OSM walkway'
  );

  const vPoly = buildVehiclePolygon(vehicles[0], refLat);
  const pPoly = buildPersonPolygon(pedestrians[0], refLat);
  assert.equal(vPoly.length, 5);
  assert.equal(pPoly.length, 7);
});
