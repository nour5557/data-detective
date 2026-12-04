// Connexion unique à la base SQLite + création du schéma + données de démo.
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedDemoData } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(here, '../../data/data-detective.sqlite');

let db = null;

export function getDb() {
  if (db) return db;
  const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  createSchema(db);

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM tours').get();
  if (count === 0) seedDemoData(db);
  return db;
}

export function createSchema(database) {
  const sql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
  database.exec(sql);
}

// Remet la base dans son état de démonstration (réservé à la démo / au jury).
// DROP TABLE ne déclenche pas les triggers : les protections restent valables
// pour l'application, seule cette remise à zéro explicite peut tout effacer.
export function resetDatabase() {
  const database = getDb();
  database.pragma('foreign_keys = OFF');
  database.exec(`
    DROP TABLE IF EXISTS booking_exclusions;
    DROP TABLE IF EXISTS decisions;
    DROP TABLE IF EXISTS anomalies;
    DROP TABLE IF EXISTS verifications;
    DROP TABLE IF EXISTS bookings;
    DROP TABLE IF EXISTS tours;
  `);
  database.pragma('foreign_keys = ON');
  createSchema(database);
  seedDemoData(database);
}

export function closeDb() {
  if (db) db.close();
  db = null;
}
