// Page "Méthode" : explique simplement les règles utilisées (pour le jury et les utilisateurs).
import { Link } from 'react-router';
import { PageHeader, Card, Badge } from '../components/ui.jsx';

export default function Method() {
  return (
    <>
      <PageHeader
        eyebrow="Transparence"
        title="Comment Data Detective vérifie un résultat"
        description="Pas de boîte noire : voici exactement les règles appliquées. La détection est déterministe et fonctionne sans connexion internet."
      />
      <div className="grid-2">
        <Card step="1" title="Le résultat vérifié">
          <p>La billetterie du musée affiche, pour chaque visite guidée, le nombre de places encore disponibles :</p>
          <div className="formula">Places disponibles = Capacité − Σ places réservées</div>
          <p className="muted">Exemple : 20 − (2 + 3 + 2 + 2 + 1) = 10.</p>
        </Card>
        <Card step="2" title="Les règles de détection">
          <ul className="rules">
            <li><Badge tone="danger">Critique</Badge> <b>Doublon</b> : même référence, même visiteur, même nombre de places. La première ligne est gardée, les copies sont proposées à l’exclusion.</li>
            <li><Badge tone="warning">Attention</Badge> <b>Référence en conflit</b> : même référence mais contenus différents. Aucune correction automatique, revue humaine obligatoire.</li>
            <li><Badge tone="danger">Critique</Badge> <b>Places invalides</b> : zéro ou négatif. La ligne est proposée à l’exclusion.</li>
            <li><Badge tone="danger">Critique</Badge> <b>Capacité dépassée</b> : plus de places réservées que de places dans la salle.</li>
          </ul>
        </Card>
        <Card step="3" title="La correction">
          <p>Le calcul est <b>rejoué</b> avec la même règle, en retirant uniquement les lignes suspectes. On compare ensuite le résultat d’origine et le résultat proposé, avec la différence et son explication.</p>
          <p>Une correction n’est <b>jamais</b> appliquée automatiquement : une personne doit accepter, en donnant une raison et en confirmant avoir vérifié.</p>
        </Card>
        <Card step="4" title="Données préservées et traçabilité">
          <ul className="rules">
            <li>Les réservations sont protégées en base : <code>UPDATE</code> et <code>DELETE</code> sont bloqués par des déclencheurs SQLite.</li>
            <li>Accepter une correction crée une <b>exclusion</b> liée à la décision, pas une suppression.</li>
            <li>Chaque décision est horodatée, signée et ajoutée à un journal non modifiable.</li>
            <li>Chaque enquête garde une copie figée des données : on peut la <Link to="/historique">rouvrir</Link> plus tard.</li>
          </ul>
        </Card>
        <Card step="5" title="Indicateurs de qualité" className="grid-span">
          <div className="formula">Indice interne de cohérence = (réservations sans anomalie ouverte ÷ total des réservations) × 100</div>
          <p>
            C’est un <b>indicateur interne</b> : il dit quelle part des lignes n’est concernée par aucune anomalie ouverte. Il ne prouve pas que les données sont « vraies »
            et n’a pas de valeur scientifique. Le statut de fiabilité suit des règles simples :
          </p>
          <ul className="rules">
            <li><Badge tone="warning">À surveiller</Badge> au moins une anomalie est ouverte (décision attendue ou en revue).</li>
            <li><Badge tone="neutral">Non vérifiée</Badge> aucune anomalie ouverte, mais un résultat n’a pas encore été vérifié.</li>
            <li><Badge tone="success">Fiable</Badge> tous les résultats sont vérifiés et aucune anomalie n’est ouverte.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
