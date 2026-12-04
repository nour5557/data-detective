// Indicateurs de qualité des données + tableau de bord.
import { listTours } from '../repositories/tourRepository.js';
import { countDecisions, listRecentActivity } from '../repositories/verificationRepository.js';
import { buildTourState, summarizeTour } from './tourService.js';

export const INDEX_DEFINITION = {
  name: 'Indice interne de cohérence',
  formula: 'Indice = (réservations sans anomalie ouverte ÷ total des réservations) × 100',
  disclaimer:
    "Indicateur interne et indicatif : il mesure la part des lignes sur lesquelles aucune anomalie n'est ouverte. Ce n'est pas une mesure scientifique de la fiabilité ni de la « vérité » des données.",
};

const RELIABILITY = {
  fiable: { label: 'Fiable', tone: 'success', hint: 'Tous les résultats ont été vérifiés et aucune anomalie ne reste ouverte.' },
  a_surveiller: { label: 'À surveiller', tone: 'warning', hint: 'Au moins une anomalie est ouverte : certains résultats affichés peuvent être faux.' },
  non_verifie: { label: 'Non vérifiée', tone: 'neutral', hint: "Aucune anomalie ouverte, mais certains résultats n'ont pas encore été vérifiés." },
};

export function computeIndicators() {
  const states = listTours().map(buildTourState);
  const totalBookings = states.reduce((s, st) => s + st.bookings.length, 0);
  const affected = new Set(states.flatMap((st) => st.unresolved.flatMap((a) => a.evidence.bookingIds)));
  const openAnomalies = states.reduce((s, st) => s + st.unresolved.length, 0);
  const inReview = states.filter((st) => st.status === 'en_revue').reduce((s, st) => s + st.unresolved.length, 0);

  let reliability = 'fiable';
  if (openAnomalies > 0) reliability = 'a_surveiller';
  else if (states.some((st) => st.status === 'a_verifier' && st.bookings.length > 0)) reliability = 'non_verifie';

  return {
    anomaliesDetected: states.reduce((s, st) => s + st.anomalies.length, 0),
    openAnomalies,
    awaitingReview: openAnomalies,
    leftInReview: inReview,
    acceptedCorrections: countDecisions('accepter'),
    reviewDecisions: countDecisions('revue'),
    resultsVerified: states.filter((st) => st.latest && !st.isStale).length,
    resultsTotal: states.length,
    totalBookings,
    affectedBookings: affected.size,
    coherenceIndex: totalBookings === 0 ? null : Math.round((100 * (totalBookings - affected.size)) / totalBookings),
    indexDefinition: INDEX_DEFINITION,
    reliability: { code: reliability, ...RELIABILITY[reliability] },
  };
}

export function getDashboard() {
  const tours = listTours().map(summarizeTour);
  // Résultat mis en avant : la visite principale de la démonstration (la première)
  const featured = tours[0] ?? null;
  return {
    museum: {
      name: 'Musée des Réussites de l’Humanité',
      period: '2006 – 2046',
      module: 'Billetterie des visites guidées',
    },
    featured,
    tours,
    indicators: computeIndicators(),
    recentActivity: listRecentActivity(6),
  };
}
