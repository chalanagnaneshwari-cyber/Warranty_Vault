import React, { useMemo, useState } from 'react';
import { LoaderCircle, RefreshCw, ServerCrash } from 'lucide-react';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import Dashboard from './components/Dashboard.jsx';
import ProductDetailModal from './components/ProductDetailModal.jsx';
import ProductFormModal from './components/ProductFormModal.jsx';
import ProductList from './components/ProductList.jsx';
import Sidebar from './components/Sidebar.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import ToastStack from './components/ToastStack.jsx';
import Topbar from './components/Topbar.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useWarranty } from './context/WarrantyContext.jsx';

const SORTERS = {
  expiry: (a, b) => a.daysRemaining - b.daysRemaining,
  newest: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  name: (a, b) => a.name.localeCompare(b.name),
  purchase: (a, b) => b.purchaseDate.localeCompare(a.purchaseDate),
};

export default function App() {
  const {
    items, stats, deleteProduct, clearAll, loading, loadError, refresh,
  } = useWarranty();
  const { user, logout } = useAuth();
  const [view, setView] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('expiry');
  const [formMode, setFormMode] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

  const detailProduct = items.find((item) => item.id === detailId) || null;

  const visibleItems = useMemo(() => {
    let list = items;

    if (view === 'certificates') list = list.filter((item) => item.recordType === 'certificate');
    else if (view === 'expiring') list = list.filter((item) => item.status === 'soon');
    else if (view === 'expired') list = list.filter((item) => item.status === 'expired');
    else if (status !== 'all') list = list.filter((item) => item.status === status);

    if (category !== 'All') list = list.filter((item) => item.category === category);

    const query = search.trim().toLowerCase();
    if (query) {
      list = list.filter((item) => [
        item.name, item.brand, item.category, item.store,
      ].some((field) => String(field || '').toLowerCase().includes(query)));
    }

    return [...list].sort(SORTERS[sort] || SORTERS.expiry);
  }, [items, view, status, category, search, sort]);

  if (loading) {
    return (
      <div className="app-state">
        <div className="app-state-card">
          <div className="app-state-icon">
            <LoaderCircle size={27} className="spin" />
          </div>
          <h1>Opening your vault</h1>
          <p>Connecting to the PramaanVault API…</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="app-state">
        <div className="app-state-card">
          <div className="app-state-icon error">
            <ServerCrash size={27} />
          </div>
          <h1>Can&apos;t reach your vault</h1>
          <p>{loadError}</p>
          <button className="btn btn-primary" type="button" onClick={() => refresh()}>
            <RefreshCw size={17} /> Try again
          </button>
          <p className="app-state-hint">
            Start MongoDB and the API with <code>npm run dev</code>, then retry.
          </p>
        </div>
      </div>
    );
  }

  const changeView = (nextView) => {
    setView(nextView);
    setStatus('all');
    if (nextView === 'dashboard') setSearch('');
  };

  const changeSearch = (value) => {
    setSearch(value);
    if (value && view === 'dashboard') setView('products');
  };

  const changeStatus = (value) => {
    if (value === 'all') {
      setView('products');
      setStatus('all');
    } else if (view !== 'products') {
      setView(value === 'expired' ? 'expired' : 'expiring');
      setStatus('all');
    } else {
      setStatus(value);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setStatus('all');
    setSort('expiry');
    setView('products');
  };

  const openAdd = () => setFormMode({
    type: 'new',
    defaultType: view === 'certificates' ? 'certificate' : 'product',
  });

  const openEdit = (product) => {
    setDetailId(null);
    setFormMode({ type: 'edit', product });
  };

  const askDelete = (product) => {
    setConfirm({
      title: `Delete ${product.name}?`,
      message: 'The product details and its saved bill will be permanently removed from your vault on the server. This cannot be undone.',
      onConfirm: () => {
        deleteProduct(product.id);
        setDetailId(null);
        setConfirm(null);
      },
    });
  };

  const askClearAll = () => {
    setConfirm({
      title: 'Delete everything?',
      message: 'All products and bill photos saved on the server will be permanently removed.',
      confirmLabel: 'Delete all',
      onConfirm: () => {
        clearAll();
        setDetailId(null);
        setConfirm(null);
        setView('dashboard');
      },
    });
  };

  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        setView={changeView}
        stats={stats}
        onAdd={openAdd}
        onClear={askClearAll}
      />

      <main className="main">
        <Topbar
          view={view}
          search={search}
          onSearch={changeSearch}
          onAdd={openAdd}
          soonCount={stats.soon}
          user={user}
          onLogout={logout}
          onOpenSettings={() => setShowSettings(true)}
        />
        <div className="content">
          {view === 'dashboard' ? (
            <Dashboard
              onOpenProduct={(product) => setDetailId(product.id)}
              onGoToProducts={() => changeView('products')}
              onGoToCertificates={() => changeView('certificates')}
            />
          ) : (
            <ProductList
              items={visibleItems}
              view={view}
              search={search}
              category={category}
              status={status}
              sort={sort}
              onCategory={setCategory}
              onStatus={changeStatus}
              onSort={setSort}
              onReset={resetFilters}
              onAdd={openAdd}
              onOpenProduct={(product) => setDetailId(product.id)}
            />
          )}
        </div>
        <SiteFooter />
      </main>

      {formMode && (
        <ProductFormModal
          key={formMode.type === 'edit' ? formMode.product.id : `new-${formMode.defaultType || 'product'}`}
          product={formMode.type === 'edit' ? formMode.product : null}
          defaultType={formMode.defaultType || 'product'}
          onClose={() => setFormMode(null)}
        />
      )}

      {detailProduct && (
        <ProductDetailModal
          product={detailProduct}
          onClose={() => setDetailId(null)}
          onEdit={openEdit}
          onDelete={askDelete}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          onConfirm={confirm.onConfirm}
          onClose={() => setConfirm(null)}
        />
      )}

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}

      <ToastStack />
    </div>
  );
}

