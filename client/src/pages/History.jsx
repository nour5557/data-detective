// Historique : toutes les vérifications, leurs anomalies et décisions. Chaque ligne peut être rouverte.
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import Icon from '../components/Icon.jsx';
import { Badge, Card, EmptyState, ErrorState, Loading, PageHeader } from '../components/ui.jsx';
import { formatDateTime, signed, DECISION_LABELS, ROLE_LABELS, VERIFICATION_STATUS_TONE } from '../utils/format.js';

const FILTERS = [
  { key: 'all', label: 'Toutes' },
  { key: 'a_decider', label: 'Décision attendue' },
  { key: 'en_revue', label: 'En revue' },
  { key: 'correction_acceptee', label: 'Acceptées' },
  { key: 'aucune_anomalie', label: 'Sans anomalie' },
];

export default function History() {
  const { data, loading, error, reload } = useApi(() => api.history());
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (h) =>
        (filter === 'all' || h.status === filter) &&
        (!q || [h.tour_title, h.tour_code, h.anomaly_titles, h.reason, h.comment, h.author].some((x) => x?.toLowerCase().includes(q)))
    );
  }, [data, filter, query]);

  return (
    <>
      <PageHeader
        eyebrow="Audit"
        title="Historique des vérifications"
        description="Chaque enquête est conservée avec ses données, ses anomalies et les décisions prises. Rouvrez-en une pour comprendre ce qui s’est passé."
      />
      <Card>
        <div className="toolbar">
          <div className="chips" role="tablist">
            {FILTERS.map((f) => (
              <button key={f.key} role="tab" aria-selected={filter === f.key} className={`chip ${filter === f.key ? 'chip--active' : ''}`} onClick={() => setFilter(f.key)}>
                {f.label}
                {data && <span className="chip__count">{f.key === 'all' ? data.length : data.filter((h) => h.status === f.key).length}</span>}
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="search" size={16} />
            <input type="search" placeholder="Rechercher (visite, raison, auteur…)" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>

        {loading && !data && <Loading label="Chargement de l’historique…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && data.length === 0 && (
          <EmptyState
            icon="history"
            title="Aucune vérification enregistrée"
            action={<Link className="btn btn--primary" to="/">Vérifier un résultat</Link>}
          >
            L’historique se remplit dès qu’un résultat est vérifié.
          </EmptyState>
        )}
        {data && data.length > 0 && rows.length === 0 && <EmptyState title="Aucun résultat pour ce filtre" />}

        {rows.length > 0 && (
          <div className="table-wrap">
            <table className="table table--history">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Visite</th>
                  <th>Anomalie détectée</th>
                  <th className="num">Origine</th>
                  <th className="num">Proposé</th>
                  <th>Décision</th>
                  <th>Raison</th>
                  <th>Commentaire</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h.id}>
                    <td data-label="Date">
                      {formatDateTime(h.decided_at || h.started_at)}
                      <div className="muted tiny">Enquête n° {h.id}</div>
                    </td>
                    <td data-label="Visite">
                      <strong>{h.tour_code}</strong>
                      <div className="muted small">{h.tour_title}</div>
                    </td>
                    <td data-label="Anomalie">{h.anomaly_titles ? h.anomaly_titles.split(' | ').map((t) => <div key={t}>{t}</div>) : <span className="muted">Aucune</span>}</td>
                    <td data-label="Origine" className="num">{h.original_value}</td>
                    <td data-label="Proposé" className="num">
                      {h.proposed_value}
                      {h.proposed_value !== h.original_value && <div className="muted tiny">{signed(h.proposed_value - h.original_value)}</div>}
                    </td>
                    <td data-label="Décision">
                      <Badge tone={VERIFICATION_STATUS_TONE[h.status]}>{h.decision ? DECISION_LABELS[h.decision] : h.statusLabel}</Badge>
                      {h.author && <div className="muted tiny">{h.author} · {ROLE_LABELS[h.author_role]}</div>}
                      {h.decision_count > 1 && <div className="muted tiny">{h.decision_count} décisions</div>}
                    </td>
                    <td data-label="Raison">{h.reason || <span className="muted">—</span>}</td>
                    <td data-label="Commentaire" className="cell-comment">{h.comment || <span className="muted">—</span>}</td>
                    <td data-label="">
                      <Link className="btn btn--secondary btn--sm" to={`/enquete/${h.id}`}>
                        Rouvrir <Icon name="arrowRight" size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
