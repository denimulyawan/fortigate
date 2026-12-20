import React, { useMemo, useState } from 'react';
import { PAGES } from '../lib/pages.js';

const MENU_ICONS = {
  'Dashboard': '📊',
  'Network': '🔀',
  'Policy & Objects': '🛡️',
  'Security Profiles': '🧰',
  'VPN': '🔗',
  'User & Authentication': '👥',
  'WiFi & Switch Controller': '📶',
  'System': '⚙️',
};

export const MENUS = ['Dashboard', ...Object.keys(PAGES.reduce((a, p) => (a[p.menu] = 1, a), {}))];

export function Sidebar({ activePageId, onNavigate }) {
  const [openMenus, setOpenMenus] = useState(() => {
    const page = PAGES.find(p => p.id === activePageId);
    return new Set([page ? page.menu : 'Dashboard']);
  });

  const toggle = m => setOpenMenus(prev => {
    const n = new Set(prev);
    n.has(m) ? n.delete(m) : n.add(m);
    return n;
  });

  const groups = useMemo(() => {
    const map = {};
    for (const p of PAGES) {
      (map[p.menu] = map[p.menu] || []).push(p);
    }
    return map;
  }, []);

  return (
    <nav className="sidebar">
      <div className={'side-group' + (openMenus.has('Dashboard') ? ' open' : '')}>
        <div className="side-title" onClick={() => { onNavigate('dashboard'); toggle('Dashboard'); }}>
          <span className="side-icon">{MENU_ICONS['Dashboard']}</span> Dashboard <span className="caret">▶</span>
        </div>
        <div className="side-sub">
          <a className={activePageId === 'dashboard' ? 'active' : ''} onClick={() => onNavigate('dashboard')}>
            <span className="side-icon">🖥️</span> Status
          </a>
          <a onClick={() => onNavigate('dashboard')}>
            <span className="side-icon">📈</span> Statistics
          </a>
        </div>
      </div>

      {MENUS.filter(m => m !== 'Dashboard').map(menu => {
        const pages = groups[menu] || [];
        if (!pages.length) return null;
        const isOpen = openMenus.has(menu);
        return (
          <div key={menu} className={'side-group' + (isOpen ? ' open' : '')}>
            <div className="side-title" onClick={() => toggle(menu)}>
              <span className="side-icon">{MENU_ICONS[menu] || '•'}</span> {menu} <span className="caret">▶</span>
            </div>
            <div className="side-sub">
              {pages.map(p => (
                <a key={p.id} className={activePageId === p.id ? 'active' : ''} onClick={() => onNavigate(p.id)}>
                  <span className="side-icon">▸</span> {p.submenu}
                </a>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function MenuBar({ activeMenu, onMenu }) {
  return (
    <div className="menubar">
      {MENUS.map(m => (
        <button key={m} className={'mbtn' + (activeMenu === m ? ' active' : '')} onClick={() => onMenu(m)}>
          <span>{MENU_ICONS[m]}</span> {m}
        </button>
      ))}
    </div>
  );
}
