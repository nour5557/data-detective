// Toutes les routes HTTP de l'API. Les routes ne contiennent pas de logique métier :
// elles valident les paramètres d'URL puis appellent les services.
import { Router } from 'express';
import { parseId } from '../utils/validation.js';
import { getDashboard, computeIndicators } from '../services/qualityService.js';
import { listTourSummaries, getTourDetail, addBooking } from '../services/tourService.js';
import { runVerification, getVerificationDetail, recordDecision, listHistory } from '../services/verificationService.js';
import { CALCULATION_RULE } from '../domain/calculation.js';
import { ANOMALY_TYPES, RULES_VERSION } from '../domain/anomalyDetector.js';
import { resetDatabase } from '../db/database.js';

const router = Router();

router.get('/health', (req, res) => res.json({ ok: true }));

router.get('/dashboard', (req, res) => res.json(getDashboard()));
router.get('/indicators', (req, res) => res.json(computeIndicators()));
router.get('/rules', (req, res) => res.json({ calculation: CALCULATION_RULE, anomalyTypes: ANOMALY_TYPES, version: RULES_VERSION }));

router.get('/tours', (req, res) => res.json(listTourSummaries()));
router.get('/tours/:id', (req, res) => res.json(getTourDetail(parseId(req.params.id))));
router.post('/tours/:id/bookings', (req, res) => res.status(201).json(addBooking(parseId(req.params.id), req.body)));
router.post('/tours/:id/verifications', (req, res) => {
  const result = runVerification(parseId(req.params.id));
  res.status(result.reused ? 200 : 201).json(result);
});

router.get('/verifications', (req, res) => res.json(listHistory()));
router.get('/verifications/:id', (req, res) => res.json(getVerificationDetail(parseId(req.params.id))));
router.post('/verifications/:id/decisions', (req, res) =>
  res.status(201).json(recordDecision(parseId(req.params.id), req.body))
);

// Remise à zéro de la démo (pratique devant le jury)
router.post('/demo/reset', (req, res) => {
  resetDatabase();
  res.json({ message: 'Données de démonstration restaurées.' });
});

export default router;
