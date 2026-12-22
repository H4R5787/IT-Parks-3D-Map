import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleMapsUrl,
  buildStreetViewUrl,
  calculateFloorElevation,
  computeCameraDistanceForBuilding,
  estimateCampusStats,
  filterCampuses,
  formatCoordinates,
} from './campusUtils';
import type { Campus } from '../types/campus';

const sampleCampuses: Campus[] = [
  {
    id: 'tcs-1',
    name: 'TCS Siruseri — Techno Park',
    shortLabel: 'TCS Siruseri',
    company: 'TCS',
    city: 'Chennai',
    corridor: 'OMR IT Expressway',
    address: 'Siruseri, Chennai',
    lat: 12.8268,
    lng: 80.2194,
    archetype: 'butterfly',
    architecturalStyle: 'Twin Curved Glass Butterfly Wings',
    yearOpened: 2008,
    description: 'Test campus 1',
    signatureFeatures: [],
    floorPrograms: [],
    dimensions: { width: 132, depth: 72, height: 42, floors: 9, wings: 2, builtUpSqFt: 1250000 },
    palette: { glass: '#111', frame: '#222', podium: '#333', accent: '#444', water: '#555', roof: '#666' },
    previewCaption: '',
    brandColor: '#0369a1',
    sustainabilityNote: '',
  },
  {
    id: 'wipro-1',
    name: 'Wipro Kodathi — Sarjapur Campus',
    shortLabel: 'Wipro Sarjapur',
    company: 'Wipro',
    city: 'Bengaluru',
    corridor: 'Sarjapur Road',
    address: 'Sarjapur Road, Bengaluru',
    lat: 12.9073,
    lng: 77.6845,
    archetype: 'stepped_louvers',
    architecturalStyle: 'Stepped Precast Louver Terraces',
    yearOpened: 2012,
    description: 'Test campus 2',
    signatureFeatures: [],
    floorPrograms: [],
    dimensions: { width: 118, depth: 78, height: 38, floors: 8, wings: 3, builtUpSqFt: 980000 },
    palette: { glass: '#111', frame: '#222', podium: '#333', accent: '#444', water: '#555', roof: '#666' },
    previewCaption: '',
    brandColor: '#0f766e',
    sustainabilityNote: '',
  },
];

test('filterCampuses filters by company, city, and search text', () => {
  assert.equal(filterCampuses(sampleCampuses, { company: 'All', city: 'All', query: '' }).length, 2);
  assert.equal(filterCampuses(sampleCampuses, { company: 'TCS', city: 'All', query: '' })[0]?.id, 'tcs-1');
  assert.equal(filterCampuses(sampleCampuses, { company: 'All', city: 'Bengaluru', query: '' })[0]?.id, 'wipro-1');
  assert.equal(filterCampuses(sampleCampuses, { company: 'All', city: 'All', query: 'sarjapur' })[0]?.id, 'wipro-1');
  assert.equal(filterCampuses(sampleCampuses, { company: 'All', city: 'All', query: 'butterfly' })[0]?.id, 'tcs-1');
  assert.equal(filterCampuses(sampleCampuses, { company: 'TCS', city: 'Bengaluru', query: '' }).length, 0);
});

