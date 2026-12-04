// Cœur de Data Detective : lancer une enquête, la rouvrir, enregistrer une décision.
import { getDb } from '../db/database.js';
import * as repo from '../repositories/verificationRepository.js';
import { insertExclusion, listBookings, findTour } from '../repositories/tourRepository.js';
import { computeAvailability, CALCULATION_RULE } from '../domain/calculation.js';
import { detectAnomalies, isResolved, RULES_VERSION, ANOMALY_TYPES } from '../domain/anomalyDetector.js';
import { buildTourState, getTourOrFail, fingerprintOf } from './tourService.js';
import { validateDecisionInput } from '../utils/validation.js';
import { notFound, conflict, AppError } from '../utils/errors.js';

export const VERIFICATION_STATUSES = {
  a_decider: 'Décision attendue',
  en_revue: 'Laissée en revue',
  correction_acceptee: 'Correction acceptée',
  aucune_anomalie: 'Aucune anomalie',
};

const now = () => new Date().toISOString();

// Lance une vérification. Si les données n'ont pas changé depuis la dernière,
// on rouvre la même (pas de doublons inutiles dans l'historique).
export function runVerification(tourId) {
  const tour = getTourOrFail(tourId);
  const state = buildTourState(tour);

  if (state.latest && !state.isStale) {
    return { ...getVerificationDetail(state.latest.id), reused: true };
  }

  const { bookings, excludedIds } = state;
  const anomalies = detectAnomalies(tour, bookings).map((a) => ({ ...a, alreadyResolved: isResolved(a, excludedIds) }));
  const open = anomalies.filter((a) => !a.alreadyResolved);

  // Résultat d'origine = celui que l'application affiche aujourd'hui
  const originalCalc = computeAvailability(tour.capacity, bookings, excludedIds);
  // Résultat proposé = on rejoue le même calcul en excluant les lignes suspectes
  const proposedExcluded = new Set([...excludedIds, ...open.flatMap((a) => a.proposedExclusions)]);
  const proposedCalc = computeAvailability(tour.capacity, bookings, proposedExcluded);
  const rawCalc = computeAvailability(tour.capacity, bookings);

  const snapshot = {
    tour,
    bookings, // copie figée des données sources au moment de l'enquête
    previouslyExcludedIds: [...excludedIds],
    rule: CALCULATION_RULE,
    rawCalc,
    originalCalc,
    proposedCalc,
  };

  const create = getDb().transaction(() => {
    const id = repo.insertVerification({
      tour_id: tour.id,
      started_at: now(),
      data_fingerprint: state.fingerprint,
      original_value: originalCalc.available,
      proposed_value: proposedCalc.available,
      anomaly_count: open.length,
      status: open.length ? 'a_decider' : 'aucune_anomalie',
      rules_version: RULES_VERSION,
      snapshot_json: JSON.stringify(snapshot),
    });
    for (const a of anomalies) {
      repo.insertAnomaly({
        verification_id: id,
        type: a.type,
        severity: a.severity,
        title: a.title,
        explanation: a.explanation,
        evidence_json: JSON.stringify({ ...a.evidence, proposedExclusions: a.proposedExclusions }),
        impact: a.impact,
        already_resolved: a.alreadyResolved ? 1 : 0,
      });
    }
    return id;
  });

  return { ...getVerificationDetail(create()), reused: false };
}

// Explication en langage simple de la différence entre les deux résultats
function explainChange(original, proposed, openAnomalies) {
  const diff = proposed - original;
  if (openAnomalies.length === 0) return "Aucune anomalie ouverte : le résultat affiché est cohérent avec les données sources et la règle de calcul.";
  if (diff === 0)
    return "Les anomalies détectées ne changent pas le chiffre automatiquement : elles demandent une vérification humaine avant toute correction.";
  const causes = openAnomalies
    .filter((a) => a.impact !== 0)
    .map((a) => {
      if (a.type === 'doublon') return `${a.impact} place(s) de la réservation ${a.evidence.reference} étaient comptées en trop (doublon)`;
      if (a.type === 'places_invalides')
        return `la réservation ${a.evidence.reference} indiquait ${a.impact} place(s), une valeur impossible qui faussait le total`;
      return a.title;
    });
  const sign = diff > 0 ? `+${diff}` : `${diff}`;
  return (
    `Le résultat passe de ${original} à ${proposed} place(s) disponible(s) (${sign}) car ${causes.join(', et ')}. ` +
    `La règle de calcul ne change pas : seules les lignes suspectes sont retirées du calcul, elles restent visibles dans les données sources.`
  );
}

