// Commande "npm run seed" : remet la base de démonstration à zéro.
import { resetDatabase, closeDb } from './database.js';

resetDatabase();
closeDb();
console.log('Base de démonstration réinitialisée (4 visites, 11 réservations).');
