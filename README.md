# 🔎 Data Detective — « Peut-on faire confiance à ce résultat ? »

**Nuit de l’Info 2026 · Défi BGH – Data Detective**
Thème : **le Musée des Réussites de l’Humanité (2006 – 2046)**.

La billetterie du musée affiche pour chaque visite guidée un chiffre : *« 10 places disponibles »*.
Data Detective permet à n’importe qui de **vérifier ce chiffre** : voir d’où il vient, détecter les anomalies,
rejouer le calcul, comparer le résultat d’origine avec une correction proposée, **décider** et garder
**l’historique** de cette décision. Les données d’origine ne sont **jamais** modifiées ni supprimées.

---

## 1. Démarrage rapide (5 minutes)

### Prérequis
- **Node.js 20 ou 22 (LTS)** → https://nodejs.org (vérifier avec `node -v`)
- Aucun autre logiciel : la base SQLite est un simple fichier créé automatiquement.
- Aucune connexion internet nécessaire une fois les dépendances installées.

### Installation et lancement
```bash
cd data-detective
npm install          # installe le serveur ET le client en une seule fois
npm run dev          # lance l'API (port 3001) et l'interface (port 5173)
```
Ouvrir **http://localhost:5173** dans le navigateur.

### Autres commandes
| Commande | Rôle |
|---|---|
| `npm test` | Lance les 13 tests automatiques (règles de calcul, détection, API de bout en bout) |
| `npm run seed` | Remet la base de démonstration à zéro (serveur arrêté) |
| `npm start` | Mode « production » : compile l’interface puis tout est servi sur **http://localhost:3001** |

> Il existe aussi un bouton **« Réinitialiser la démo »** dans la page *Données sources* (cliquer deux fois pour confirmer).

### En cas de problème
- **`npm install` échoue sur `better-sqlite3`** : utilisez Node 20 ou 22 LTS (pas une version impaire/expérimentale). Sous Windows, si la compilation est demandée, installez les « Build Tools for Visual Studio » ou passez à Node 22 LTS.
- **Port déjà utilisé** : `PORT=4000 npm start` (Linux/macOS) ou `set PORT=4000 && npm start` (Windows).
- **« Impossible de joindre le serveur »** dans l’interface : le serveur API n’est pas lancé, relancez `npm run dev`.

---

## 2. Le cas de démonstration

Visite **VG-2046-01 « Les inventions qui ont changé 2046 »**, salle de **20 places**.

| Ligne | Référence | Visiteur | Places | Enregistrée |
|---|---|---|---|---|
| #1 | R001 | Famille Martin | 2 | 01/12 09:12:40 |
| #2 | R002 | Club robotique Nguyen | 3 | 01/12 11:30:05 |
| #3 | R003 | Amina Diallo | 2 | 02/12 14:02:11 |
| #4 | **R003** | **Amina Diallo** | **2** | **02/12 14:02:13** ← doublon |
| #5 | R004 | Lucas Bernard | 1 | 03/12 16:45:00 |

- Résultat d’origine : `20 − (2 + 3 + 2 + 2 + 1) = 10`
- Anomalie : **R003 apparaît deux fois** (même visiteur, mêmes places, 2 secondes d’écart).
- Correction proposée : `20 − (2 + 3 + 2 + 1) = 12` → **+2 places**.
- Le doublon doit être **confirmé** par une personne avant d’accepter (case obligatoire).
- La ligne #4 n’est pas supprimée : elle est **exclue du calcul**, avec un lien vers la décision.

Trois autres visites complètent la démo :

| Visite | Capacité | Particularité | Origine → Proposé |
|---|---|---|---|
| VG-2046-02 Énergies propres | 15 | R103 = **−2 places** (ancien import CSV) | 10 → 8 |
| VG-2046-03 Médecine du futur | 12 | Données saines | 3 → 3 |
| VG-2046-04 L’humanité dans les étoiles | 10 | Aucune réservation (état vide) | 10 |

