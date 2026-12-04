// Détection d'anomalies : 100 % déterministe, sans IA ni connexion internet.
// Entrée : une visite + ses réservations. Sortie : une liste d'anomalies avec preuves.
// Chaque anomalie peut proposer des réservations à exclure ("proposedExclusions").
// Une anomalie sans exclusion proposée ne peut PAS être corrigée automatiquement :
// elle demande obligatoirement une revue humaine.

export const RULES_VERSION = '1.0';

export const ANOMALY_TYPES = {
  doublon: 'Réservation en double',
  reference_en_conflit: 'Même référence, contenus différents',
  places_invalides: 'Nombre de places invalide',
  surreservation: 'Capacité dépassée',
};

const normalizeRef = (ref) => String(ref ?? '').trim().toUpperCase();
const secondsBetween = (a, b) => Math.abs(new Date(b) - new Date(a)) / 1000;

export function detectAnomalies(tour, bookings) {
  const anomalies = [];

  // Règle 1 et 2 : même référence enregistrée plusieurs fois
  const byReference = new Map();
  for (const b of bookings) {
    const key = normalizeRef(b.reference);
    if (!byReference.has(key)) byReference.set(key, []);
    byReference.get(key).push(b);
  }

  for (const [reference, rows] of byReference) {
    if (rows.length < 2) continue;
    const sorted = [...rows].sort((a, b) => a.id - b.id);
    const [first, ...others] = sorted;
    const identical = others.every(
      (r) => r.seats === first.seats && r.visitor_name.trim().toLowerCase() === first.visitor_name.trim().toLowerCase()
    );

    if (identical) {
      const gap = secondsBetween(first.recorded_at, sorted[sorted.length - 1].recorded_at);
      const impact = others.reduce((s, r) => s + r.seats, 0);
      anomalies.push({
        type: 'doublon',
        severity: 'critique',
        title: `La réservation ${reference} est comptée ${rows.length} fois`,
        explanation:
          `La référence ${reference} apparaît ${rows.length} fois avec le même visiteur (${first.visitor_name}) ` +
          `et le même nombre de places (${first.seats}). Une référence de réservation doit être unique : ` +
          `les places de ${reference} sont donc comptées ${rows.length} fois dans le calcul. ` +
          `La correction proposée garde le premier enregistrement (ligne #${first.id}) et exclut ` +
          `${others.length === 1 ? 'la copie' : 'les copies'} du calcul, sans rien supprimer.`,
        evidence: {
          reference,
          bookingIds: sorted.map((r) => r.id),
          keptBookingId: first.id,
          comparedFields: ['reference', 'visitor_name', 'seats', 'channel'],
          secondsBetweenRecords: gap,
          clues: [
            `Même référence : ${reference}`,
            `Même visiteur : ${first.visitor_name}`,
            `Même nombre de places : ${first.seats}`,
            gap <= 60
              ? `Enregistrées à ${gap} seconde${gap > 1 ? 's' : ''} d'intervalle (signe typique d'un double envoi du formulaire)`
              : `Enregistrées à ${Math.round(gap / 60)} minutes d'intervalle`,
          ],
        },
        proposedExclusions: others.map((r) => r.id),
        impact, // effet de la correction sur les places disponibles (+ = plus de places)
      });
    } else {
      anomalies.push({
        type: 'reference_en_conflit',
        severity: 'attention',
        title: `La référence ${reference} est utilisée pour des réservations différentes`,
        explanation:
          `La référence ${reference} apparaît ${rows.length} fois, mais avec des visiteurs ou des nombres de places différents. ` +
          `Impossible de savoir automatiquement laquelle est correcte : aucune correction automatique n'est proposée, ` +
          `une personne doit vérifier.`,
        evidence: {
          reference,
          bookingIds: sorted.map((r) => r.id),
          comparedFields: ['reference', 'visitor_name', 'seats'],
          clues: sorted.map((r) => `Ligne #${r.id} : ${r.visitor_name}, ${r.seats} place(s)`),
        },
        proposedExclusions: [],
        impact: 0,
      });
    }
  }

  // Règle 3 : nombre de places qui n'est pas un entier strictement positif
  for (const b of bookings) {
    if (!Number.isInteger(b.seats) || b.seats <= 0) {
      anomalies.push({
        type: 'places_invalides',
        severity: 'critique',
        title: `La réservation ${b.reference} indique ${b.seats} place(s)`,
        explanation:
          `Une réservation doit compter au moins 1 place. La valeur ${b.seats} est impossible : ` +
          (b.seats < 0
            ? `comme elle est négative, elle « rend » ${Math.abs(b.seats)} place(s) et gonfle artificiellement le nombre de places disponibles. `
            : `elle ne correspond à aucun visiteur réel. `) +
          `La correction proposée exclut cette ligne du calcul en attendant la bonne valeur.`,
        evidence: {
          reference: b.reference,
          bookingIds: [b.id],
          comparedFields: ['seats'],
          clues: [`Valeur enregistrée : ${b.seats}`, 'Valeur attendue : un entier ≥ 1', `Canal d'origine : ${b.channel}`],
        },
        proposedExclusions: [b.id],
        impact: b.seats, // exclure -2 retire 2 places disponibles
      });
    }
  }

  // Règle 4 : capacité dépassée une fois les autres corrections appliquées
  const excluded = new Set(anomalies.flatMap((a) => a.proposedExclusions));
  const reserved = bookings.filter((b) => !excluded.has(b.id)).reduce((s, b) => s + b.seats, 0);
  if (reserved > tour.capacity) {
    anomalies.push({
      type: 'surreservation',
      severity: 'critique',
      title: `${reserved} places réservées pour une capacité de ${tour.capacity}`,
      explanation:
        `Même après correction, il y a plus de places réservées (${reserved}) que de places dans la salle (${tour.capacity}). ` +
        `Le résultat serait négatif : il faut contacter des visiteurs ou ouvrir un créneau supplémentaire.`,
      evidence: {
        bookingIds: bookings.filter((b) => !excluded.has(b.id)).map((b) => b.id),
        comparedFields: ['seats'],
        clues: [`Capacité : ${tour.capacity}`, `Places réservées : ${reserved}`, `Dépassement : ${reserved - tour.capacity}`],
      },
      proposedExclusions: [],
      impact: 0,
    });
  }

  return anomalies;
}

// Une anomalie est "résolue" quand toutes ses exclusions proposées sont déjà appliquées.
export function isResolved(anomaly, excludedIds) {
  return anomaly.proposedExclusions.length > 0 && anomaly.proposedExclusions.every((id) => excludedIds.has(id));
}
