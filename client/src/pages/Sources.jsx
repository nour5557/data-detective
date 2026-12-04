// Vue des données sources : les réservations brutes de chaque visite, en lecture seule,
// avec l'état de chaque ligne et un formulaire pour simuler une nouvelle réservation.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import Icon from '../components/Icon.jsx';
import { Alert, Badge, Card, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui.jsx';
import { formatDateTime, TOUR_STATUS_TONE } from '../utils/format.js';

export default function Sources() {
  const { tourId } = useParams();
  const navigate = useNavigate();
  const toursState = useApi(() => api.tours());
  const selectedId = Number(tourId) || toursState.data?.[0]?.id;
  const tourState = useApi(() => (selectedId ? api.tour(selectedId) : Promise.resolve(null)), [selectedId]);

  if (toursState.loading && !toursState.data) return <Loading label="Chargement des données sources…" />;
  if (toursState.error) return <ErrorState error={toursState.error} onRetry={toursState.reload} />;

  const refresh = () => {
    toursState.reload();
    tourState.reload();
  };

  return (
    <>
      <PageHeader
        eyebrow="Transparence"
        title="Données sources"
        description="Les réservations telles qu’elles sont enregistrées. Elles ne sont jamais modifiées ni supprimées : une correction acceptée les exclut seulement du calcul."
        actions={<ResetDemo onDone={refresh} />}
      />

      <div className="tabs" role="tablist">
        {toursState.data.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === selectedId} className={`tab ${t.id === selectedId ? 'tab--active' : ''}`} onClick={() => navigate(`/sources/${t.id}`)}>
            <span>{t.code}</span>
            <small>{t.title}</small>
            {t.anomalyCount > 0 && <span className="tab__dot" aria-label="anomalie" />}
          </button>
        ))}
      </div>

      {tourState.loading && !tourState.data && <Loading />}
      {tourState.error && <ErrorState error={tourState.error} onRetry={tourState.reload} />}
      {tourState.data && <TourSource detail={tourState.data} onChange={refresh} />}
    </>
  );
}