---

## 3. Architecture

```
Navigateur (React + Vite)                 Serveur (Node.js + Express)                  SQLite
┌──────────────────────────┐   fetch    ┌───────────────────────────────────┐        ┌──────────────┐
│ pages/  (écrans)         │  /api/...  │ routes/api.js      (HTTP)         │        │ tours        │
│ components/ (UI)         │ ─────────▶ │ services/          (logique)      │ ─────▶ │ bookings 🔒  │
│ api/client.js (appels)   │ ◀───────── │ domain/  calcul + détection (pur) │        │ verifications│
└──────────────────────────┘    JSON    │ repositories/      (accès données)│        │ anomalies    │
                                        └───────────────────────────────────┘        │ decisions 🔒 │
                                                                                      │ exclusions   │
                                                                                      └──────────────┘
```

Séparation demandée par le sujet :

| Responsabilité | Fichier(s) |
|---|---|
| Interface (UI) | `client/src/pages/*`, `client/src/components/*` |
| Logique métier | `server/src/services/*` |
| Accès aux données | `server/src/repositories/*`, `server/src/db/*` |
| Détection d’anomalies | `server/src/domain/anomalyDetector.js` |
| Règle de calcul | `server/src/domain/calculation.js` |
| Décisions | `server/src/services/verificationService.js` → `recordDecision()` |
| Audit / historique | tables `verifications`, `anomalies`, `decisions`, `booking_exclusions` |

**Pas d’IA externe** : la détection est déterministe, testée, et fonctionne hors ligne.

---

## 4. Schéma de la base de données

Fichier complet commenté : `server/src/db/schema.sql`.

| Table | Contenu | Règle |
|---|---|---|
| `tours` | Visites guidées : code, titre, salle, créneau, **capacité** | — |
| `bookings` | Réservations = **données sources** | 🔒 `UPDATE` et `DELETE` bloqués par des triggers SQLite |
| `verifications` | Une enquête : valeur d’origine, valeur proposée, statut, **empreinte** des données, **copie figée** (`snapshot_json`) | statut : `a_decider`, `en_revue`, `correction_acceptee`, `aucune_anomalie` |
| `anomalies` | Anomalies d’une enquête : type, gravité, explication, preuves (JSON), impact | — |
| `decisions` | Décision humaine : `accepter` / `revue`, raison, commentaire, auteur, rôle, date | 🔒 journal en ajout seul |
| `booking_exclusions` | Réservation exclue du calcul + décision qui le justifie | une réservation ne peut être exclue qu’une fois |

**Pourquoi des « exclusions » ?** Accepter une correction n’efface rien : on ajoute une ligne qui dit
« la réservation #4 n’est plus comptée, à cause de la décision n°1 ». On peut toujours voir la donnée d’origine.

**Pourquoi une « empreinte » ?** C’est un hachage SHA-256 des réservations. Si quelqu’un ajoute une réservation
après une enquête, l’empreinte change : l’ancienne enquête est marquée « données modifiées » et on ne peut plus
décider dessus (erreur 409), il faut relancer une vérification.

---

## 5. Pages et navigation

| URL | Page | Contenu |
|---|---|---|
| `/` | Tableau de bord | Résultat mis en avant + bouton **« Vérifier ce résultat »**, 4 indicateurs, liste des visites, activité récente |
| `/verifier/:tourId` | (transition) | Lance l’enquête puis redirige |
| `/enquete/:id` | Enquête | 1 Résultat · 2 Données sources (lignes suspectes surlignées) · 3 Règle · 4 Anomalies + preuves · 5 Rejeu du calcul (origine vs corrigé, différence, pas à pas, explication) · Décision · 6 Journal |
| `/historique` | Historique | Tableau filtrable + recherche, bouton **Rouvrir** |
| `/sources/:tourId` | Données sources | Réservations brutes, état de chaque ligne, ajout d’une réservation de test, réinitialisation |
| `/methode` | Méthode | Règles de détection, formule de l’indicateur, garanties |

