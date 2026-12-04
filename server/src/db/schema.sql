-- =====================================================================
-- Data Detective - schéma SQLite
-- Musée des Réussites de l'Humanité 2006-2046 : visites guidées
-- =====================================================================

-- Visites guidées proposées par le musée (une visite = une salle + un créneau)
CREATE TABLE IF NOT EXISTS tours (
  id          INTEGER PRIMARY KEY,
  code        TEXT    NOT NULL UNIQUE,
  title       TEXT    NOT NULL,
  room        TEXT    NOT NULL,
  theme       TEXT    NOT NULL DEFAULT '',
  starts_at   TEXT    NOT NULL,
  capacity    INTEGER NOT NULL CHECK (capacity > 0)
);

-- Réservations = DONNÉES SOURCES. Elles ne sont jamais modifiées ni supprimées.
-- Pas de CHECK sur "seats" : des données importées peuvent être fausses,
-- c'est justement le rôle du détecteur d'anomalies de les repérer.
CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY,
  tour_id       INTEGER NOT NULL REFERENCES tours(id),
  reference     TEXT    NOT NULL,
  visitor_name  TEXT    NOT NULL,
  seats         INTEGER NOT NULL,
  channel       TEXT    NOT NULL DEFAULT 'guichet',
  recorded_at   TEXT    NOT NULL
);

-- Protection au niveau de la base : toute modification ou suppression est refusée.
CREATE TRIGGER IF NOT EXISTS bookings_are_read_only_update
BEFORE UPDATE ON bookings
BEGIN
  SELECT RAISE(ABORT, 'Les réservations sources sont en lecture seule');
END;

CREATE TRIGGER IF NOT EXISTS bookings_are_read_only_delete
BEFORE DELETE ON bookings
BEGIN
  SELECT RAISE(ABORT, 'Les réservations sources ne peuvent pas être supprimées');
END;

-- Une vérification = une enquête sur le résultat d'une visite à un instant donné.
-- snapshot_json garde une copie des données et des calculs au moment de l'enquête,
-- pour pouvoir rouvrir une vérification passée et comprendre ce qui s'est passé.
CREATE TABLE IF NOT EXISTS verifications (
  id                INTEGER PRIMARY KEY,
  tour_id           INTEGER NOT NULL REFERENCES tours(id),
  started_at        TEXT    NOT NULL,
  data_fingerprint  TEXT    NOT NULL,
  original_value    INTEGER NOT NULL,
  proposed_value    INTEGER NOT NULL,
  anomaly_count     INTEGER NOT NULL,
  status            TEXT    NOT NULL CHECK (status IN ('a_decider', 'en_revue', 'correction_acceptee', 'aucune_anomalie')),
  rules_version     TEXT    NOT NULL,
  snapshot_json     TEXT    NOT NULL
);

-- Anomalies trouvées pendant une vérification, avec leurs preuves.
CREATE TABLE IF NOT EXISTS anomalies (
  id               INTEGER PRIMARY KEY,
  verification_id  INTEGER NOT NULL REFERENCES verifications(id),
  type             TEXT    NOT NULL,
  severity         TEXT    NOT NULL CHECK (severity IN ('critique', 'attention')),
  title            TEXT    NOT NULL,
  explanation      TEXT    NOT NULL,
  evidence_json    TEXT    NOT NULL,
  impact           INTEGER NOT NULL,
  already_resolved INTEGER NOT NULL DEFAULT 0
);

-- Décisions humaines (journal d'audit) : on ajoute, on ne modifie jamais.
CREATE TABLE IF NOT EXISTS decisions (
  id               INTEGER PRIMARY KEY,
  verification_id  INTEGER NOT NULL REFERENCES verifications(id),
  decision         TEXT    NOT NULL CHECK (decision IN ('accepter', 'revue')),
  reason           TEXT    NOT NULL,
  comment          TEXT    NOT NULL DEFAULT '',
  author           TEXT    NOT NULL,
  author_role      TEXT    NOT NULL,
  decided_at       TEXT    NOT NULL
);

CREATE TRIGGER IF NOT EXISTS decisions_are_append_only_update
BEFORE UPDATE ON decisions
BEGIN
  SELECT RAISE(ABORT, 'Le journal des décisions ne peut pas être modifié');
END;

CREATE TRIGGER IF NOT EXISTS decisions_are_append_only_delete
BEFORE DELETE ON decisions
BEGIN
  SELECT RAISE(ABORT, 'Le journal des décisions ne peut pas être supprimé');
END;

-- Corrections acceptées : on n'efface pas la réservation, on note seulement
-- qu'elle est EXCLUE du calcul, avec la décision qui justifie cette exclusion.
CREATE TABLE IF NOT EXISTS booking_exclusions (
  id            INTEGER PRIMARY KEY,
  booking_id    INTEGER NOT NULL UNIQUE REFERENCES bookings(id),
  decision_id   INTEGER NOT NULL REFERENCES decisions(id),
  anomaly_type  TEXT    NOT NULL,
  created_at    TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bookings_tour ON bookings(tour_id);
CREATE INDEX IF NOT EXISTS idx_verifications_tour ON verifications(tour_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_verification ON anomalies(verification_id);
CREATE INDEX IF NOT EXISTS idx_decisions_verification ON decisions(verification_id);
