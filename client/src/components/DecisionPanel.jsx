// Formulaire de décision : accepter la correction OU laisser l'anomalie en revue.
// Raison obligatoire, commentaire facultatif, confirmation obligatoire pour accepter.
import { useState } from 'react';
import { api } from '../api/client.js';
import Icon from './Icon.jsx';
import { Alert, Card } from './ui.jsx';
import { signed } from '../utils/format.js';

const REASONS = {
  accepter: [
    'Doublon confirmé : double envoi du formulaire',
    'Doublon confirmé auprès du visiteur',
    'Valeur impossible confirmée : ligne à écarter',
    'Autre (préciser dans le commentaire)',
  ],
  revue: [
    'Besoin de contacter le visiteur',
    'Preuves insuffisantes pour trancher',
    'À valider par un responsable',
    'Autre (préciser dans le commentaire)',
  ],
};

export default function DecisionPanel({ detail, onSaved }) {
  const { verification: v, anomalies, canAccept } = detail;
  const open = anomalies.filter((a) => !a.already_resolved);
  const duplicate = open.find((a) => a.type === 'doublon');

  const [form, setForm] = useState({ decision: '', reason: '', comment: '', author: '', role: 'responsable', confirmed: false });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value, ...(field === 'decision' ? { reason: '', confirmed: false } : {}) }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  // Même règles que le serveur, pour un retour immédiat
  function validate() {
    const e = {};
    if (!form.decision) e.decision = 'Choisissez une action.';
    if (!form.reason) e.reason = 'Indiquez la raison de votre décision.';
    if (form.reason.startsWith('Autre') && form.comment.trim().length < 5) e.comment = 'Précisez votre décision dans le commentaire.';
    if (form.decision === 'accepter' && !form.confirmed) e.confirmed = 'Confirmez que vous avez vérifié l’anomalie.';
    return e;
  }

  async function submit(event) {
    event.preventDefault();
    const e = validate();
    setErrors(e);
    setServerError(null);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const result = await api.decide(v.id, form);
      onSaved(result.message);
    } catch (err) {
      setServerError(err);
      if (err.details) setErrors(err.details);
    } finally {
      setSaving(false);
    }
  }

  const confirmText = duplicate
    ? `J’ai vérifié que la réservation ${duplicate.evidence.reference} a bien été enregistrée deux fois par erreur, et non réservée deux fois volontairement.`
    : 'J’ai vérifié les preuves et je confirme que les lignes signalées sont erronées.';

  return (
    <Card step="★" title="Votre décision" subtitle="Rien n’est appliqué sans décision humaine. Les données sources ne seront jamais modifiées." className="decision">
      {v.status === 'en_revue' && (
        <Alert tone="warning" title="Cette anomalie est actuellement en revue">
          Vous pouvez accepter la correction une fois la vérification faite, ou la laisser en revue avec une nouvelle raison.
        </Alert>
      )}
      <form onSubmit={submit} noValidate>
        <fieldset className="choices">
          <legend className="label">Action</legend>
          <label className={`choice choice--accept ${form.decision === 'accepter' ? 'choice--selected' : ''} ${!canAccept ? 'choice--disabled' : ''}`}>
            <input type="radio" name="decision" value="accepter" checked={form.decision === 'accepter'} onChange={set('decision')} disabled={!canAccept} />
            <span className="choice__icon"><Icon name="checkCircle" /></span>
            <span>
              <strong>Accepter la correction</strong>
              <small>
                {canAccept
                  ? `La billetterie affichera ${v.proposed_value} places (${signed(v.proposed_value - v.original_value)}). Les lignes suspectes sont exclues du calcul, pas supprimées.`
                  : 'Aucune correction automatique n’est proposée pour ces anomalies.'}
              </small>
            </span>
          </label>
          <label className={`choice choice--review ${form.decision === 'revue' ? 'choice--selected' : ''}`}>
            <input type="radio" name="decision" value="revue" checked={form.decision === 'revue'} onChange={set('decision')} />
            <span className="choice__icon"><Icon name="clock" /></span>
            <span>
              <strong>Laisser en revue</strong>
              <small>Le résultat d’origine ({v.original_value}) reste affiché, signalé comme « en revue ».</small>
            </span>
          </label>
          {errors.decision && <p className="field-error">{errors.decision}</p>}
        </fieldset>

        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="reason">Raison <span className="req">*</span></label>
            <select id="reason" value={form.reason} onChange={set('reason')} disabled={!form.decision} aria-invalid={!!errors.reason}>
              <option value="">{form.decision ? 'Choisir une raison…' : 'Choisissez d’abord une action'}</option>
              {(REASONS[form.decision] ?? []).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            {errors.reason && <p className="field-error">{errors.reason}</p>}
          </div>
          <div className="field">
            <label className="label" htmlFor="author">Votre nom</label>
            <input id="author" value={form.author} onChange={set('author')} placeholder="Ex. Camille, accueil" maxLength={80} />
          </div>
          <div className="field">
            <label className="label" htmlFor="role">Rôle</label>
            <select id="role" value={form.role} onChange={set('role')}>
              <option value="administrateur">Administrateur (qualité des données)</option>
              <option value="responsable">Responsable</option>
              <option value="utilisateur">Utilisateur</option>
            </select>
          </div>
          <div className="field field--full">
            <label className="label" htmlFor="comment">Commentaire <span className="muted">(facultatif)</span></label>
            <textarea id="comment" rows={3} value={form.comment} onChange={set('comment')} maxLength={1000} placeholder="Ex. Vérifié dans le journal du site : deux clics à 2 secondes d’intervalle." aria-invalid={!!errors.comment} />
            <div className="field__meta">
              {errors.comment ? <p className="field-error">{errors.comment}</p> : <span />}
              <span className="muted tiny">{form.comment.length}/1000</span>
            </div>
          </div>
        </div>

        {form.decision === 'accepter' && (
          <label className={`confirm ${errors.confirmed ? 'confirm--error' : ''}`}>
            <input type="checkbox" checked={form.confirmed} onChange={set('confirmed')} />
            <span>{confirmText}</span>
          </label>
        )}
        {errors.confirmed && <p className="field-error">{errors.confirmed}</p>}

        {serverError && <Alert tone="danger" title="Décision non enregistrée">{serverError.message}</Alert>}

        <div className="form-actions">
          <button type="submit" className={`btn ${form.decision === 'revue' ? 'btn--warning' : 'btn--primary'}`} disabled={saving}>
            {saving ? 'Enregistrement…' : form.decision === 'revue' ? 'Enregistrer : laisser en revue' : 'Enregistrer la décision'}
          </button>
          <span className="muted small"><Icon name="lock" size={14} /> Décision horodatée et ajoutée au journal, non modifiable.</span>
        </div>
      </form>
    </Card>
  );
}
