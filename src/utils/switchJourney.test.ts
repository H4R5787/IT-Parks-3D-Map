import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCurvedArc,
  computeJourneyMetrics,
  evaluateJourneyFrame,
  haversineDistanceKm,
  resolveBuildingWalkSegment,
  type JourneyEndpoints,
} from './switchJourney';

const BLR_TO_MUMBAI: JourneyEndpoints = {
  fromCompany: 'TCS',
  fromParkId: 'itpl-bangalore',
  fromParkName: 'ITPL Whitefield',
  fromCity: 'Bengaluru',
  fromLngLat: [77.7366, 12.9854],
  toCompany: 'BlackRock',
  toParkId: 'nesco-mumbai',
  toParkName: 'NESCO IT Park',
  toCity: 'Mumbai',
  toLngLat: [72.853, 19.1506],
  fromFixedLpa: 6.5,
  toFixedLpa: 24.0,
  hikePct: 269.2,
};

const BLR_TO_FLIPKART: JourneyEndpoints = {
  fromCompany: 'TCS',
  fromParkId: 'itpl-bangalore',
  fromParkName: 'ITPL Whitefield',
  fromCity: 'Bengaluru',
  fromLngLat: [77.7366, 12.9854],
  toCompany: 'Flipkart',
  toParkId: 'embassy-techvillage-blr',
  toParkName: 'Embassy TechVillage',
  toCity: 'Bengaluru',
  toLngLat: [77.6946, 12.9279],
  fromFixedLpa: 6.5,
  toFixedLpa: 21.0,
  hikePct: 223.1,
};

test('haversineDistanceKm accurately computes Bengaluru to Mumbai distance', () => {
  const dist = haversineDistanceKm(BLR_TO_MUMBAI.fromLngLat, BLR_TO_MUMBAI.toLngLat);
  assert.ok(dist > 800 && dist < 900, `expected ~850km, got ${dist}`);
});

test('computeJourneyMetrics selects flight for inter-city and drive for same-city switch', () => {
  const mumbai = computeJourneyMetrics(BLR_TO_MUMBAI);
  assert.equal(mumbai.mode, 'flight');
  assert.equal(mumbai.isInterCity, true);
  assert.ok(mumbai.arcCoords.length >= 60);

  const flipkart = computeJourneyMetrics(BLR_TO_FLIPKART);
  assert.equal(flipkart.mode, 'drive');
  assert.equal(flipkart.isInterCity, false);
  assert.ok(flipkart.distanceKm > 5 && flipkart.distanceKm < 20);
});

test('buildCurvedArc preserves exact start and end coordinates', () => {
  const arc = buildCurvedArc(BLR_TO_MUMBAI.fromLngLat, BLR_TO_MUMBAI.toLngLat, 40);
  assert.deepEqual(arc[0], BLR_TO_MUMBAI.fromLngLat);
  assert.deepEqual(arc[arc.length - 1], BLR_TO_MUMBAI.toLngLat);
});

test('evaluateJourneyFrame smoothly transitions exit -> travel -> enter acts', () => {
  const metrics = computeJourneyMetrics(BLR_TO_MUMBAI);
  const exitWalk = resolveBuildingWalkSegment(
    null,
    BLR_TO_MUMBAI.fromLngLat,
    'TCS',
    'ITPL Whitefield',
    'exit'
  );
  const enterWalk = resolveBuildingWalkSegment(
    null,
    BLR_TO_MUMBAI.toLngLat,
    'BlackRock',
    'NESCO IT Park',
    'enter'
  );

  const emerge = evaluateJourneyFrame(0.03, BLR_TO_MUMBAI, metrics, exitWalk, enterWalk);
  assert.equal(emerge.act, 'exit');
  assert.equal(emerge.avatarMode, 'walk-out');
  assert.equal(emerge.doorState, 'exit-open');
  assert.ok(emerge.avatarScale < 1, 'boy emerges from doorway scaling up');

  const walkOut = evaluateJourneyFrame(0.2, BLR_TO_MUMBAI, metrics, exitWalk, enterWalk);
  assert.equal(walkOut.act, 'exit');
  assert.equal(walkOut.avatarScale, 1);

  const mid = evaluateJourneyFrame(0.5, BLR_TO_MUMBAI, metrics, exitWalk, enterWalk);
  assert.equal(mid.act, 'travel');
  assert.equal(mid.avatarMode, 'fly');

  const walkIn = evaluateJourneyFrame(0.76, BLR_TO_MUMBAI, metrics, exitWalk, enterWalk);
  assert.equal(walkIn.act, 'enter');
  assert.equal(walkIn.avatarMode, 'walk-in');
  assert.equal(walkIn.avatarScale, 1);

  const inside = evaluateJourneyFrame(0.98, BLR_TO_MUMBAI, metrics, exitWalk, enterWalk);
  assert.equal(inside.act, 'enter');
  assert.equal(inside.doorState, 'inside');
  assert.ok(inside.avatarScale < 0.5, 'boy shrinks cleanly inside doorway');
  assert.ok(inside.speech.includes('BlackRock'));

  // Doorway & gate must be strictly outside (south of) the roof anchor so boy never clips inside building
  assert.ok(exitWalk.doorLngLat[1] < exitWalk.roofAnchorLngLat[1]);
  assert.ok(exitWalk.gateLngLat[1] < exitWalk.doorLngLat[1]);
  assert.ok(enterWalk.doorLngLat[1] < enterWalk.roofAnchorLngLat[1]);
  assert.ok(enterWalk.gateLngLat[1] < enterWalk.doorLngLat[1]);
});
