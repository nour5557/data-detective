// Point d'entrée du serveur : "npm run dev -w server" ou "npm start".
import { createApp } from './app.js';
import { getDb } from './db/database.js';

const PORT = Number(process.env.PORT) || 3001;

getDb(); // crée la base et les données de démo au premier lancement
createApp().listen(PORT, () => {
  console.log(`Data Detective API prête sur http://localhost:${PORT}/api`);
});
