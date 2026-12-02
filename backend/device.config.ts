export type Level = 'ok' | 'warning' | 'critical';

export interface NumberSensor {
  kind: 'number';
  id: string; label: string; unit: string;
  min: number; max: number; start: number;
  noise?: number;                      // amplitude du bruit (défaut 0.8)
  warningHigh?: number; criticalHigh?: number;
  warningLow?: number;  criticalLow?: number;
}
export interface BooleanSensor {
  kind: 'boolean';
  id: string; label: string; start: boolean;
  alertWhen?: boolean;                 // état considéré comme alerte
  trueLabel?: string; falseLabel?: string;
  flipProbability?: number;            // chance de changer d'état par seconde
}
export type Sensor = NumberSensor | BooleanSensor;

export interface FaultEffect {
  sensor: string;
  add?: number;                        // ajouté à chaque seconde
  set?: number | boolean;              // force la valeur
  mute?: boolean;                      // le capteur n'envoie plus rien
}
export interface FaultDef {
  id: string; label: string; emoji: string;
  effects: FaultEffect[];
  batteryDrain?: number;               // décharge par seconde pendant la panne
}
export interface DeviceConfig {
  name: string; description: string; emoji: string;
  battery: { drain: number; warningBelow: number } | null;   // null = pas de batterie
  sensors: Sensor[];
  faults: FaultDef[];
}

export const device: DeviceConfig = {
  name: 'Balise environnementale',
  description: 'Mesure la qualité de l’environnement',
  emoji: '📡',
  battery: { drain: 0.05, warningBelow: 15 },
  sensors: [
    { kind: 'number', id: 'temperature', label: 'Température', unit: '°C', min: 10, max: 45, start: 22, warningHigh: 32, criticalHigh: 38 },
    { kind: 'number', id: 'humidite', label: 'Humidité', unit: '%', min: 10, max: 100, start: 55, warningHigh: 80, criticalHigh: 90, warningLow: 20, criticalLow: 12 },
    { kind: 'boolean', id: 'porte', label: 'Boîtier', start: false, alertWhen: true, trueLabel: 'Ouvert', falseLabel: 'Fermé', flipProbability: 0.005 },
  ],
  faults: [
    { id: 'surchauffe', label: 'Surchauffe', emoji: '🔥', effects: [{ sensor: 'temperature', add: 1.5 }] },
    { id: 'muet', label: 'Capteur muet', emoji: '🔇', effects: [{ sensor: 'temperature', mute: true }, { sensor: 'humidite', mute: true }] },
    { id: 'batterie', label: 'Batterie faible', emoji: '🪫', batteryDrain: 1.5, effects: [] },
    { id: 'intrusion', label: 'Intrusion', emoji: '🚪', effects: [{ sensor: 'porte', set: true }] },
  ],
};