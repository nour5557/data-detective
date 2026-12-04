// Structure commune : barre latérale (ordinateur) / barre du haut (mobile) + contenu.
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import Icon from './Icon.jsx';

const NAV = [
  { to: '/', label: 'Tableau de bord', icon: 'dashboard', end: true },
  { to: '/sources', label: 'Données sources', icon: 'database' },
  { to: '/historique', label: 'Historique', icon: 'history' },
  { to: '/methode', label: 'Méthode', icon: 'formula' },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="sidebar__brand">
          <span className="logo" aria-hidden="true"><Icon name="search" size={20} strokeWidth={2.5} /></span>
          <div>
            <strong>Data Detective</strong>
            <small>Musée des Réussites 2006–2046</small>
          </div>
          <button className="sidebar__close" onClick={() => setOpen(false)} aria-label="Fermer le menu">
            <Icon name="x" />
          </button>
        </div>
        <nav aria-label="Navigation principale">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="nav-link" onClick={() => setOpen(false)}>
              <Icon name={item.icon} /> {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__footer">
          <p className="sidebar__question">« Peut-on faire confiance à ce résultat ? »</p>
          <p className="muted small">Nuit de l’Info 2026 · Défi BGH</p>
        </div>
      </aside>
      {open && <div className="backdrop" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="topbar__menu" onClick={() => setOpen(true)} aria-label="Ouvrir le menu">
            <Icon name="menu" />
          </button>
          <strong>Data Detective</strong>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