États gérés partout : **chargement** (spinner), **vide** (message + action), **erreur** (message + « Réessayer »).
Interface responsive : sur mobile, menu latéral repliable et tableaux affichés en cartes.

---

## 6. Flux de données (exemple complet)

1. **Tableau de bord** → `GET /api/dashboard` : le serveur lit les réservations, calcule `10`, lance la détection *en lecture* (1 anomalie) et renvoie les indicateurs.
2. Clic **« Vérifier ce résultat »** → `POST /api/tours/1/verifications` :
   - si une enquête existe déjà **et** que les données n’ont pas changé → elle est rouverte ;
   - sinon : détection, calcul d’origine, calcul rejoué, copie figée → nouvelle ligne dans `verifications` + `anomalies`.
3. Page **Enquête** → `GET /api/verifications/1` : tout est relu depuis la base (rien n’est codé en dur dans l’interface).
4. **Décision** → `POST /api/verifications/1/decisions` `{ decision, reason, comment, author, role, confirmed }` :
   - validation (action connue, raison obligatoire, confirmation obligatoire pour accepter, « Autre » ⇒ commentaire) ;
   - refus si déjà décidé (409), si les données ont changé (409), ou s’il n’y a rien à corriger (422) ;
   - en **transaction** : ajout de la décision + des exclusions + mise à jour du statut.
5. **Rafraîchir la page** : le tableau de bord affiche `12` (« Correction validée · origine : 10 ») — lu depuis SQLite.
6. **Historique** → `GET /api/verifications` puis **Rouvrir** → la même page Enquête, avec le journal des décisions.

### API
| Méthode | URL | Rôle |
|---|---|---|
| GET | `/api/dashboard` | Données du tableau de bord |
| GET | `/api/indicators` | Indicateurs de qualité seuls |
| GET | `/api/rules` | Règle de calcul et types d’anomalies |
| GET | `/api/tours` · `/api/tours/:id` | Visites / détail avec réservations |
| POST | `/api/tours/:id/bookings` | Ajouter une réservation (validation stricte) |
| POST | `/api/tours/:id/verifications` | Lancer ou rouvrir une enquête |
| GET | `/api/verifications` · `/api/verifications/:id` | Historique / détail d’une enquête |
| POST | `/api/verifications/:id/decisions` | Enregistrer une décision |
| POST | `/api/demo/reset` | Réinitialiser la démo |

Les erreurs ont toujours la forme `{ "error": { "code", "message", "details" } }` avec un message en français.

---

## 7. Règles de détection

| Type | Gravité | Condition | Correction proposée |
|---|---|---|---|
| `doublon` | Critique | Même référence, même visiteur, mêmes places | Garder la 1ʳᵉ ligne, exclure les copies |
| `reference_en_conflit` | Attention | Même référence, contenu différent | **Aucune** (revue humaine obligatoire) |
| `places_invalides` | Critique | Places ≤ 0 ou non entières | Exclure la ligne |
| `surreservation` | Critique | Places réservées > capacité (après corrections) | **Aucune** |

## 8. Indicateurs de qualité

- **Anomalies détectées** : nombre d’anomalies trouvées dans les données actuelles (ouvertes + résolues).
- **Corrections acceptées** : nombre de décisions « accepter ».
- **En attente de revue** : anomalies encore ouvertes (décision attendue ou laissée en revue).
- **Fiabilité des données** : *À surveiller* (une anomalie ouverte) · *Non vérifiée* (rien d’ouvert mais un résultat jamais vérifié) · *Fiable*.
- **Indice interne de cohérence** = (réservations sans anomalie ouverte ÷ total des réservations) × 100.
  ⚠️ C’est un **indicateur interne**, pas une mesure scientifique de fiabilité. Avec les données de démo : 8/11 = 73 %, puis 10/11 = 91 % après correction de R003.