function TourSource({ detail, onChange }) {
  const { summary: t, bookings, calculation } = detail;
  return (
    <div className="grid-2-1">
      <div>
        <Card
          title={`Réservations · ${t.title}`}
          subtitle={`${t.room} · table « bookings » (SQLite)`}
          actions={<Badge tone="neutral" icon="lock">Lecture seule</Badge>}
        >
          {bookings.length === 0 ? (
            <EmptyState icon="ticket" title="Aucune réservation">
              Pas encore de réservation pour cette visite : les {t.capacity} places sont libres. Ajoutez-en une avec le formulaire.
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ligne</th>
                    <th>Référence</th>
                    <th>Visiteur</th>
                    <th className="num">Places</th>
                    <th>Canal</th>
                    <th>Enregistrée le</th>
                    <th>État</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className={b.exclusion ? 'row--muted' : b.suspicious ? 'row--danger' : ''}>
                      <td data-label="Ligne">#{b.id}</td>
                      <td data-label="Référence"><strong>{b.reference}</strong></td>
                      <td data-label="Visiteur">{b.visitor_name}</td>
                      <td data-label="Places" className="num">{b.seats}</td>
                      <td data-label="Canal">{b.channel}</td>
                      <td data-label="Enregistrée le">{formatDateTime(b.recorded_at)}</td>
                      <td data-label="État">
                        {b.exclusion ? (
                          <Link to={`/enquete/${b.exclusion.verification_id}`} title={b.exclusion.reason}>
                            <Badge tone="neutral">Exclue du calcul · enquête n° {b.exclusion.verification_id}</Badge>
                          </Link>
                        ) : b.suspicious ? (
                          <Badge tone="danger" icon="alert">Suspecte</Badge>
                        ) : (
                          <Badge tone="success" icon="check">OK</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <AddBooking tourId={t.id} onAdded={onChange} />
      </div>

      <div>
        <Card title="Résultat calculé" icon="formula">
          <div className="mini-result">
            <span className="big-number">{t.displayedResult}</span>
            <span>places disponibles sur {t.capacity}</span>
          </div>
          <Badge tone={TOUR_STATUS_TONE[t.status]}>{t.statusLabel}</Badge>
          <dl className="facts facts--stacked">
            <div><dt>Calcul sur les données brutes</dt><dd><code>{calculation.raw.expression}</code></dd></div>
            <div><dt>Calcul affiché (corrections acceptées)</dt><dd><code>{calculation.displayed.expression}</code></dd></div>
          </dl>
          <Link to={`/verifier/${t.id}`} className="btn btn--primary btn--block">
            <Icon name="search" size={16} /> Vérifier ce résultat
          </Link>
        </Card>
        <Card title="Garanties" icon="shield">
          <ul className="checklist">
            <li><Icon name="lock" size={14} /> Modification et suppression bloquées par des déclencheurs SQLite.</li>
            <li><Icon name="check" size={14} /> Une correction = une exclusion liée à une décision signée et horodatée.</li>
            <li><Icon name="history" size={14} /> Chaque enquête garde une copie figée des données analysées.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

function AddBooking({ tourId, onAdded }) {
  const empty = { reference: '', visitor_name: '', seats: 1, channel: 'site web' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const b = await api.addBooking(tourId, { ...form, seats: Number(form.seats) });
      setMessage({ tone: 'success', text: `Réservation ${b.reference} ajoutée (ligne #${b.id}). Relancez une vérification pour l’analyser.` });
      setErrors({});
      setForm(empty);
      onAdded();
    } catch (err) {
      setErrors(err.details || {});
      setMessage({ tone: 'danger', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Simuler une nouvelle réservation" subtitle="Pour tester : réutilisez une référence existante et Data Detective détectera le doublon." icon="plus">
      <form className="form-grid form-grid--4" onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="ref">Référence</label>
          <input id="ref" value={form.reference} onChange={set('reference')} placeholder="R005" aria-invalid={!!errors.reference} />
          {errors.reference && <p className="field-error">{errors.reference}</p>}
        </div>
        <div className="field">
          <label className="label" htmlFor="name">Visiteur</label>
          <input id="name" value={form.visitor_name} onChange={set('visitor_name')} placeholder="Nom" aria-invalid={!!errors.visitor_name} />
          {errors.visitor_name && <p className="field-error">{errors.visitor_name}</p>}
        </div>
        <div className="field">
          <label className="label" htmlFor="seats">Places</label>
          <input id="seats" type="number" min={1} max={50} value={form.seats} onChange={set('seats')} aria-invalid={!!errors.seats} />
          {errors.seats && <p className="field-error">{errors.seats}</p>}
        </div>
        <div className="field">
          <label className="label" htmlFor="channel">Canal</label>
          <select id="channel" value={form.channel} onChange={set('channel')}>
            <option>site web</option>
            <option>guichet</option>
            <option>téléphone</option>
          </select>
        </div>
        <div className="field field--full">
          <button className="btn btn--secondary" disabled={saving}>
            <Icon name="plus" size={16} /> {saving ? 'Ajout…' : 'Ajouter la réservation'}
          </button>
        </div>
      </form>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
    </Card>
  );
}

function ResetDemo({ onDone }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  async function click() {
    if (!armed) return setArmed(true);
    setBusy(true);
    try {
      await api.resetDemo();
      onDone();
    } finally {
      setBusy(false);
      setArmed(false);
    }
  }
  return (
    <button className={`btn ${armed ? 'btn--danger' : 'btn--ghost'}`} onClick={click} onBlur={() => setArmed(false)} disabled={busy}>
      <Icon name="refresh" size={16} /> {busy ? 'Réinitialisation…' : armed ? 'Confirmer : tout effacer ?' : 'Réinitialiser la démo'}
    </button>
  );
}
