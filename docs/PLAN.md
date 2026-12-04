# 🧭 Plan de projet — Data Detective

## Fonctionnalités essentielles (MVP) — toutes livrées ✅
- Résultat d’origine affiché depuis la base + bouton « Vérifier ce résultat »
- Données sources en lecture seule, règle et formule visibles
- Détection du doublon R003 avec preuves
- Rejeu du calcul : 10 → 12, différence et explication
- Décision « Accepter » / « Laisser en revue » avec raison, commentaire, confirmation
- Historique persistant (SQLite) avec réouverture d’une enquête
- Indicateurs : anomalies, corrections acceptées, en attente, statut de fiabilité
- Données de démo, états vides / chargement / erreur, responsive

## Améliorations incluses (au-delà du minimum) ✅
- Trois autres règles : valeur invalide, référence en conflit, surréservation
- Protection des données sources **au niveau de la base** (triggers)
- Empreinte des données : une enquête périmée est détectée
- Calcul pas à pas, page *Méthode*, ajout de réservation pour tester en direct, réinitialisation de la démo
- 13 tests automatiques

## Idées si vous avez encore du temps (optionnel)
- Export CSV/PDF de l’historique
- Connexion utilisateur avec rôles réels (aujourd’hui le rôle est déclaratif)
- Vérifier un deuxième type de résultat du musée (ex. fréquentation d’une salle)
- Version anglaise de l’interface

## Répartition à deux (si vous voulez vous approprier le code)
| Personne A — « back-end & données » | Personne B — « interface & démo » |
|---|---|
| `server/src/db/*` (schéma, seed) | `client/src/pages/Dashboard.jsx`, `History.jsx`, `Sources.jsx` |
| `server/src/domain/*` (calcul, détection) | `client/src/pages/Investigation.jsx` + `components/*` |
| `server/src/services/*`, `routes/api.js` | `client/src/styles/app.css` (couleurs, responsive) |
| `npm test` et les tests | `docs/DEMO.md` : répéter la démo, préparer les réponses |

Point de contact entre vous deux : le **format JSON de l’API** (README, section 6).

## ✅ Checklist de test manuel (≈ 5 min)
1. `npm test` → 13 tests verts.
2. Tableau de bord : 10 places, « 1 anomalie détectée », fiabilité « À surveiller », indice 73 %.
3. Vérifier ce résultat : lignes #3/#4 surlignées, preuves, 10 → 12, différence +2.
4. Enregistrer sans action ni raison → erreurs affichées. Accepter sans cocher → erreur.
5. Accepter correctement → message de confirmation, journal mis à jour.
6. F5 → toujours accepté. Tableau de bord → 12 places, « origine : 10 », indice 91 %.
7. Données sources : ligne #4 toujours présente, barrée, « Exclue du calcul ».
8. Historique : la ligne apparaît avec raison/commentaire/date ; « Rouvrir » fonctionne.
9. Visite 02 → « Laisser en revue » → statut « En revue », chiffre inchangé.
10. Visite 04 → état vide. Arrêter le serveur et recharger → message d’erreur avec « Réessayer ».
11. Affichage mobile (outils développeur, 390 px) : menu repliable, tableaux en cartes.