---

## 9. Arborescence et rôle de chaque fichier

```
data-detective/
├── package.json                 Scripts racine (npm workspaces : server + client)
├── README.md                    Ce document
├── docs/
│   ├── DEMO.md                  Script de démonstration (2–3 min) + questions du jury
│   └── PLAN.md                  MVP / options, répartition à deux, checklist de test
├── server/
│   ├── package.json             Dépendances : express, better-sqlite3
│   ├── data/                    (créé au lancement) fichier data-detective.sqlite
│   ├── src/
│   │   ├── index.js             Démarre le serveur sur le port 3001
│   │   ├── app.js               Crée l’app Express, sert l’interface compilée, gère les erreurs
│   │   ├── routes/api.js        Toutes les routes /api (aucune logique métier ici)
│   │   ├── services/
│   │   │   ├── tourService.js           Résultat affiché, statut d’une visite, ajout de réservation
│   │   │   ├── verificationService.js   Lancer / rouvrir une enquête, enregistrer une décision
│   │   │   └── qualityService.js        Indicateurs et tableau de bord
│   │   ├── domain/
│   │   │   ├── calculation.js           Règle de calcul (fonction pure)
│   │   │   └── anomalyDetector.js       Détection d’anomalies (fonction pure)
│   │   ├── repositories/
│   │   │   ├── tourRepository.js        Requêtes SQL : visites, réservations, exclusions
│   │   │   └── verificationRepository.js Requêtes SQL : enquêtes, anomalies, décisions, historique
│   │   ├── db/
│   │   │   ├── schema.sql       Tables + triggers de protection
│   │   │   ├── database.js      Connexion, création du schéma, remise à zéro
│   │   │   ├── seed.js          Données de démonstration
│   │   │   └── reset.js         Commande npm run seed
│   │   └── utils/
│   │       ├── errors.js        Erreurs métier (404, 400, 409…)
│   │       └── validation.js    Validation des décisions et réservations
│   └── tests/
│       ├── domain.test.js       Tests du calcul et de la détection
│       └── api.test.js          Parcours complet sur une base temporaire
└── client/
    ├── package.json             Dépendances : react, react-router, vite
    ├── vite.config.js           Redirige /api vers le serveur en développement
    ├── index.html               Page HTML de base
    └── src/
        ├── main.jsx             Monte React + le routeur
        ├── App.jsx              Plan des URL
        ├── api/client.js        Toutes les requêtes vers l’API
        ├── hooks/useApi.js      Chargement + états loading/erreur
        ├── utils/format.js      Dates, libellés, couleurs des statuts
        ├── components/          Layout, Icon, ui (badges, cartes, états), DecisionPanel, CalculationCompare
        ├── pages/               Dashboard, StartVerification, Investigation, History, Sources, Method, NotFound
        └── styles/app.css       Tout le style (variables de couleurs en haut du fichier)
```

### Comment les fichiers communiquent
`pages/Investigation.jsx` → `api/client.js` → `GET /api/verifications/:id` → `routes/api.js` →
`verificationService.getVerificationDetail()` → `verificationRepository` (SQL) → réponse JSON → affichage.

---

## 10. Intégration dans le projet national

Data Detective est pensé comme un **module de la billetterie du musée** : le résultat vérifié est un vrai chiffre
de l’application (les places disponibles d’une visite), avec le bouton « Vérifier ce résultat » juste à côté.
Pour l’intégrer à votre site du musée :
1. Gardez les tables `tours` / `bookings` (ou faites pointer les repositories vers vos propres tables).
2. Ajoutez à côté de votre affichage « places disponibles » un lien vers `/verifier/<id de la visite>`.
3. Pour vérifier un autre chiffre (ex. nombre d’œuvres par salle), ajoutez une règle dans `domain/calculation.js`
   et des contrôles dans `domain/anomalyDetector.js` : le reste (enquête, décision, historique) est réutilisable.
