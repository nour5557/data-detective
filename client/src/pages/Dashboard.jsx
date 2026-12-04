// Tableau de bord : le résultat affiché par la billetterie du musée, les indicateurs
// de qualité, la liste des résultats vérifiables et l'activité récente.
import { Link } from 'react-router';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import Icon from '../components/Icon.jsx';
import { Badge, Card, Kpi, PageHeader, Loading, ErrorState, EmptyState, SeverityBadge } from '../components/ui.jsx';
import { formatDate, formatDateTime, plural, TOUR_STATUS_TONE, DECISION_LABELS } from '../utils/format.js';

export default function Dashboard() {
  const { data, loading, error, reload } = useApi(() => api.dashboard());

  if (loading && !data) return <Loading label="Chargement du tableau de bord…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const { museum, featured, tours, indicators, recentActivity } = data;

  return (
    <>
      <PageHeader
        eyebrow={`${museum.name} · ${museum.period}`}
        title="Tableau de bord"
        description={`${museum.module} : chaque chiffre affiché peut être vérifié, expliqué et contesté.`}
      />

      {featured && <FeaturedResult tour={featured} />}

      <div className="kpi-grid">
        <Kpi
          label="Anomalies détectées"
          value={indicators.anomaliesDetected}
          hint={`${plural(indicators.openAnomalies, 'ouverte')} · ${indicators.anomaliesDetected - indicators.openAnomalies} résolue(s)`}
          tone={indicators.openAnomalies ? 'danger' : 'neutral'}
          icon="alert"
        />
        <Kpi
          label="Corrections acceptées"
          value={indicators.acceptedCorrections}
          hint="Décisions humaines enregistrées"
          tone="success"
          icon="checkCircle"
        />
        <Kpi
          label="En attente de revue"
          value={indicators.awaitingReview}
          hint={indicators.leftInReview ? `dont ${indicators.leftInReview} laissée(s) en revue` : 'Anomalies sans décision finale'}
          tone={indicators.awaitingReview ? 'warning' : 'neutral'}
          icon="clock"
        />
        <Kpi
          label="Fiabilité des données"
          value={<Badge tone={indicators.reliability.tone}>{indicators.reliability.label}</Badge>}
          hint={
            indicators.coherenceIndex === null
              ? 'Aucune donnée à évaluer'
              : `Indice interne : ${indicators.coherenceIndex} % (${indicators.totalBookings - indicators.affectedBookings}/${indicators.totalBookings} lignes)`
          }
          tone={indicators.reliability.tone}
          icon="shield"
        />
      </div>
      <p className="footnote">
        <Icon name="info" size={14} /> {indicators.indexDefinition.formula}. {indicators.indexDefinition.disclaimer}{' '}
        <Link to="/methode">En savoir plus</Link>
      </p>

      <div className="grid-2-1">
        <Card title="Résultats de la billetterie" subtitle="Places disponibles par visite guidée" icon="ticket">
          {tours.length === 0 ? (
            <EmptyState icon="ticket" title="Aucune visite programmée">Ajoutez des visites pour voir leurs résultats ici.</EmptyState>
          ) : (
            <ul className="result-list">
              {tours.map((t) => (
                <TourRow key={t.id} tour={t} />
              ))}
            </ul>
          )}
        </Card>

        <Card title="Activité récente" subtitle="Vérifications et décisions" icon="history" actions={<Link to="/historique" className="link">Tout voir</Link>}>
          {recentActivity.length === 0 ? (
            <EmptyState icon="history" title="Aucune vérification pour l’instant">
              Cliquez sur « Vérifier ce résultat » pour lancer la première enquête.
            </EmptyState>
          ) : (
            <ol className="activity">
              {recentActivity.map((a, i) => (
                <li key={i} className={`activity__item activity__item--${a.kind === 'decision' ? a.decision : 'verification'}`}>
                  <span className="activity__dot" />
                  <div>
                    <Link to={`/enquete/${a.verification_id}`}>
                      {a.kind === 'decision'
                        ? `${DECISION_LABELS[a.decision]} · ${a.tour_code}`
                        : `Vérification lancée · ${a.tour_code}`}
                    </Link>
                    <p className="muted small">
                      {a.kind === 'decision'
                        ? `${a.reason} — ${a.author}`
                        : a.anomaly_count
                          ? `${plural(a.anomaly_count, 'anomalie détectée', 'anomalies détectées')}`
                          : 'Aucune anomalie détectée'}
                    </p>
                    <p className="muted tiny">{formatDateTime(a.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}

function FeaturedResult({ tour }) {
  return (
    <section className="hero">
      <div className="hero__main">
        <p className="hero__label">Résultat affiché par la billetterie</p>
        <h2 className="hero__title">{tour.title}</h2>
        <p className="hero__meta">
          {tour.room} · {formatDate(tour.starts_at)} · capacité {tour.capacity}
        </p>
        <div className="hero__value">
          <span className="hero__number">{tour.displayedResult}</span>
          <span className="hero__unit">places disponibles</span>
        </div>
        {tour.isCorrected && (
          <p className="hero__note">
            <Icon name="checkCircle" size={14} /> Corrigé après vérification · résultat d’origine : {tour.originalResult}
          </p>
        )}
      </div>
      <div className="hero__side">
        <div className="hero__status">
          <Badge tone={TOUR_STATUS_TONE[tour.status]}>{tour.statusLabel}</Badge>
          {tour.anomalyCount > 0 ? (
            <Badge tone={tour.worstSeverity === 'critique' ? 'danger' : 'warning'} icon="alert">
              {plural(tour.anomalyCount, 'anomalie détectée', 'anomalies détectées')}
            </Badge>
          ) : (
            <Badge tone="success" icon="check">Aucune anomalie ouverte</Badge>
          )}
        </div>
        <p className="hero__question">Peut-on faire confiance à ce chiffre ?</p>
        <Link to={`/verifier/${tour.id}`} className="btn btn--accent btn--lg">
          <Icon name="search" /> Vérifier ce résultat
        </Link>
        <Link to={`/sources/${tour.id}`} className="btn btn--ghost-light">
          <Icon name="database" size={16} /> Voir les données sources
        </Link>
      </div>
    </section>
  );
}

function TourRow({ tour }) {
  return (
    <li className="result-row">
      <div className="result-row__info">
        <div className="result-row__title">
          <strong>{tour.title}</strong>
          <span className="muted small">{tour.code}</span>
        </div>
        <p className="muted small">
          {tour.room} · {formatDate(tour.starts_at)} · {plural(tour.bookingCount, 'réservation')}
        </p>
        <div className="result-row__badges">
          <Badge tone={TOUR_STATUS_TONE[tour.status]}>{tour.statusLabel}</Badge>
          {tour.anomalyCount > 0 && <SeverityBadge severity={tour.worstSeverity} />}
          {tour.isCorrected && <Badge tone="info">Origine : {tour.originalResult}</Badge>}
        </div>
      </div>
      <div className="result-row__value">
        <span className="result-row__number">{tour.displayedResult}</span>
        <span className="muted small">/ {tour.capacity} places libres</span>
      </div>
      <Link to={`/verifier/${tour.id}`} className="btn btn--secondary btn--sm">
        <Icon name="search" size={15} /> Vérifier ce résultat
      </Link>
    </li>
  );
}
