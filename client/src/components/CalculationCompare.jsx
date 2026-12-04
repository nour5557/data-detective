// Comparaison visuelle : résultat d'origine vs résultat corrigé proposé,
// avec le détail pas à pas du calcul rejoué.
import { signed } from '../utils/format.js';

export default function CalculationCompare({ calculations, difference }) {
  const { original, proposed } = calculations;
  const capacity = original.capacity;

  // Lignes pour le tableau "pas à pas"
  let runOriginal = 0;
  let runProposed = 0;
  const steps = original.terms.map((t, i) => {
    const inProposed = proposed.terms[i].included;
    if (t.included) runOriginal += t.seats;
    if (inProposed) runProposed += t.seats;
    return { ...t, inOriginal: t.included, inProposed, runOriginal, runProposed };
  });

  return (
    <div className="compare">
      <div className="compare__cards">
        <ResultCard label="Résultat d’origine" tone="original" calc={original} capacity={capacity} />
        <div className={`compare__delta compare__delta--${difference === 0 ? 'zero' : difference > 0 ? 'up' : 'down'}`}>
          <span>{signed(difference)}</span>
          <small>différence</small>
        </div>
        <ResultCard label="Résultat corrigé proposé" tone="proposed" calc={proposed} capacity={capacity} />
      </div>

      {steps.length > 0 && (
        <details className="steps" open>
          <summary>Voir le calcul pas à pas</summary>
          <div className="table-wrap">
            <table className="table table--compact">
              <thead>
                <tr>
                  <th>Étape</th>
                  <th>Réservation</th>
                  <th className="num">Places</th>
                  <th className="num">Total d’origine</th>
                  <th className="num">Total corrigé</th>
                </tr>
              </thead>
              <tbody>
                {steps.map((s, i) => (
                  <tr key={s.bookingId} className={s.inOriginal !== s.inProposed ? 'row--danger' : !s.inOriginal ? 'row--muted' : ''}>
                    <td data-label="Étape">{i + 1}</td>
                    <td data-label="Réservation">
                      {s.reference} <span className="muted">#{s.bookingId}</span>
                    </td>
                    <td data-label="Places" className="num">{s.seats}</td>
                    <td data-label="Total d’origine" className="num">{s.inOriginal ? s.runOriginal : <span className="muted">exclue</span>}</td>
                    <td data-label="Total corrigé" className="num">
                      {s.inProposed ? s.runProposed : <span className="strike-note">retirée</span>}
                    </td>
                  </tr>
                ))}
                <tr className="row--total">
                  <td colSpan={3} data-label="">Places disponibles = {capacity} − total</td>
                  <td className="num" data-label="Origine">{original.available}</td>
                  <td className="num" data-label="Corrigé">{proposed.available}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

function ResultCard({ label, tone, calc, capacity }) {
  const pctReserved = Math.max(0, Math.min(100, (calc.reserved / capacity) * 100));
  return (
    <div className={`result-card result-card--${tone}`}>
      <p className="result-card__label">{label}</p>
      <p className="result-card__value">
        {calc.available} <small>places disponibles</small>
      </p>
      <code className="result-card__expr">{calc.expression}</code>
      <div className="bar" role="img" aria-label={`${calc.reserved} places réservées sur ${capacity}`}>
        <span className="bar__fill" style={{ width: `${pctReserved}%` }} />
      </div>
      <p className="muted small">
        {calc.reserved} réservées / {capacity} places
      </p>
    </div>
  );
}
