// Erreur "métier" : elle porte un code HTTP et un message lisible en français.
export class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what) => new AppError(404, 'NOT_FOUND', `${what} introuvable.`);
export const invalid = (message, details) => new AppError(400, 'VALIDATION_ERROR', message, details);
export const conflict = (code, message) => new AppError(409, code, message);
