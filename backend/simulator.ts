import { device, Level, NumberSensor } from './device.config';

export type Fault = string | null;
export interface Measure {
  timestamp: number;
  readings: Record<string, number | boolean | null>;
  levels: Record<string, Level>;
  battery: number | null;
  status: Level;
  fault: Fault;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const RANK: Record<Level, number> = { ok: 0, warning: 1, critical: 2 };
const worst = (a: Level, b: Level): Level => (RANK[a] >= RANK[b] ? a : b);

function numberLevel(s: NumberSensor, v: number): Level {
  if ((s.criticalHigh !== undefined && v >= s.criticalHigh) ||
      (s.criticalLow !== undefined && v <= s.criticalLow)) return 'critical';
  if ((s.warningHigh !== undefined && v >= s.warningHigh) ||
      (s.warningLow !== undefined && v <= s.warningLow)) return 'warning';
  return 'ok';
}

export class Simulator {
  fault: Fault = null;
  battery = 100;
  history: Measure[] = [];
  private values: Record<string, number | boolean> = {};
  private timer?: NodeJS.Timeout;

  constructor(private rand: () => number = Math.random) {
    this.resetValues();
  }

  private resetValues() {
    device.sensors.forEach(s => (this.values[s.id] = s.start));
  }

  /** Déclenche une panne (id défini dans la config), durée optionnelle en ms. */
  setFault(type: Fault, durationMs?: number) {
    clearTimeout(this.timer);
    this.fault = type;
    if (type && durationMs) this.timer = setTimeout(() => (this.fault = null), durationMs);
  }

  reset() {
    clearTimeout(this.timer);
    this.fault = null;
    this.battery = 100;
    this.resetValues();
  }

  tick(): Measure {
    const fdef = device.faults.find(f => f.id === this.fault);
    const readings: Measure['readings'] = {};
    const levels: Measure['levels'] = {};
    let status: Level = 'ok';

    if (device.battery) {
      this.battery = clamp(this.battery - (fdef?.batteryDrain ?? device.battery.drain), 0, 100);
      if (this.battery <= 5) status = 'critical';
      else if (this.battery < device.battery.warningBelow) status = 'warning';
    }

    for (const s of device.sensors) {
      const effects = (fdef?.effects ?? []).filter(e => e.sensor === s.id);
      const muted = effects.some(e => e.mute);

      if (s.kind === 'number') {
        let v = (this.values[s.id] as number) + (this.rand() - 0.5) * (s.noise ?? 0.8);
        if (this.rand() < 0.02) v += (this.rand() - 0.5) * (s.max - s.min) * 0.15; // pic aléatoire
        for (const e of effects) {
          if (e.add !== undefined) v += e.add;
          if (typeof e.set === 'number') v = e.set;
        }
        v = clamp(v, s.min, s.max);
        this.values[s.id] = v;
        readings[s.id] = muted ? null : +v.toFixed(1);
        levels[s.id] = muted ? 'warning' : numberLevel(s, v);
      } else {
        let v = this.values[s.id] as boolean;
        if (this.rand() < (s.flipProbability ?? 0.01)) v = !v;
        for (const e of effects) if (e.set !== undefined) v = Boolean(e.set);
        this.values[s.id] = v;
        readings[s.id] = muted ? null : v;
        levels[s.id] = muted ? 'warning'
          : s.alertWhen !== undefined && v === s.alertWhen ? 'warning' : 'ok';
      }
      status = worst(status, levels[s.id]);
    }

    const m: Measure = {
      timestamp: Date.now(), readings, levels,
      battery: device.battery ? +this.battery.toFixed(1) : null,
      status, fault: this.fault,
    };
    this.history.push(m);
    if (this.history.length > 200) this.history.shift();
    return m;
  }
}