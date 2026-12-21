import test from 'node:test';
import assert from 'node:assert/strict';
import { IT_PARKS } from '../data/itParks';
import {
  createInitialPedestrians,
  createInitialVehicles,
  stepPedestrian,
  stepVehicle,
  summarizeParkStats,
} from './parkTraffic';

test('ITPL Bangalore dataset contains key companies and buildings', () => {
  const itpl = IT_PARKS.find((p) => p.id === 'itpl-bangalore');
  assert.ok(itpl);
  assert.ok(itpl.buildings.length >= 8);
  const companies = new Set(itpl.buildings.map((b) => b.company));
  assert.ok(companies.has('TCS'));
  assert.ok(companies.has('HCLTech'));
  assert.ok(companies.has('Wipro'));
  assert.ok(companies.has('Infosys'));
  assert.ok(companies.has('Google'));
});

test('vehicles move smoothly along roads and enter/exit building driveways', () => {
  const park = IT_PARKS[0];
  const vehicles = createInitialVehicles(park, 7);
  assert.equal(vehicles.length, park.vehicleCount);

  const v = vehicles[0];
  const startX = v.x;
  const startZ = v.z;
  stepVehicle(v, 0.5, park.buildings, 1);
  assert.ok(Math.hypot(v.x - startX, v.z - startZ) > 0.5);

  // Force entering -> parked -> exiting -> driving cycle
  const target = park.buildings.find((b) => b.id === v.targetBuildingId)!;
  v.state = 'entering';
  v.x = target.entranceX + 0.1;
  v.z = target.entranceZ;
  stepVehicle(v, 0.5, park.buildings, 1);
  assert.equal(v.state, 'parked');

  stepVehicle(v, 2.5, park.buildings, 1);
  assert.equal(v.state, 'exiting');

  v.x = target.drivewayX + 0.1;
  v.z = target.drivewayZ;
  stepVehicle(v, 0.5, park.buildings, 1);
  assert.equal(v.state, 'driving');
});

test('pedestrians walk between park plaza and building doors', () => {
  const park = IT_PARKS[0];
  const people = createInitialPedestrians(park, 11);
  assert.equal(people.length, park.pedestrianCount);

  const p = people[0];
  const initialDist = Math.hypot(p.targetX - p.x, p.targetZ - p.z);
  stepPedestrian(p, 0.4, park.buildings, park.centralPark, 1);
  const afterDist = Math.hypot(p.targetX - p.x, p.targetZ - p.z);
  assert.ok(afterDist < initialDist || p.state === 'inside');

  // Entering building then coming back out
  p.x = p.targetX;
  p.z = p.targetZ;
  stepPedestrian(p, 0.2, park.buildings, park.centralPark, 1);
  assert.equal(p.state, 'inside');
  stepPedestrian(p, 5.0, park.buildings, park.centralPark, 1);
  assert.equal(p.state, 'walking');
});

test('summarizeParkStats counts buildings, companies, and total floors', () => {
  const stats = summarizeParkStats(IT_PARKS[0]);
  assert.equal(stats.buildingCount, IT_PARKS[0].buildings.length);
  assert.ok(stats.companies.length >= 6);
  assert.ok(stats.totalFloors > 80);
});