test('buildGoogleMapsUrl and buildStreetViewUrl encode coordinates properly', () => {
  const mapUrl = buildGoogleMapsUrl(12.8268, 80.2194, 'TCS Siruseri');
  assert.ok(mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='));
  assert.ok(mapUrl.includes('TCS%20Siruseri'));
  assert.ok(mapUrl.includes('12.82680'));

  const panoUrl = buildStreetViewUrl(12.9073, 77.6845);
  assert.equal(panoUrl, 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=12.90730,77.68450');
});

test('computeCameraDistanceForBuilding scales with building size and clamps bounds', () => {
  const small = computeCameraDistanceForBuilding(30, 30, 15);
  const large = computeCameraDistanceForBuilding(140, 90, 50);
  assert.ok(large > small);
  assert.ok(computeCameraDistanceForBuilding(2, 2, 2) >= 24);
  assert.ok(computeCameraDistanceForBuilding(500, 500, 400) <= 260);
});

test('calculateFloorElevation expands vertically with explodeFactor', () => {
  assert.equal(calculateFloorElevation(0, 3.5, 0, 8), 0);
  assert.equal(calculateFloorElevation(3, 3.5, 0, 8), 10.5);
  const exploded = calculateFloorElevation(3, 3.5, 1, 8);
  assert.ok(exploded > 20);
  // Clamping behavior beyond [0, 1]
  assert.equal(calculateFloorElevation(2, 4, -2, 6), 8);
  assert.equal(calculateFloorElevation(2, 4, 5, 6), calculateFloorElevation(2, 4, 1, 6));
});

test('estimateCampusStats calculates area, floor-to-floor height, and ratio', () => {
  const stats = estimateCampusStats(sampleCampuses[0]);
  assert.equal(stats.footprintSqM, 132 * 72);
  assert.equal(stats.floorToFloorHeightM, 4.7);
  assert.equal(stats.aspectRatio, 1.83);
  assert.equal(stats.formattedArea, '1.25M sq ft');

  const wiproStats = estimateCampusStats(sampleCampuses[1]);
  assert.equal(wiproStats.formattedArea, '980k sq ft');
});

test('formatCoordinates formats hemispheres cleanly', () => {
  assert.equal(formatCoordinates(12.8268, 80.2194), '12.8268° N, 80.2194° E');
  assert.equal(formatCoordinates(-33.8688, -118.2437), '33.8688° S, 118.2437° W');
});

test('filterCampuses supports newly added IT companies and cities', () => {
  const expanded: Campus[] = [
    ...sampleCampuses,
    {
      ...sampleCampuses[0],
      id: 'tcs-garima-park',
      name: 'TCS Garima Park — Gandhinagar',
      company: 'TCS',
      city: 'Gandhinagar',
      archetype: 'courtyard_quad',
      dimensions: { width: 130, depth: 108, height: 34, floors: 7, wings: 4, builtUpSqFt: 1120000 },
    },
    {
      ...sampleCampuses[0],
      id: 'amazon-hyd13',
      name: 'Amazon HYD13 — Nanakramguda Hyderabad',
      company: 'Amazon',
      city: 'Hyderabad',
      archetype: 'chamfered_tower',
      dimensions: { width: 88, depth: 76, height: 86, floors: 15, wings: 1, builtUpSqFt: 1850000 },
    },
    {
      ...sampleCampuses[0],
      id: 'microsoft-hyderabad',
      name: 'Microsoft IDC — Gachibowli Hyderabad',
      company: 'Microsoft',
      city: 'Hyderabad',
      archetype: 'biophilic_terraces',
      dimensions: { width: 132, depth: 86, height: 30, floors: 6, wings: 3, builtUpSqFt: 960000 },
    },
    {
      ...sampleCampuses[0],
      id: 'oracle-bengaluru',
      name: 'Oracle Tech Hub — Prestige Tech Park',
      company: 'Oracle',
      city: 'Bengaluru',
      archetype: 'diagrid_cantilever',
      dimensions: { width: 112, depth: 78, height: 58, floors: 13, wings: 3, builtUpSqFt: 980000 },
    },
    {
      ...sampleCampuses[0],
      id: 'ltimindtree-powai',
      name: 'LTIMindtree — Powai Mumbai',
      company: 'LTIMindtree',
      city: 'Mumbai',
      archetype: 'twin_bridge',
      dimensions: { width: 112, depth: 70, height: 50, floors: 11, wings: 2, builtUpSqFt: 820000 },
    },
  ];

  assert.equal(filterCampuses(expanded, { company: 'Amazon', city: 'All', query: '' })[0]?.id, 'amazon-hyd13');
  assert.equal(filterCampuses(expanded, { company: 'Microsoft', city: 'Hyderabad', query: '' })[0]?.id, 'microsoft-hyderabad');
  assert.equal(filterCampuses(expanded, { company: 'Oracle', city: 'Bengaluru', query: '' })[0]?.id, 'oracle-bengaluru');
  assert.equal(filterCampuses(expanded, { company: 'LTIMindtree', city: 'Mumbai', query: '' })[0]?.id, 'ltimindtree-powai');
  assert.equal(filterCampuses(expanded, { company: 'TCS', city: 'Gandhinagar', query: '' })[0]?.id, 'tcs-garima-park');
  assert.equal(estimateCampusStats(expanded[3]).formattedArea, '1.85M sq ft');
  assert.ok(computeCameraDistanceForBuilding(88, 76, 86) > computeCameraDistanceForBuilding(88, 76, 30));
});
