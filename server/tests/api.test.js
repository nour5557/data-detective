// Test de bout en bout de l'API sur une base temporaire.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dd-'));
process.env.DB_PATH = path.join(tmp, 'test.sqlite');

const { createApp } = await import('../src/app.js');
const { getDb, closeDb } = await import('../src/db/database.js');

let server, base;
before(async () => {
  getDb();
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => {
  server.close();
  closeDb();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const call = async (method, url, body) => {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

test('parcours complet : résultat → enquête → décision → historique', async () => {
  const dash = await call('GET', '/dashboard');
  const tour = dash.body.tours.find((t) => t.code === 'VG-2046-01');
  assert.equal(tour.displayedResult, 10);
  assert.equal(tour.anomalyCount, 1);
  assert.equal(tour.status, 'a_verifier');

  const v = await call('POST', `/tours/${tour.id}/verifications`);
  assert.equal(v.status, 201);
  assert.equal(v.body.verification.original_value, 10);
  assert.equal(v.body.verification.proposed_value, 12);
  assert.equal(v.body.difference, 2);
  assert.equal(v.body.anomalies[0].type, 'doublon');
  assert.equal(v.body.canAccept, true);

  // relancer sans changement de données rouvre la même vérification
  const again = await call('POST', `/tours/${tour.id}/verifications`);
  assert.equal(again.status, 200);
  assert.equal(again.body.verification.id, v.body.verification.id);

  const id = v.body.verification.id;
  // décisions invalides refusées
  assert.equal((await call('POST', `/verifications/${id}/decisions`, { decision: 'n_importe_quoi', reason: 'x' })).status, 400);
  const noConfirm = await call('POST', `/verifications/${id}/decisions`, { decision: 'accepter', reason: 'Doublon confirmé' });
  assert.equal(noConfirm.status, 400);
  assert.ok(noConfirm.body.error.details.confirmed);

  const ok = await call('POST', `/verifications/${id}/decisions`, {
    decision: 'accepter', reason: 'Doublon confirmé (double envoi)', comment: 'Vu avec le guichet', confirmed: true, author: 'Jury', role: 'responsable',
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.detail.verification.status, 'correction_acceptee');

  // impossible de décider deux fois
  assert.equal((await call('POST', `/verifications/${id}/decisions`, { decision: 'revue', reason: 'Encore' })).status, 409);

  const after = (await call('GET', `/tours/${tour.id}`)).body;
  assert.equal(after.summary.displayedResult, 12);
  assert.equal(after.summary.originalResult, 10);
  assert.equal(after.bookings.length, 5, 'les 5 lignes sources sont conservées');
  assert.equal(after.bookings.filter((b) => b.exclusion).length, 1);

  const history = (await call('GET', '/verifications')).body;
  const h = history.find((x) => x.id === id);
  assert.equal(h.decision, 'accepter');
  assert.equal(h.comment, 'Vu avec le guichet');
});

test('laisser en revue puis accepter plus tard', async () => {
  const tour = (await call('GET', '/tours')).body.find((t) => t.code === 'VG-2046-02');
  const v = (await call('POST', `/tours/${tour.id}/verifications`)).body;
  assert.equal(v.verification.original_value, 10);
  assert.equal(v.verification.proposed_value, 8);
  const r = await call('POST', `/verifications/${v.verification.id}/decisions`, { decision: 'revue', reason: 'Contacter l’association' });
  assert.equal(r.status, 201);
  assert.equal(r.body.detail.verification.status, 'en_revue');
  const t = (await call('GET', `/tours/${tour.id}`)).body.summary;
  assert.equal(t.status, 'en_revue');
  assert.equal(t.displayedResult, 10);
  const acc = await call('POST', `/verifications/${v.verification.id}/decisions`, { decision: 'accepter', reason: 'Valeur confirmée', confirmed: true });
  assert.equal(acc.status, 201);
});

test('nouvelle réservation : ancienne vérification périmée, nouveau doublon détecté', async () => {
  const tour = (await call('GET', '/tours')).body.find((t) => t.code === 'VG-2046-03');
  const v1 = (await call('POST', `/tours/${tour.id}/verifications`)).body;
  assert.equal(v1.verification.status, 'aucune_anomalie');
  const bad = await call('POST', `/tours/${tour.id}/bookings`, { reference: 'X', visitor_name: '', seats: 0 });
  assert.equal(bad.status, 400);
  assert.equal((await call('POST', `/tours/${tour.id}/bookings`, { reference: 'R203', visitor_name: 'Marc Lefèvre', seats: 3, channel: 'site web' })).status, 201);
  const stale = (await call('GET', `/verifications/${v1.verification.id}`)).body;
  assert.equal(stale.isStale, true);
  const v2 = (await call('POST', `/tours/${tour.id}/verifications`)).body;
  assert.notEqual(v2.verification.id, v1.verification.id);
  assert.equal(v2.anomalies[0].type, 'doublon');
});

test('les données sources ne peuvent pas être modifiées en base', () => {
  assert.throws(() => getDb().prepare('UPDATE bookings SET seats = 99 WHERE id = 1').run(), /lecture seule/);
  assert.throws(() => getDb().prepare('DELETE FROM bookings WHERE id = 1').run(), /supprimées/);
});

test('erreurs propres : id invalide, ressource absente, JSON invalide', async () => {
  assert.equal((await call('GET', '/verifications/abc')).status, 400);
  assert.equal((await call('GET', '/verifications/9999')).status, 404);
  const res = await fetch(base + '/tours/1/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
});

test('remise à zéro de la démo', async () => {
  await call('POST', '/demo/reset');
  const dash = (await call('GET', '/dashboard')).body;
  assert.equal(dash.indicators.acceptedCorrections, 0);
  assert.equal(dash.indicators.totalBookings, 11);
  assert.equal(dash.indicators.coherenceIndex, 73);
});
