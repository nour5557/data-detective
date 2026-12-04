// Accès aux données : visites, réservations et exclusions (lecture + ajout uniquement).
import { getDb } from '../db/database.js';

export function listTours() {
  return getDb().prepare('SELECT * FROM tours ORDER BY starts_at, id').all();
}

export function findTour(id) {
  return getDb().prepare('SELECT * FROM tours WHERE id = ?').get(id) ?? null;
}

export function listBookings(tourId) {
  return getDb().prepare('SELECT * FROM bookings WHERE tour_id = ? ORDER BY id').all(tourId);
}

export function countBookings() {
  return getDb().prepare('SELECT COUNT(*) AS n FROM bookings').get().n;
}

export function insertBooking(booking) {
  const { lastInsertRowid } = getDb()
    .prepare(
      `INSERT INTO bookings (tour_id, reference, visitor_name, seats, channel, recorded_at)
       VALUES (@tour_id, @reference, @visitor_name, @seats, @channel, @recorded_at)`
    )
    .run(booking);
  return getDb().prepare('SELECT * FROM bookings WHERE id = ?').get(lastInsertRowid);
}

// Exclusions d'une visite, avec la décision qui les justifie
export function listExclusions(tourId) {
  return getDb()
    .prepare(
      `SELECT e.*, d.reason, d.decided_at, d.author, d.verification_id
       FROM booking_exclusions e
       JOIN bookings b ON b.id = e.booking_id
       JOIN decisions d ON d.id = e.decision_id
       WHERE b.tour_id = ?`
    )
    .all(tourId);
}

export function insertExclusion({ booking_id, decision_id, anomaly_type, created_at }) {
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO booking_exclusions (booking_id, decision_id, anomaly_type, created_at)
       VALUES (?, ?, ?, ?)`
    )
    .run(booking_id, decision_id, anomaly_type, created_at);
}
