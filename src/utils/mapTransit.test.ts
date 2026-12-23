import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getParkTransitData, hasNearbyRailOrMetro } from '../data/osmParks/railways';
import {
  buildTransitCorridors,
  createInitialTrains,
  stepTransitTrains,
} from './mapTransit';

describe('mapTransit real railway & metro simulation', () => {
  it('loads exact full-vertex Namma Metro Purple Line for ITPL with zero diagonal shortcuts', () => {
    assert.ok(hasNearbyRailOrMetro('itpl-bangalore'));
    const transit = getParkTransitData('itpl-bangalore');
    // Exactly 2 parallel operational tracks (up/down Purple Line), never extra fabricated or broken duplicate routes
    assert.equal(transit.lines.length, 2, 'ITPL should have exactly 2 real Purple Line tracks');
    assert.ok(
      transit.stations.some((s) => s.name.toLowerCase().includes('pattandur')),
      'ITPL should list Pattandur Agrahara Metro station'
    );

    for (const line of transit.lines) {
      assert.ok(
        line.coords.length >= 30,
        `ITPL track ${line.id} must retain full curved OSM vertex fidelity (got ${line.coords.length} pts)`
      );
      // Every vertex stays along Whitefield/ITPL Main Road corridor north of ITPL center south edge
      const minLat = Math.min(...line.coords.map((c) => c[1]));
      assert.ok(minLat >= 12.9835, `ITPL track must bend north along Whitefield Rd, not cut south (minLat=${minLat})`);
    }

    const corridors = buildTransitCorridors(transit, 77.7366, 12.9854, 950);
    assert.equal(corridors.length, 2, 'ITPL corridors should remain clean 2-track pair after clipping');
    assert.ok(corridors.every((c) => c.elevated), 'Namma Metro Reach 1A should be elevated');
    assert.equal(corridors[0].accentColor, '#7e22ce', 'Purple Line should resolve to purple livery');
  });

  it('excludes under-construction metro routes from live passenger train simulation', () => {
    // ORR Blue Line Phase 2A and Kochi/Chennai Phase 2 are under construction (not open to public yet)
    for (const parkId of [
      'embassy-techvillage-blr',
      'prestige-tech-park-blr',
      'rmz-ecoworld-blr',
      'cessna-business-park-blr',
      'infopark-kochi',
      'dlf-ramapuram-chennai',
      'hiranandani-powai-mumbai',
      'elcot-sholinganallur-chennai',
      'tcs-gitanjali-kolkata',
    ]) {
      assert.equal(hasNearbyRailOrMetro(parkId), false, `${parkId} must not show unbuilt/testing metro trains as live`);
    }
  });

  it('includes newly verified operational metro corridors for added IT parks', () => {
    for (const parkId of [
      'mindspace-malad-mumbai',
      'olympia-tech-park-chennai',
      'salt-lake-sector-v-kolkata',
      'infocity-gandhinagar',
      'super-corridor-indore',
      'cerebrum-it-park-pune',
      'panchshil-balewadi-pune',
      'nehru-place-delhi',
      'okhla-cyber-park-delhi',
      'wtc-greater-noida',
      'peninsula-corporate-mumbai',
    ]) {
      assert.equal(hasNearbyRailOrMetro(parkId), true, `${parkId} should expose verified operational metro/rail`);
    }
    const aqua = buildTransitCorridors(getParkTransitData('cerebrum-it-park-pune'), 73.9106, 18.5446, 950);
    assert.equal(aqua[0].accentColor, '#0891b2', 'Pune Metro Line 2 Aqua Line should render aqua, not pink');
    const violet = buildTransitCorridors(getParkTransitData('nehru-place-delhi'), 77.2508, 28.5472, 950);
    assert.equal(violet[0].accentColor, '#7c3aed', 'Delhi Metro Violet Line should render violet');
  });

  it('keeps Electronic City Yellow Line pre-clipped with full curved OSM vertices', () => {
    const ecityTransit = getParkTransitData('electronic-city-bangalore');
    assert.equal(ecityTransit.lines.length, 2);
    assert.ok(ecityTransit.lines[0].coords.length >= 6, 'Electronic City Yellow Line retains real curve vertices');
    assert.ok(ecityTransit.lines[0].lengthM <= 1500, 'Electronic City track stays focused near the IT park');
  });

  it('spawns going and coming multi-car trains and advances them along tracks', () => {
    const transit = getParkTransitData('itpl-bangalore');
    const corridors = buildTransitCorridors(transit, 77.7366, 12.9854, 950);
    const trains = createInitialTrains(corridors, 12.9854);
    assert.ok(trains.length >= 2, 'Should spawn both incoming and outgoing trains');
    assert.ok(trains.some((t) => t.dir === 1) && trains.some((t) => t.dir === -1));

    const firstStart = trains[0].distM;
    const firstLon = trains[0].cars[0].lon;
    stepTransitTrains(trains, corridors, 12.9854, 0.25, 2);
    assert.notEqual(trains[0].distM, firstStart);
    assert.notEqual(trains[0].cars[0].lon, firstLon);
    assert.ok(trains[0].cars.length >= 3, 'Each train should have at least 3 articulated coaches');
    assert.equal(trains[0].cars[0].isFront, true);
    assert.equal(trains[0].cars[trains[0].cars.length - 1].isRear, true);
  });

  it('handles parks with zero nearby rail gracefully without crashing', () => {
    const empty = getParkTransitData('non-existent-park');
    assert.deepEqual(empty.lines, []);
    const corridors = buildTransitCorridors(empty, 77.6, 12.9);
    assert.deepEqual(corridors, []);
    assert.deepEqual(createInitialTrains(corridors, 12.9), []);
  });
});
