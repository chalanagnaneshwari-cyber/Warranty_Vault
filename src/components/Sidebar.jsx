import React from 'react';
import {
  AlertTriangle,
  Award,
  Clock3,
  LayoutDashboard,
  PackageOpen,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

const logoUrl = `${import.meta.env.BASE_URL}logo.png`;

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'products', label: 'All products', icon: PackageOpen, countKey: 'total' },
  { key: 'certificates', label: 'Certificates', icon: Award, countKey: 'certificates' },
  { key: 'expiring', label: 'Expiring soon', icon: Clock3, countKey: 'soon' },
  { key: 'expired', label: 'Expired', icon: AlertTriangle, countKey: 'expired' },
];

export default function Sidebar({ view, setView, stats, onAdd, onClear }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark logo-mark">
          <img src={logoUrl} alt="PramaanVault logo" />
        </div>
        <div>
          <div className="brand-name">PramaanVault</div>
          <div className="brand-tagline">Bills, warranties &amp; certificates</div>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <div className="nav-heading">Workspace</div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const count = item.countKey ? stats[item.countKey] : null;
          return (
            <button
              key={item.key}
              type="button"
              className={`nav-item${view === item.key ? ' active' : ''}`}
              onClick={() => setView(item.key)}
              aria-current={view === item.key ? 'page' : undefined}
            >
              <Icon size={19} strokeWidth={1.9} />
              <span className="nav-label">{item.label}</span>
              {count > 0 && <span className={`nav-count ${item.key}`}>{count}</span>}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button className="sidebar-add" type="button" onClick={onAdd}>
          <Plus size={18} /> Add product
        </button>
        <div className="sidebar-tip">
          <ShieldCheck size={16} />
          <span>Your vault is synced with MongoDB.</span>
        </div>
        <button className="sidebar-clear" type="button" onClick={onClear}>
          <Trash2 size={15} /> Delete all data
        </button>
      </div>
    </aside>
  );
}
