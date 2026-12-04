// Accès aux données : vérifications, anomalies et décisions (journal d'audit).
import { getDb } from '../db/database.js';

const parseVerification = (row) => (row ? { ...row, snapshot: JSON.parse(row.snapshot_json), snapshot_json: undefined } : null);
const parseAnomaly = (row) => ({
  ...row,
  already_resolved: Boolean(row.already_resolved),
  evidence: JSON.parse(row.evidence_json),
  evidence_json: undefined,
});

export function insertVerification(v) {
  const { lastInsertRowid } = getDb()
    .prepare(
      `INSERT INTO verifications
        (tour_id, started_at, data_fingerprint, original_value, proposed_value, anomaly_count, status, rules_version, snapshot_json)
       VALUES (@tour_id, @started_at, @data_fingerprint, @original_value, @proposed_value, @anomaly_count, @status, @rules_version, @snapshot_json)`
    )
    .run(v);
  return Number(lastInsertRowid);
}

export function insertAnomaly(a) {
  getDb()
    .prepare(
      `INSERT INTO anomalies (verification_id, type, severity, title, explanation, evidence_json, impact, already_resolved)
       VALUES (@verification_id, @type, @severity, @title, @explanation, @evidence_json, @impact, @already_resolved)`
    )
    .run(a);
}

export function findVerification(id) {
  return parseVerification(getDb().prepare('SELECT * FROM verifications WHERE id = ?').get(id));
}

export function findLatestVerificationForTour(tourId) {
  return parseVerification(
    getDb().prepare('SELECT * FROM verifications WHERE tour_id = ? ORDER BY id DESC LIMIT 1').get(tourId)
  );
}

export function listAnomalies(verificationId) {
  return getDb().prepare('SELECT * FROM anomalies WHERE verification_id = ? ORDER BY id').all(verificationId).map(parseAnomaly);
}

export function listDecisions(verificationId) {
  return getDb().prepare('SELECT * FROM decisions WHERE verification_id = ? ORDER BY id').all(verificationId);
}

export function insertDecision(d) {
  const { lastInsertRowid } = getDb()
    .prepare(
      `INSERT INTO decisions (verification_id, decision, reason, comment, author, author_role, decided_at)
       VALUES (@verification_id, @decision, @reason, @comment, @author, @author_role, @decided_at)`
    )
    .run(d);
  return getDb().prepare('SELECT * FROM decisions WHERE id = ?').get(lastInsertRowid);
}

export function updateVerificationStatus(id, status) {
  getDb().prepare('UPDATE verifications SET status = ? WHERE id = ?').run(status, id);
}

// Historique : chaque vérification avec sa visite et sa dernière décision
export function listHistory() {
  return getDb()
    .prepare(
      `SELECT v.id, v.tour_id, v.started_at, v.original_value, v.proposed_value, v.anomaly_count, v.status,
              t.code AS tour_code, t.title AS tour_title, t.room AS tour_room,
              (SELECT GROUP_CONCAT(title, ' | ') FROM anomalies a WHERE a.verification_id = v.id AND a.already_resolved = 0) AS anomaly_titles,
              d.decision, d.reason, d.comment, d.author, d.author_role, d.decided_at,
              (SELECT COUNT(*) FROM decisions x WHERE x.verification_id = v.id) AS decision_count
       FROM verifications v
       JOIN tours t ON t.id = v.tour_id
       LEFT JOIN decisions d ON d.id = (SELECT MAX(id) FROM decisions WHERE verification_id = v.id)
       ORDER BY COALESCE(d.decided_at, v.started_at) DESC, v.id DESC`
    )
    .all();
}

export function countDecisions(decision) {
  return getDb().prepare('SELECT COUNT(*) AS n FROM decisions WHERE decision = ?').get(decision).n;
}

// Fil d'activité récente (vérifications lancées + décisions prises)
export function listRecentActivity(limit = 6) {
  return getDb()
    .prepare(
      `SELECT * FROM (
         SELECT 'verification' AS kind, v.id AS verification_id, v.started_at AS at, v.status, v.anomaly_count,
                NULL AS decision, NULL AS reason, NULL AS author, t.code AS tour_code, t.title AS tour_title
         FROM verifications v JOIN tours t ON t.id = v.tour_id
         UNION ALL
         SELECT 'decision', d.verification_id, d.decided_at, v.status, v.anomaly_count,
                d.decision, d.reason, d.author, t.code, t.title
         FROM decisions d JOIN verifications v ON v.id = d.verification_id JOIN tours t ON t.id = v.tour_id
       ) ORDER BY at DESC LIMIT ?`
    )
    .all(limit);
}
