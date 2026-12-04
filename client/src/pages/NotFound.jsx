import { Link } from 'react-router';
import { EmptyState } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <EmptyState icon="search" title="Page introuvable" action={<Link className="btn btn--primary" to="/">Retour au tableau de bord</Link>}>
      Même Data Detective ne trouve pas cette page.
    </EmptyState>
  );
}
