// Création de l'application Express (séparée de index.js pour pouvoir la tester).
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import apiRouter from './routes/api.js';
import { AppError } from './utils/errors.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, '../../client/dist');

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  app.use('/api', apiRouter);
  app.use('/api', (req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route API inconnue.' } }));

  // En production, Express sert aussi l'interface React compilée
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  // Gestion centralisée des erreurs : toujours une réponse JSON claire
  app.use((err, req, res, next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Le corps de la requête n’est pas un JSON valide.' } });
    }
    if (err?.code === 'SQLITE_CONSTRAINT_TRIGGER') {
      return res.status(403).json({ error: { code: 'READ_ONLY', message: err.message } });
    }
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Erreur interne du serveur.' } });
  });

  return app;
}
