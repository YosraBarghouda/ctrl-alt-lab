# Ctrl+Alt+Lab : jumeau numérique d'un objet connecté

Module autonome (Angular + Node.js) pour le défi myDiL de la Nuit de l'Info 2026.
Aucun matériel : un simulateur Node.js génère des mesures réalistes, envoyées en SSE.

## Installation
```
npm install
npm run install:all
```

## Lancement
```
npm run dev      # API sur :3000, interface sur :4200
npm test         # tests du simulateur
```

## Changer d'objet
Modifiez uniquement `backend/device.config.ts` : nom, description, emoji, capteurs
(id, label, unité, min, max, valeur de départ, seuils warning/critical).
Toute l'interface se met à jour toute seule.

## API
- `GET /api/device` : description de l'objet
- `GET /api/stream` : flux SSE, une mesure par seconde
- `GET /api/history?limit=100` : dernières mesures
- `POST /api/simulate/fault` : `{ "type": "surchauffe|muet|batterie", "durationMs": 10000 }`
- `POST /api/simulate/reset` : retour à la normale
- `GET /` avec curl : version texte 80 colonnes

## Intégration
**Angular** : copier `device.service.ts` et `digital-twin.component.ts`, puis
`<app-digital-twin apiUrl="https://votre-api/api" />`.

**Iframe** : `<iframe src="https://module/?api=https://votre-api/api"></iframe>`.