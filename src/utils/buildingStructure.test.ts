import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBuildingStructure,
  computeFootprintPrincipalAxis,
  estimateTypologyLevels,
} from './buildingStructure';

describe('buildingStructure real-life typology & silhouette classification', () => {
  it('assigns realistic roof silhouettes & facades for diverse Indian building types', () => {
    const station = classifyBuildingStructure({ name: 'Turbhe', btype: 'train_station', levels: 2, areaSqM: 26544 });
    assert.equal(station.roofForm, 'barrel_vault');
    assert.equal(station.facadeArchetype, 'station_canopy');
    assert.equal(station.allowsFlatRoofUnits, false);

    const gec2 = classifyBuildingStructure({ name: 'GEC2', btype: 'office', levels: 3, areaSqM: 21367 });
    assert.equal(gec2.roofForm, 'dome_classical');
    assert.equal(gec2.facadeArchetype, 'institutional');

    const warehouse = classifyBuildingStructure({ name: '', btype: 'industrial', levels: 1, areaSqM: 12000 });
    assert.equal(warehouse.roofForm, 'pitched_gable');
    assert.equal(warehouse.facadeArchetype, 'industrial_metal');

    const dc = classifyBuildingStructure({ name: 'Colt Data Center', btype: 'office', levels: 3, areaSqM: 38928 });
    assert.equal(dc.facadeArchetype, 'data_center');

    const hall = classifyBuildingStructure({ name: 'Hall 1', btype: 'office', levels: 2, areaSqM: 18482 });
    assert.equal(hall.roofForm, 'barrel_vault');

    const mlcp = classifyBuildingStructure({ name: 'MLCP', btype: 'parking', levels: 5, areaSqM: 4200 });
    assert.equal(mlcp.roofForm, 'open_deck');
    assert.equal(mlcp.facadeArchetype, 'parking_deck');

    const mall = classifyBuildingStructure({ name: 'Phoenix Avenue of Stars', btype: 'retail', levels: 4, areaSqM: 36853 });
    assert.equal(mall.roofForm, 'atrium_skylight');

    const house = classifyBuildingStructure({ name: '', btype: 'house', levels: 2, areaSqM: 160 });
    assert.equal(house.roofForm, 'hipped_house');
    assert.equal(house.facadeArchetype, 'apartments_warm');

    const tower = classifyBuildingStructure({ name: 'Lodha World Towers', btype: 'office', levels: 76, areaSqM: 24582, isCore: true });
    assert.equal(tower.roofForm, 'tiered_tower');
    assert.equal(tower.hasHelipad, true);
    assert.equal(tower.hasCrownFins, true);
  });

  it('calibrates estimated heights by real typology instead of raw area alone', () => {
    assert.ok(estimateTypologyLevels('Turbhe', 'train_station', 26544).levels <= 2);
    assert.ok(estimateTypologyLevels('AMUL BANAS DAIRY', 'office', 20582).levels <= 2);
    assert.ok(estimateTypologyLevels('Colt Data Center', 'office', 38928).levels <= 3);
    assert.ok(estimateTypologyLevels('Hall 1', 'office', 18482).levels <= 2);
    assert.ok(estimateTypologyLevels('Phoenix Avenue of Stars', 'retail', 36853).levels <= 4);
    assert.ok(estimateTypologyLevels('Vishwa Bharati Public School', 'school', 16474).levels <= 4);
    assert.ok(estimateTypologyLevels('', 'industrial', 15127).levels <= 2);
    assert.ok(estimateTypologyLevels('', 'house', 150).levels <= 2);
  });

  it('computes principal axis orientation along longest building span', () => {
    const rect = [
      { x: -30, z: -10 },
      { x: 30, z: -10 },
      { x: 30, z: 10 },
      { x: -30, z: 10 },
    ];
    const axis = computeFootprintPrincipalAxis(rect);
    assert.ok(Math.abs(axis.lengthM - 60) < 0.5);
    assert.ok(Math.abs(axis.widthM - 20) < 0.5);
    assert.ok(Math.abs(Math.sin(axis.angle)) < 0.05);

    const theta = (35 * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const offX = 12;
    const offZ = -8;
    const rotated = rect.map((p) => ({
      x: p.x * cos - p.z * sin + offX,
      z: p.x * sin + p.z * cos + offZ,
    }));
    const rotAxis = computeFootprintPrincipalAxis(rotated);
    assert.ok(Math.abs(rotAxis.lengthM - 60) < 0.5);
    assert.ok(Math.abs(rotAxis.widthM - 20) < 0.5);
    assert.ok(Math.abs(rotAxis.cx - offX) < 0.2);
    assert.ok(Math.abs(rotAxis.cz - offZ) < 0.2);
    assert.ok(Math.abs(Math.sin(rotAxis.angle - theta)) < 0.05);
  });
});

