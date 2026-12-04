// Toutes les requêtes vers l'API Express passent par ici.
// Une erreur de l'API devient une ApiError avec un message lisible.

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, url, body) {
  let response;
  try {
    response = await fetch(`/api${url}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Impossible de joindre le serveur. Vérifiez qu'il est bien démarré (npm run dev).", 0, 'NETWORK');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (!data && response.status >= 500)
      throw new ApiError("Le serveur ne répond pas. Vérifiez qu'il est bien démarré (npm run dev).", response.status, 'NETWORK');
    const err = data?.error;
    throw new ApiError(err?.message || `Erreur ${response.status}`, response.status, err?.code, err?.details);
  }
  return data;
}

export const api = {
  dashboard: () => request('GET', '/dashboard'),
  tours: () => request('GET', '/tours'),
  tour: (id) => request('GET', `/tours/${id}`),
  addBooking: (tourId, booking) => request('POST', `/tours/${tourId}/bookings`, booking),
  verifyTour: (tourId) => request('POST', `/tours/${tourId}/verifications`),
  history: () => request('GET', '/verifications'),
  verification: (id) => request('GET', `/verifications/${id}`),
  decide: (id, payload) => request('POST', `/verifications/${id}/decisions`, payload),
  resetDemo: () => request('POST', '/demo/reset'),
};
