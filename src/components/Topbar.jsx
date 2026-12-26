import React from 'react';
import { BellRing, LogOut, Plus, Search, Settings } from 'lucide-react';
import ThemeToggle from './ThemeToggle.jsx';
import { fileUrl } from '../services/api.js';

const TITLES = {
  dashboard: 'Dashboard',
  products: 'All products',
  certificates: 'Certificates',
  expiring: 'Expiring soon',
  expired: 'Expired',
};

const SUBTITLES = {
  dashboard: 'A clear view of everything you own and everything covered.',
  products: 'Browse, search and manage every product and certificate in your vault.',
  certificates: 'Keep your certificates and important documents safe with expiry reminders.',
  expiring: 'Coverage ending within 60 days — act before it lapses.',
  expired: 'Warranties and certificates that have already run out.',
};

function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((part) => part[0]).join('').toUpperCase() || 'U';
}

export default function Topbar({
  view, search, onSearch, onAdd, soonCount, user, onLogout, onOpenSettings,
}) {
  return (
    <header className="topbar">
      <div className="topbar-heading">
        <h1>{TITLES[view]}</h1>
        <p>{SUBTITLES[view]}</p>
      </div>
      <div className="topbar-actions">
        <label className="search-field">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search products, brands..."
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            aria-label="Search products"
          />
        </label>
        <ThemeToggle />
        {soonCount > 0 && (
          <div className="alert-pill" title={`${soonCount} warranties expiring soon`}>
            <BellRing size={17} />
            <span>{soonCount}</span>
          </div>
        )}
        <button className="btn btn-primary topbar-add" type="button" onClick={onAdd}>
          <Plus size={18} /> <span>Add product</span>
        </button>
        {user && (
          <div className="user-menu">
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenSettings}
              aria-label="Profile & settings"
              title="Profile & settings"
            >
              <Settings size={16} />
            </button>
            <button
              type="button"
              className="user-avatar avatar-btn"
              onClick={onOpenSettings}
              aria-label="Change profile photo"
              title="Change profile photo"
            >
              {user.profileImage ? <img src={fileUrl(user.profileImage)} alt="" className="user-avatar-img" /> : initials(user.name)}
            </button>
            <span className="user-meta">
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </span>
            <button
              type="button"
              className="icon-btn user-logout"
              onClick={onLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

