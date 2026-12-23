import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getParkOsmStats, OSM_PARK_DATA, REAL_IT_PARKS } from './index';
import { LAZY_OSM_PARKS } from './loaders';

describe('REAL_IT_PARKS data integrity', () => {
  it('includes all Top 10 verified Bengaluru IT parks', () => {
    const bengaluru = REAL_IT_PARKS.filter((p) => p.city === 'Bengaluru');
    assert.equal(bengaluru.length, 10, `Expected 10 Bengaluru IT parks, got ${bengaluru.length}`);
    for (const requiredId of [
      'itpl-bangalore',
      'manyata-bangalore',
      'electronic-city-bangalore',
      'embassy-techvillage-blr',
      'embassy-golflinks-blr',
      'bagmane-tech-park-blr',
      'prestige-tech-park-blr',
      'rmz-ecoworld-blr',
      'cessna-business-park-blr',
      'global-village-blr',
    ]) {
      assert.ok(
        bengaluru.some((p) => p.id === requiredId),
        `Missing required Bengaluru park ${requiredId}`
      );
    }
  });

  it('covers 21 Indian states and union territories with exactly 100 verified IT parks and India bounds', () => {
    const states = new Set(REAL_IT_PARKS.map((p) => p.state));
    assert.ok(states.size >= 21, `Expected >= 21 states/UTs, got ${states.size}`);
    assert.equal(REAL_IT_PARKS.length, 100, `Expected exactly 100 IT parks, got ${REAL_IT_PARKS.length}`);
    const ids = new Set<string>();
    for (const park of REAL_IT_PARKS) {
      assert.ok(!ids.has(park.id), `Duplicate park id: ${park.id}`);
      ids.add(park.id);
      assert.ok(park.state.trim().length > 0, `${park.id} missing state`);
      assert.ok(park.city.trim().length > 0, `${park.id} missing city`);
      assert.ok(park.verifiedCompanies.length > 0, `${park.id} missing verifiedCompanies`);
      assert.ok(park.dataNote.trim().length > 10, `${park.id} missing dataNote`);
      assert.ok(park.lat >= 6 && park.lat <= 37, `${park.id} lat out of India bounds: ${park.lat}`);
      assert.ok(park.lng >= 68 && park.lng <= 98, `${park.id} lng out of India bounds: ${park.lng}`);
      assert.ok(
        Boolean(OSM_PARK_DATA[park.id] || LAZY_OSM_PARKS[park.id]),
        `${park.id} has no eager or lazy OSM dataset registered`
      );
      const stats = getParkOsmStats(park.id);
      assert.ok(stats.roads > 0 || stats.buildings > 0, `${park.id} dataset is completely empty`);
    }
  });
});
