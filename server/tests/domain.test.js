// Tests unitaires de la règle de calcul et du détecteur (sans base de données).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAvailability } from '../src/domain/calculation.js';
import { detectAnomalies } from '../src/domain/anomalyDetector.js';

const tour = { id: 1, capacity: 20 };
const bookings = [
  { id: 1, reference: 'R001', visitor_name: 'A', seats: 2, channel: 'web', recorded_at: '2026-12-02T14:00:00' },
  { id: 2, reference: 'R002', visitor_name: 'B', seats: 3, channel: 'web', recorded_at: '2026-12-02T14:00:00' },
  { id: 3, reference: 'R003', visitor_name: 'C', seats: 2, channel: 'web', recorded_at: '2026-12-02T14:02:11' },
  { id: 4, reference: 'R003', visitor_name: 'C', seats: 2, channel: 'web', recorded_at: '2026-12-02T14:02:13' },
  { id: 5, reference: 'R004', visitor_name: 'D', seats: 1, channel: 'web', recorded_at: '2026-12-02T14:00:00' },
];

test('le calcul d’origine donne 10 places', () => {
  const r = computeAvailability(20, bookings);
  assert.equal(r.available, 10);
  assert.equal(r.expression, '20 − (2 + 3 + 2 + 2 + 1) = 10');
});

test('le doublon R003 est détecté et la correction donne 12 places', () => {
  const anomalies = detectAnomalies(tour, bookings);
  assert.equal(anomalies.length, 1);
  const [a] = anomalies;
  assert.equal(a.type, 'doublon');
  assert.deepEqual(a.evidence.bookingIds, [3, 4]);
  assert.equal(a.evidence.keptBookingId, 3);
  assert.deepEqual(a.proposedExclusions, [4]);
  assert.equal(a.impact, 2);
  const corrected = computeAvailability(20, bookings, new Set(a.proposedExclusions));
  assert.equal(corrected.available, 12);
  assert.equal(corrected.expression, '20 − (2 + 3 + 2 + 1) = 12');
});

test('le calcul ne modifie pas les données d’entrée', () => {
  const copy = structuredClone(bookings);
  computeAvailability(20, bookings, new Set([4]));
  detectAnomalies(tour, bookings);
  assert.deepEqual(bookings, copy);
});

test('une valeur négative est signalée', () => {
  const list = [
    { id: 1, reference: 'R101', visitor_name: 'A', seats: 4, channel: 'csv', recorded_at: '2026-01-01' },
    { id: 2, reference: 'R103', visitor_name: 'B', seats: -2, channel: 'csv', recorded_at: '2026-01-01' },
  ];
  const [a] = detectAnomalies({ capacity: 15 }, list);
  assert.equal(a.type, 'places_invalides');
  assert.equal(computeAvailability(15, list).available, 13);
  assert.equal(computeAvailability(15, list, new Set(a.proposedExclusions)).available, 11);
});

test('même référence mais contenu différent : pas de correction automatique', () => {
  const list = [
    { id: 1, reference: 'R010', visitor_name: 'A', seats: 2, channel: 'web', recorded_at: '2026-01-01' },
    { id: 2, reference: 'r010', visitor_name: 'Z', seats: 5, channel: 'web', recorded_at: '2026-01-02' },
  ];
  const [a] = detectAnomalies({ capacity: 20 }, list);
  assert.equal(a.type, 'reference_en_conflit');
  assert.deepEqual(a.proposedExclusions, []);
});

test('surréservation détectée', () => {
  const list = [{ id: 1, reference: 'R001', visitor_name: 'A', seats: 25, channel: 'web', recorded_at: '2026-01-01' }];
  const anomalies = detectAnomalies({ capacity: 20 }, list);
  assert.equal(anomalies[0].type, 'surreservation');
});

test('aucune réservation : aucune anomalie, toutes les places libres', () => {
  assert.deepEqual(detectAnomalies({ capacity: 10 }, []), []);
  assert.equal(computeAvailability(10, []).expression, '10 − 0 = 10');
});
