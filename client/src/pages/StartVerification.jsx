// "Vérifier ce résultat" : lance (ou rouvre) l'enquête puis redirige vers sa page.
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api/client.js';
import { ErrorState, Loading } from '../components/ui.jsx';

export default function StartVerification() {
  const { tourId } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .verifyTour(tourId)
      .then((result) => {
        if (!cancelled) navigate(`/enquete/${result.verification.id}`, { replace: true, state: { reused: result.reused } });
      })
      .catch((err) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [tourId, attempt, navigate]);

  if (error) return <ErrorState error={error} onRetry={() => { setError(null); setAttempt((a) => a + 1); }} />;
  return <Loading label="Analyse des données sources et rejeu du calcul…" />;
}
