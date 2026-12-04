// Composants d'interface réutilisables : badges, cartes, états vides / chargement / erreur.
import { Link } from 'react-router';
import Icon from './Icon.jsx';

export function Badge({ tone = 'neutral', children, icon }) {
  return (
    <span className={`badge badge--${tone}`}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  return severity === 'critique' ? (
    <Badge tone="danger" icon="alert">Critique</Badge>
  ) : (
    <Badge tone="warning" icon="alert">Attention</Badge>
  );
}

export function Card({ title, subtitle, icon, actions, step, children, className = '', id }) {
  return (
    <section className={`card ${className}`} id={id}>
      {(title || actions) && (
        <header className="card__header">
          <div className="card__heading">
            {step && <span className="card__step">{step}</span>}
            {icon && !step && <span className="card__icon"><Icon name={icon} /></span>}
            <div>
              {title && <h2 className="card__title">{title}</h2>}
              {subtitle && <p className="card__subtitle">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
    </section>
  );
}

export function Kpi({ label, value, hint, tone = 'neutral', icon }) {
  return (
    <div className={`kpi kpi--${tone}`}>
      <div className="kpi__top">
        <span className="kpi__label">{label}</span>
        {icon && <span className="kpi__icon"><Icon name={icon} size={16} /></span>}
      </div>
      <div className="kpi__value">{value}</div>
      {hint && <div className="kpi__hint">{hint}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions, back }) {
  return (
    <div className="page-header">
      <div>
        {back && (
          <Link to={back.to} className="back-link">
            <Icon name="arrowLeft" size={16} /> {back.label}
          </Link>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-header__desc">{description}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  );
}

export function Loading({ label = 'Chargement…' }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function Skeleton({ lines = 3 }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <Icon name="alert" size={28} />
      <h3>Un problème est survenu</h3>
      <p>{error?.message || 'Erreur inconnue.'}</p>
      {onRetry && (
        <button className="btn btn--secondary" onClick={onRetry}>
          <Icon name="refresh" size={16} /> Réessayer
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon = 'search', title, children, action }) {
  return (
    <div className="state state--empty">
      <span className="state__icon"><Icon name={icon} size={24} /></span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Alert({ tone = 'info', title, children, icon }) {
  const defaultIcon = { success: 'checkCircle', warning: 'alert', danger: 'alert', info: 'info' }[tone];
  return (
    <div className={`alert alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={icon || defaultIcon} size={18} />
      <div>
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
