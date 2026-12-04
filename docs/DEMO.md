# 🎤 Démonstration jury — Data Detective (2 à 3 minutes)

**Avant de commencer** : `npm run dev`, ouvrir http://localhost:5173, puis *Données sources → Réinitialiser la démo*
(cliquer deux fois). Fenêtre du navigateur en plein écran.

---

## Script minuté

### 0:00 – 0:20 · Le contexte
> « Nous sommes en 2046, au Musée des Réussites de l’Humanité. La billetterie affiche, pour la visite
> *Les inventions qui ont changé 2046*, **10 places disponibles**. Un responsable va s’en servir pour
> accepter ou refuser des groupes. Notre question : **peut-on faire confiance à ce chiffre ?** »

👉 Montrer la grande carte bleue du tableau de bord : le chiffre **10**, le badge **« 1 anomalie détectée »**,
les indicateurs (fiabilité **« À surveiller »**).

### 0:20 – 0:45 · Les données suspectes
👉 Cliquer **« Vérifier ce résultat »**.
> « Data Detective ouvre une enquête. D’abord, d’où vient le chiffre : voici les 5 réservations sources,
> en lecture seule, et la règle : capacité moins la somme des places. »

👉 Montrer le tableau : les lignes **#3 et #4 surlignées**.

### 0:45 – 1:15 · L’anomalie et les preuves
👉 Descendre à la section 4.
> « Anomalie critique : **R003 est comptée deux fois**. Les preuves : même référence, même visiteuse,
> même nombre de places, enregistrées **à 2 secondes d’intervalle** — un double clic sur le formulaire.
> La détection est déterministe : pas d’IA, pas d’internet, des règles testées. »

👉 Montrer l’encadré orange : *« À confirmer avant d’accepter »*.

### 1:15 – 1:45 · Le calcul rejoué
👉 Section 5.
> « On rejoue **le même calcul**, en retirant seulement la copie : 20 − (2 + 3 + 2 + 1) = **12**.
> L’écart est de **+2**, et le pas à pas montre exactement quelle ligne fait la différence. »

### 1:45 – 2:20 · La décision
👉 Choisir **« Accepter la correction »**, raison *« Doublon confirmé : double envoi du formulaire »*,
nom *« Jury »*, commentaire court. Essayer d’enregistrer **sans cocher** la confirmation → message d’erreur.
> « Rien n’est automatique : il faut confirmer que le doublon a bien été vérifié. »

👉 Cocher, enregistrer → **message de confirmation**, journal mis à jour.

### 2:20 – 2:50 · Traçabilité
👉 **Rafraîchir la page (F5)** → la décision est toujours là (base SQLite).
👉 **Tableau de bord** : **12** places, badge *« Correction validée · origine : 10 »*, indicateurs mis à jour.
👉 **Données sources** : la ligne #4 est **toujours là**, barrée, « Exclue du calcul · enquête n° 1 ».
👉 **Historique** → **Rouvrir**.
> « La donnée d’origine n’est jamais modifiée — c’est même bloqué dans la base. Chaque décision est
> horodatée, justifiée, et on peut rouvrir l’enquête pour comprendre ce qui s’est passé. »

### Conclusion (une phrase)
> « Data Detective transforme un chiffre qu’on subit en un chiffre qu’on peut **comprendre, contester et corriger** — sans jamais effacer la vérité d’origine. »

---

## Bonus si le jury a du temps
- **Visite 02 (Énergies)** : une réservation à **−2 places** gonfle le résultat. Choisir **« Laisser en revue »** → le statut passe à *En revue*, le chiffre d’origine reste affiché.
- **Test en direct** : *Données sources → Visite 03* → ajouter une réservation `R203 / Marc Lefèvre / 3`
  → relancer la vérification → le nouveau doublon est détecté, et l’ancienne enquête est marquée « données modifiées ».
- **Visite 04** : aucune réservation → état vide propre, 10 places sur 10.

---

## ❓ Questions probables du jury

**Pourquoi ne pas supprimer simplement le doublon ?**
Parce qu’on perdrait la preuve. On ajoute une *exclusion* liée à une décision signée. La ligne reste visible,
et la base refuse toute modification ou suppression des réservations (triggers SQLite).

**Et si ce n’était pas un doublon (quelqu’un qui a vraiment réservé deux fois) ?**
C’est pour ça que la correction n’est jamais automatique : il faut cocher une confirmation, sinon on peut
« Laisser en revue ». Si la même référence a des contenus différents, aucune correction n’est proposée.

**Votre détection utilise-t-elle de l’IA ?**
Non. Ce sont des règles déterministes, explicables, testées (13 tests automatiques) et qui fonctionnent hors ligne.
Une IA pourrait aider à expliquer, mais pas à décider : un résultat de confiance doit être reproductible.

**Comment savez-vous que le résultat corrigé est juste ?**
On ne change pas la règle de calcul : on rejoue exactement la même formule sans la ligne suspecte, et on montre
le calcul pas à pas. Chacun peut refaire le calcul à la main.

**Que signifie votre pourcentage de fiabilité ?**
C’est un *indice interne de cohérence* : la part des réservations sans anomalie ouverte. Sa formule est affichée,
et il est présenté comme un indicateur interne, pas comme une mesure scientifique.

**Que se passe-t-il si les données changent après une enquête ?**
Chaque enquête garde une empreinte (SHA-256) des données. Si elles changent, l’enquête est marquée « données
modifiées », on ne peut plus décider dessus et il faut relancer une vérification.

**Peut-on décider deux fois ou envoyer une décision invalide ?**
Non : le serveur valide tout (action, raison, confirmation, longueur), refuse une enquête déjà clôturée (409)
et enregistre la décision dans une transaction.

**Le chiffre affiché vient-il vraiment de la base ?**
Oui : aucun résultat n’est codé en dur dans l’interface. Rafraîchissez la page ou redémarrez le serveur, tout est relu depuis SQLite.

**Est-ce utilisable par quelqu’un qui n’est pas informaticien ?**
Oui : textes en français simple, une explication « Pourquoi le résultat change-t-il ? », couleurs cohérentes
(vert validé, orange attention, rouge grave), et une page *Méthode* qui explique toutes les règles.

**Comment l’étendre à d’autres chiffres du musée ?**
Ajouter une règle de calcul et des contrôles dans `server/src/domain/`. L’enquête, la décision et l’historique sont génériques.