export function getVerificationDetail(id) {
  const v = repo.findVerification(id);
  if (!v) throw notFound('Vérification');

  const anomalies = repo.listAnomalies(id).map((a) => ({ ...a, typeLabel: ANOMALY_TYPES[a.type] ?? a.type }));
  const decisions = repo.listDecisions(id);
  const open = anomalies.filter((a) => !a.already_resolved);

  // Les données ont-elles changé depuis cette enquête ?
  const currentTour = findTour(v.tour_id);
  const isStale = !currentTour || fingerprintOf(currentTour, listBookings(v.tour_id)) !== v.data_fingerprint;

  const canDecide = !isStale && ['a_decider', 'en_revue'].includes(v.status);
  const canAccept = canDecide && open.some((a) => a.evidence.proposedExclusions.length > 0);

  const { snapshot } = v;
  const suspicious = new Set(open.flatMap((a) => a.evidence.bookingIds));
  const proposedExcluded = new Set(open.flatMap((a) => a.evidence.proposedExclusions));
  const previouslyExcluded = new Set(snapshot.previouslyExcludedIds);
  const rows = snapshot.bookings.map((b) => ({
    ...b,
    suspicious: suspicious.has(b.id),
    proposedExclusion: proposedExcluded.has(b.id),
    previouslyExcluded: previouslyExcluded.has(b.id),
    kept: open.some((a) => a.evidence.keptBookingId === b.id),
  }));

  const { snapshot: _s, ...verification } = v;
  return {
    verification: { ...verification, statusLabel: VERIFICATION_STATUSES[v.status] },
    tour: snapshot.tour,
    rule: snapshot.rule,
    bookings: rows,
    calculations: { raw: snapshot.rawCalc, original: snapshot.originalCalc, proposed: snapshot.proposedCalc },
    difference: v.proposed_value - v.original_value,
    changeExplanation: explainChange(v.original_value, v.proposed_value, open),
    anomalies,
    decisions,
    isStale,
    canDecide,
    canAccept,
  };
}

export function recordDecision(verificationId, body) {
  const input = validateDecisionInput(body);

  const save = getDb().transaction(() => {
    // On relit tout DANS la transaction : impossible de décider deux fois en même temps
    const detail = getVerificationDetail(verificationId);
    const { verification } = detail;

    if (detail.isStale)
      throw conflict('STALE_VERIFICATION', 'Les données sources ont changé depuis cette vérification. Relancez une vérification.');
    if (!['a_decider', 'en_revue'].includes(verification.status))
      throw conflict('ALREADY_DECIDED', `Cette vérification est déjà clôturée (${verification.statusLabel}).`);
    if (input.decision === 'accepter' && !detail.canAccept)
      throw new AppError(422, 'NOTHING_TO_ACCEPT', "Aucune correction automatique n'est proposée : laissez l'anomalie en revue.");

    const decision = repo.insertDecision({
      verification_id: verificationId,
      decision: input.decision,
      reason: input.reason,
      comment: input.comment,
      author: input.author,
      author_role: input.role,
      decided_at: now(),
    });

    if (input.decision === 'accepter') {
      for (const a of detail.anomalies.filter((x) => !x.already_resolved)) {
        for (const bookingId of a.evidence.proposedExclusions) {
          insertExclusion({ booking_id: bookingId, decision_id: decision.id, anomaly_type: a.type, created_at: decision.decided_at });
        }
      }
      repo.updateVerificationStatus(verificationId, 'correction_acceptee');
    } else {
      repo.updateVerificationStatus(verificationId, 'en_revue');
    }
    return decision;
  });

  const decision = save();
  return {
    message:
      decision.decision === 'accepter'
        ? 'Correction acceptée et enregistrée. Les données sources sont conservées telles quelles.'
        : "Anomalie laissée en revue. Le résultat d'origine reste affiché avec un avertissement.",
    decision,
    detail: getVerificationDetail(verificationId),
  };
}

export function listHistory() {
  return repo.listHistory().map((h) => ({ ...h, statusLabel: VERIFICATION_STATUSES[h.status] }));
}
