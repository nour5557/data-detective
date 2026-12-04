// Fonctions d'affichage (dates, libellés, couleurs) partagées par toutes les pages.

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return d.toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

export function plural(n, singular, pluralForm = `${singular}s`) {
  return `${n} ${Math.abs(n) > 1 ? pluralForm : singular}`;
}

export const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

// Statut d'un résultat de visite (tableau de bord)
export const TOUR_STATUS_TONE = {
  a_verifier: 'neutral',
  anomalie: 'danger',
  en_revue: 'warning',
  corrige: 'success',
  fiable: 'success',
};

// Statut d'une vérification (historique)
export const VERIFICATION_STATUS_TONE = {
  a_decider: 'danger',
  en_revue: 'warning',
  correction_acceptee: 'success',
  aucune_anomalie: 'info',
};

export const DECISION_LABELS = {
  accepter: 'Correction acceptée',
  revue: 'Laissée en revue',
};

export const ROLE_LABELS = {
  administrateur: 'Administrateur',
  responsable: 'Responsable',
  utilisateur: 'Utilisateur',
};
