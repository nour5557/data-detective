// Règle de calcul du musée (fonction pure, sans base de données) :
//   places disponibles = capacité - somme des places réservées
// "excludedIds" contient les réservations exclues par une correction acceptée.

export const CALCULATION_RULE = {
  name: 'Places disponibles pour une visite guidée',
  formula: 'Places disponibles = Capacité de la visite − Σ places réservées',
  description:
    "Le musée additionne les places de toutes les réservations enregistrées pour la visite, puis soustrait ce total de la capacité de la salle.",
};

export function computeAvailability(capacity, bookings, excludedIds = new Set()) {
  const terms = bookings.map((b) => ({
    bookingId: b.id,
    reference: b.reference,
    seats: b.seats,
    included: !excludedIds.has(b.id),
  }));

  const reserved = terms.filter((t) => t.included).reduce((sum, t) => sum + t.seats, 0);
  const available = capacity - reserved;

  return {
    capacity,
    reserved,
    available,
    terms,
    expression: formatExpression(capacity, terms.filter((t) => t.included), available),
  };
}

// Exemple : "20 − (2 + 3 + 2 + 2 + 1) = 10"
export function formatExpression(capacity, includedTerms, available) {
  if (includedTerms.length === 0) return `${capacity} − 0 = ${available}`;
  const parts = includedTerms.map((t) => (t.seats < 0 ? `(${t.seats})` : String(t.seats)));
  return `${capacity} − (${parts.join(' + ')}) = ${available}`;
}
