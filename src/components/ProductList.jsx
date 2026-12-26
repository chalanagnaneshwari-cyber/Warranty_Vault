import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { CATEGORIES } from '../utils/categories.jsx';
import EmptyState from './EmptyState.jsx';
import ProductCard from './ProductCard.jsx';

export default function ProductList({
  items,
  view,
  search,
  category,
  status,
  sort,
  onCategory,
  onStatus,
  onSort,
  onReset,
  onAdd,
  onOpenProduct,
}) {
  const isFiltered = Boolean(search || category !== 'All' || status !== 'all' || sort !== 'expiry');

  return (
    <div className="product-list">
      <div className="list-toolbar">
        <div className="toolbar-left">
          <Filter size={17} />
          <span className="result-count">
            <strong>{items.length}</strong> {view === 'certificates'
              ? (items.length === 1 ? 'certificate' : 'certificates')
              : (items.length === 1 ? 'product' : 'products')}
          </span>
          {view !== 'products' && (
            <span className="view-chip">
              {view === 'certificates' ? 'Certificates' : view === 'expiring' ? 'Expiring soon' : 'Expired'}
            </span>
          )}
        </div>
        <div className="toolbar-controls">
          <label>
            <span>Category</span>
            <select value={category} onChange={(event) => onCategory(event.target.value)}>
              <option value="All">All categories</option>
              {CATEGORIES.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select
              value={view === 'products' ? status : view}
              onChange={(event) => onStatus(event.target.value)}
              disabled={view !== 'products'}
            >
              <option value="all">All statuses</option>
              <option value="valid">Valid</option>
              <option value="soon">Expiring soon</option>
              <option value="expired">Expired</option>
            </select>
          </label>
          <label>
            <span>Sort by</span>
            <select value={sort} onChange={(event) => onSort(event.target.value)}>
              <option value="expiry">Expiry date</option>
              <option value="newest">Recently added</option>
              <option value="name">Name (A–Z)</option>
              <option value="purchase">Purchase date</option>
            </select>
          </label>
          {isFiltered && (
            <button className="reset-btn" type="button" onClick={onReset} title="Clear filters">
              <RotateCcw size={16} />
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState filtered={isFiltered} onAdd={onAdd} onReset={onReset} />
      ) : (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} onOpen={onOpenProduct} />
          ))}
        </div>
      )}
    </div>
  );
}
