import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulator } from './simulator';
import { device } from './device.config';

test('les capteurs numériques restent dans leurs bornes', () => {
  const sim = new Simulator();
  for (let i = 0; i < 1000; i++) {
    const m = sim.tick();
    for (const s of device.sensors) {
      if (s.kind !== 'number') continue;
      const v = m.readings[s.id] as number;
      assert.ok(v >= s.min && v <= s.max, `${s.id} hors bornes : ${v}`);
    }
  }
});

test('chaque panne de la config produit des mesures valides', () => {
  for (const f of device.faults) {
    const sim = new Simulator();
    sim.setFault(f.id);
    for (let i = 0; i < 100; i++) {
      const m = sim.tick();
      assert.ok(['ok', 'warning', 'critical'].includes(m.status), `panne ${f.id}`);
    }
  }
});

test('une panne "muet" rend le capteur nul', () => {
  const f = device.faults.find(x => x.effects.some(e => e.mute));
  if (!f) return;
  const sim = new Simulator();
  sim.setFault(f.id);
  const m = sim.tick();
  const target = f.effects.find(e => e.mute)!.sensor;
  assert.equal(m.readings[target], null);
});

test('reset remet tout à la normale', () => {
  const sim = new Simulator();
  sim.setFault(device.faults[0].id);
  for (let i = 0; i < 10; i++) sim.tick();
  sim.reset();
  assert.equal(sim.battery, 100);
  assert.equal(sim.fault, null);
});