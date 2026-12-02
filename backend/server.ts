import express from 'express';
import cors from 'cors';
import { device } from './device.config';
import { Simulator, Measure } from './simulator';

const app = express();
app.use(cors());
app.use(express.json());

const sim = new Simulator();
const clients = new Set<express.Response>();
const FAULT_IDS = device.faults.map(f => f.id);

setInterval(() => {
  const m = sim.tick();
  clients.forEach(c => c.write(`data: ${JSON.stringify(m)}\n\n`));
}, 1000);

// Battement de cœur : empêche les hébergeurs de couper la connexion SSE
setInterval(() => clients.forEach(c => c.write(': ping\n\n')), 15000);

// Version texte 80 colonnes pour curl (bonus défi "curl-moi ça")
function renderText(m?: Measure): string {
  const line = '='.repeat(80);
  const rows = device.sensors.map(s => {
    const v = m?.readings[s.id];
    let txt = '--';
    if (v !== null && v !== undefined) {
      txt = s.kind === 'boolean'
        ? (v ? (s.trueLabel ?? 'Oui') : (s.falseLabel ?? 'Non'))
        : `${v} ${s.unit}`;
    }
    return `${s.label.padEnd(20)} ${txt.padEnd(15)} [${(m?.levels[s.id] ?? 'ok').toUpperCase()}]`;
  });
  return [
    line, `${device.emoji} ${device.name}`, device.description, line,
    ...rows,
    ...(device.battery ? [`${'Batterie'.padEnd(20)} ${m?.battery ?? 0} %`] : []),
    `${'Statut'.padEnd(20)} ${(m?.status ?? 'ok').toUpperCase()}`,
    `${'Panne'.padEnd(20)} ${m?.fault ?? 'aucune'}`,
    line, '',
  ].join('\n');
}

app.get('/', (req, res) => {
  const ua = req.get('user-agent') ?? '';
  const accept = req.get('accept') ?? '';
  const isCli = /curl|wget|httpie/i.test(ua) || !accept.includes('text/html');
  if (isCli) return res.type('text/plain; charset=utf-8').send(renderText(sim.history.at(-1)));
  res.send('API Ctrl+Alt+Lab OK : voir /api/device');
});

app.get('/api/device', (_req, res) => res.json(device));
app.get('/api/history', (req, res) =>
  res.json(sim.history.slice(-Number(req.query.limit || 100))));

app.get('/api/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  clients.add(res);
  req.on('close', () => clients.delete(res));
});

app.post('/api/simulate/fault', (req, res) => {
  const { type, durationMs } = req.body;
  if (!FAULT_IDS.includes(type)) return res.status(400).json({ error: 'type invalide', allowed: FAULT_IDS });
  sim.setFault(type, durationMs ? Number(durationMs) : undefined);
  res.json({ fault: sim.fault });
});
app.post('/api/simulate/reset', (_req, res) => { sim.reset(); res.json({ ok: true }); });

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`API sur http://localhost:${PORT}`));