// Logique métier autour d'une visite : résultat affiché, anomalies en direct, statut.
import crypto from 'node:crypto';
import * as tours from '../repositories/tourRepository.js';
import { findLatestVerificationForTour } from '../repositories/verificationRepository.js';
import { computeAvailability } from '../domain/calculation.js';
import { detectAnomalies, isResolved } from '../domain/anomalyDetector.js';
import { validateBookingInput } from '../utils/validation.js';
import { notFound } from '../utils/errors.js';

export const TOUR_STATUSES = {
  a_verifier: 'Non vérifié',
  anomalie: 'Anomalie à traiter',
  en_revue: 'En revue',
  corrige: 'Correction validée',
  fiable: 'Vérifié, aucune anomalie',
};

// Empreinte des données sources : si elle change, une ancienne vérification n'est plus à jour.
export function fingerprintOf(tour, bookings) {
  const payload = JSON.stringify({
    capacity: tour.capacity,
    bookings: bookings.map((b) => [b.id, b.reference, b.visitor_name, b.seats]),
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function getTourOrFail(id) {
  const tour = tours.findTour(id);
  if (!tour) throw notFound('Visite');
  return tour;
}

// Toutes les infos "vivantes" d'une visite, calculées à partir de la base
export function buildTourState(tour) {
  const bookings = tours.listBookings(tour.id);
  const exclusions = tours.listExclusions(tour.id);
  const excludedIds = new Set(exclusions.map((e) => e.booking_id));

  const raw = computeAvailability(tour.capacity, bookings);
  const displayed = computeAvailability(tour.capacity, bookings, excludedIds);
  const anomalies = detectAnomalies(tour, bookings).map((a) => ({ ...a, resolved: isResolved(a, excludedIds) }));
  const unresolved = anomalies.filter((a) => !a.resolved);

  const latest = findLatestVerificationForTour(tour.id);
  const fingerprint = fingerprintOf(tour, bookings);
  const isStale = Boolean(latest) && latest.data_fingerprint !== fingerprint;

  let status;
  if (!latest || isStale) status = 'a_verifier';
  else if (unresolved.length > 0) status = latest.status === 'en_revue' ? 'en_revue' : 'anomalie';
  else if (excludedIds.size > 0) status = 'corrige';
  else status = 'fiable';

  return { tour, bookings, exclusions, excludedIds, raw, displayed, anomalies, unresolved, latest, fingerprint, isStale, status };
}

export function summarizeTour(tour) {
  const s = buildTourState(tour);
  return {
    ...tour,
    bookingCount: s.bookings.length,
    reserved: s.displayed.reserved,
    originalResult: s.raw.available, // résultat brut calculé sur les données sources
    displayedResult: s.displayed.available, // résultat affiché (avec corrections acceptées)
    isCorrected: s.excludedIds.size > 0,
    anomalyCount: s.unresolved.length,
    resolvedAnomalyCount: s.anomalies.length - s.unresolved.length,
    worstSeverity: s.unresolved.some((a) => a.severity === 'critique') ? 'critique' : s.unresolved.length ? 'attention' : null,
    status: s.status,
    statusLabel: TOUR_STATUSES[s.status],
    latestVerificationId: s.latest?.id ?? null,
    latestVerificationAt: s.latest?.started_at ?? null,
    isStale: s.isStale,
  };
}

export function listTourSummaries() {
  return tours.listTours().map(summarizeTour);
}

export function getTourDetail(id) {
  const tour = getTourOrFail(id);
  const s = buildTourState(tour);
  const suspicious = new Set(s.unresolved.flatMap((a) => a.evidence.bookingIds));
  const exclusionByBooking = new Map(s.exclusions.map((e) => [e.booking_id, e]));
  return {
    summary: summarizeTour(tour),
    bookings: s.bookings.map((b) => ({
      ...b,
      suspicious: suspicious.has(b.id),
      exclusion: exclusionByBooking.get(b.id) ?? null,
    })),
    calculation: { raw: s.raw, displayed: s.displayed },
  };
}

export function addBooking(tourId, body) {
  getTourOrFail(tourId);
  const input = validateBookingInput(body);
  return tours.insertBooking({ ...input, tour_id: tourId, recorded_at: new Date().toISOString() });
}
