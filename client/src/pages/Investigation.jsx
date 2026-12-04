// Page d'enquête : tout ce qu'il faut pour comprendre, vérifier et décider.
// Elle sert aussi à "rouvrir" une vérification passée depuis l'historique.
import { useState } from 'react';
import { useLocation, useParams, Link } from 'react-router';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import Icon from '../components/Icon.jsx';
import { Alert, Badge, Card, ErrorState, Loading, PageHeader, SeverityBadge } from '../components/ui.jsx';
import DecisionPanel from '../components/DecisionPanel.jsx';
import CalculationCompare from '../components/CalculationCompare.jsx';
import { formatDate, formatDateTime, signed, VERIFICATION_STATUS_TONE, DECISION_LABELS, ROLE_LABELS } from '../utils/format.js';

export default function Investigation() {
  const { verificationId } = useParams();
  const location = useLocation();
  const { data, loading, error, reload } = useApi(() => api.verification(verificationId), [verificationId]);
  const [flash, setFlash] = useState(null);

  if (loading && !data) return <Loading label="Ouverture de l’enquête…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const { verification: v, tour, rule, bookings, calculations, anomalies, decisions, difference, changeExplanation } = data;
  const open = anomalies.filter((a) => !a.already_resolved);
  const resolvedBefore = anomalies.filter((a) => a.already_resolved);

  return (
    <>
      <PageHeader
        back={{ to: '/', label: 'Tableau de bord' }}
        eyebrow={`Enquête n° ${v.id} · ${tour.code}`}
        title={tour.title}
        description={`Lancée le ${formatDateTime(v.started_at)} · règles de détection v${v.rules_version}`}
        actions={<Badge tone={VERIFICATION_STATUS_TONE[v.status]}>{v.statusLabel}</Badge>}
      />

      {location.state?.reused && (
        <Alert tone="info" title="Enquête existante rouverte">
          Les données n’ont pas changé depuis cette vérification : on rouvre la même enquête au lieu d’en créer une nouvelle.
        </Alert>
      )}
      {data.isStale && (
        <Alert tone="warning" title="Les données ont changé depuis cette enquête">
          Cette page montre les données telles qu’elles étaient le {formatDateTime(v.started_at)}. Pour décider sur les données actuelles,{' '}
          <Link to={`/verifier/${tour.id}`}>relancez une vérification</Link>.
        </Alert>
      )}

      {/* 1. Vue d'ensemble du résultat */}
      <Card step="1" title="Résultat examiné" subtitle="Le chiffre affiché par la billetterie au moment de l’enquête">
        <div className="overview">
          <div className="overview__value">
            <span className="big-number">{v.original_value}</span>
            <span>places disponibles</span>
          </div>
          <dl className="facts">
            <div><dt>Visite</dt><dd>{tour.title}</dd></div>
            <div><dt>Salle</dt><dd>{tour.room}</dd></div>
            <div><dt>Créneau</dt><dd>{formatDate(tour.starts_at)}</dd></div>
            <div><dt>Capacité</dt><dd>{tour.capacity} visiteurs</dd></div>
            <div><dt>Réservations</dt><dd>{bookings.length} lignes</dd></div>
            <div>
              <dt>Anomalies ouvertes</dt>
              <dd>{open.length === 0 ? <Badge tone="success">Aucune</Badge> : <Badge tone="danger">{open.length}</Badge>}</dd>
            </div>
          </dl>
        </div>
      </Card>

      {/* 2. Données sources */}
      <Card
        step="2"
        title="Données sources"
        subtitle="Copie figée des réservations utilisées pour le calcul"
        actions={<Badge tone="neutral" icon="lock">Lecture seule</Badge>}
      >
        {bookings.length === 0 ? (
          <p className="muted">Aucune réservation pour cette visite : toutes les places sont libres.</p>
        ) : (
          <>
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
                    <th>Analyse</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className={rowClass(b)}>
                      <td data-label="Ligne">#{b.id}</td>
                      <td data-label="Référence"><strong>{b.reference}</strong></td>
                      <td data-label="Visiteur">{b.visitor_name}</td>
                      <td data-label="Places" className="num">{b.seats}</td>
                      <td data-label="Canal">{b.channel}</td>
                      <td data-label="Enregistrée le">{formatDateTime(b.recorded_at)}</td>
                      <td data-label="Analyse">{rowBadge(b)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="legend">
              <span className="legend__item legend__item--danger">Ligne suspecte proposée à l’exclusion</span>
              <span className="legend__item legend__item--warning">Ligne concernée par l’anomalie (conservée)</span>
              <span className="legend__item legend__item--muted">Déjà exclue par une décision précédente</span>
            </p>
          </>
        )}
      </Card>

      {/* 3. Règle de calcul */}
      <Card step="3" title="Règle de calcul" subtitle={rule.name}>
        <div className="formula">{rule.formula}</div>
        <p>{rule.description}</p>
        <p className="muted small">
          Calcul tel qu’appliqué par la billetterie : <code>{calculations.original.expression}</code>
        </p>
      </Card>

      {/* 4 & 5. Anomalies et preuves */}
      <Card step="4" title="Anomalies détectées" subtitle="Détection automatique et déterministe, preuves à l’appui">
        {open.length === 0 && (
          <Alert tone="success" title="Aucune anomalie ouverte">
            Les {bookings.length} réservations respectent toutes les règles de contrôle (référence unique, nombre de places valide, capacité respectée).
          </Alert>
        )}
        <div className="anomalies">
          {open.map((a) => (
            <article key={a.id} className={`anomaly anomaly--${a.severity}`}>
              <header>
                <SeverityBadge severity={a.severity} />
                <span className="muted small">{a.typeLabel}</span>
              </header>
              <h3>{a.title}</h3>
              <p>{a.explanation}</p>
              <div className="evidence">
                <h4><Icon name="eye" size={15} /> Preuves</h4>
                <ul>
                  {a.evidence.clues.map((c) => (
                    <li key={c}><Icon name="check" size={14} /> {c}</li>
                  ))}
                </ul>
                <p className="muted small">
                  Lignes concernées : {a.evidence.bookingIds.map((id) => `#${id}`).join(', ')}
                  {a.evidence.proposedExclusions.length > 0
                    ? ` · exclusion proposée : ${a.evidence.proposedExclusions.map((id) => `#${id}`).join(', ')}`
                    : ' · aucune correction automatique possible'}
                </p>
              </div>
              {a.type === 'doublon' && (
                <Alert tone="warning" title="À confirmer avant d’accepter">
                  Deux lignes identiques sont très probablement un double envoi, mais un visiteur peut aussi avoir réservé deux fois
                  volontairement. Vérifiez (référence unique, appel au visiteur, journal du site) avant d’accepter la correction.
                </Alert>
              )}
            </article>
          ))}
          {resolvedBefore.map((a) => (
            <article key={a.id} className="anomaly anomaly--resolved">
              <header>
                <Badge tone="success" icon="check">Déjà corrigée</Badge>
                <span className="muted small">{a.typeLabel}</span>
              </header>
              <h3>{a.title}</h3>
              <p className="muted small">Cette anomalie a été corrigée par une décision précédente ; la ligne reste visible dans les données sources.</p>
            </article>
          ))}
        </div>
      </Card>

      {/* 6, 7, 8. Rejeu du calcul et comparaison */}
      <Card step="5" title="Rejeu du calcul" subtitle="Même règle, mêmes données, lignes suspectes retirées">
        <CalculationCompare calculations={calculations} difference={difference} />
        <div className={`why why--${difference === 0 ? 'neutral' : 'change'}`}>
          <h3>Pourquoi le résultat change-t-il ?</h3>
          <p>{changeExplanation}</p>
        </div>
      </Card>

      {/* Décision */}
      {flash && <Alert tone="success" title="Décision enregistrée">{flash}</Alert>}
      {data.canDecide && (
        <DecisionPanel
          key={`${v.id}-${decisions.length}`}
          detail={data}
          onSaved={(message) => {
            setFlash(message);
            reload();
          }}
        />
      )}
      {v.status === 'correction_acceptee' && (
        <Alert tone="success" title={`Correction acceptée : la billetterie affiche désormais ${v.proposed_value} places`}>
          Résultat d’origine : {v.original_value}. Les lignes exclues restent visibles dans les données sources, avec la décision qui les justifie.
        </Alert>
      )}

      {/* Journal */}
      <Card step="6" title="Journal de la vérification" subtitle="Toutes les décisions sont conservées, rien n’est réécrit" icon="history">
        <ol className="timeline">
          <li>
            <span className="timeline__dot timeline__dot--info" />
            <div>
              <strong>Vérification lancée</strong>
              <p className="muted small">
                {formatDateTime(v.started_at)} · {open.length} anomalie(s) ouverte(s) · résultat {v.original_value} → proposé {v.proposed_value} ({signed(difference)})
              </p>
            </div>
          </li>
          {decisions.map((d) => (
            <li key={d.id}>
              <span className={`timeline__dot timeline__dot--${d.decision === 'accepter' ? 'success' : 'warning'}`} />
              <div>
                <strong>{DECISION_LABELS[d.decision]}</strong>
                <p className="small">
                  <b>Raison :</b> {d.reason}
                </p>
                {d.comment && <p className="small"><b>Commentaire :</b> {d.comment}</p>}
                <p className="muted small">
                  {d.author} ({ROLE_LABELS[d.author_role]}) · {formatDateTime(d.decided_at)}
                </p>
              </div>
            </li>
          ))}
          {v.status === 'aucune_anomalie' && (
            <li>
              <span className="timeline__dot timeline__dot--success" />
              <div>
                <strong>Résultat confirmé</strong>
                <p className="muted small">Aucune anomalie : aucune décision n’est nécessaire.</p>
              </div>
            </li>
          )}
        </ol>
      </Card>
    </>
  );
}

function rowClass(b) {
  if (b.previouslyExcluded) return 'row--muted';
  if (b.proposedExclusion) return 'row--danger';
  if (b.suspicious) return 'row--warning';
  return '';
}

function rowBadge(b) {
  if (b.previouslyExcluded) return <Badge tone="neutral">Exclue (décision passée)</Badge>;
  if (b.proposedExclusion) return <Badge tone="danger" icon="alert">À exclure</Badge>;
  if (b.kept) return <Badge tone="warning">Original conservé</Badge>;
  if (b.suspicious) return <Badge tone="warning">À vérifier</Badge>;
  return <Badge tone="success" icon="check">OK</Badge>;
}
