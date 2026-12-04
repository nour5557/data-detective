// Validation des entrées envoyées par le navigateur. On ne fait jamais confiance au client.
import { invalid } from './errors.js';

export function parseId(value, label = 'identifiant') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw invalid(`Le paramètre ${label} doit être un entier positif.`);
  return id;
}

const text = (value) => (typeof value === 'string' ? value.trim() : '');

export const DECISIONS = ['accepter', 'revue'];
export const ROLES = ['administrateur', 'responsable', 'utilisateur'];
export const CHANNELS = ['guichet', 'site web', 'téléphone', 'import CSV'];

export function validateDecisionInput(body) {
  const errors = {};
  const decision = text(body?.decision);
  const reason = text(body?.reason);
  const comment = text(body?.comment);
  const author = text(body?.author) || 'Anonyme';
  const role = text(body?.role) || 'utilisateur';
  const confirmed = body?.confirmed === true;

  if (!DECISIONS.includes(decision)) errors.decision = 'Choisissez « Accepter la correction » ou « Laisser en revue ».';
  if (reason.length < 3) errors.reason = 'Indiquez la raison de votre décision.';
  else if (reason.length > 200) errors.reason = 'La raison ne doit pas dépasser 200 caractères.';
  if (comment.length > 1000) errors.comment = 'Le commentaire ne doit pas dépasser 1000 caractères.';
  if (reason.toLowerCase().startsWith('autre') && comment.length < 5)
    errors.comment = 'Avec la raison « Autre », précisez votre décision dans le commentaire.';
  if (author.length > 80) errors.author = 'Le nom ne doit pas dépasser 80 caractères.';
  if (!ROLES.includes(role)) errors.role = 'Rôle inconnu.';
  if (decision === 'accepter' && !confirmed)
    errors.confirmed = "Confirmez d'abord que vous avez vérifié l'anomalie avant d'accepter la correction.";

  if (Object.keys(errors).length) throw invalid('Certains champs sont invalides.', errors);
  return { decision, reason, comment, author, role, confirmed };
}

export function validateBookingInput(body) {
  const errors = {};
  const reference = text(body?.reference).toUpperCase();
  const visitor_name = text(body?.visitor_name);
  const seats = Number(body?.seats);
  const channel = text(body?.channel) || 'guichet';

  if (!/^R\d{3,6}$/.test(reference)) errors.reference = 'Format attendu : R suivi de 3 à 6 chiffres (ex. R005).';
  if (visitor_name.length < 2 || visitor_name.length > 80) errors.visitor_name = 'Le nom doit contenir entre 2 et 80 caractères.';
  if (!Number.isInteger(seats) || seats < 1 || seats > 50) errors.seats = 'Le nombre de places doit être un entier entre 1 et 50.';
  if (!CHANNELS.includes(channel)) errors.channel = 'Canal inconnu.';

  if (Object.keys(errors).length) throw invalid('Certains champs sont invalides.', errors);
  return { reference, visitor_name, seats, channel };
}
