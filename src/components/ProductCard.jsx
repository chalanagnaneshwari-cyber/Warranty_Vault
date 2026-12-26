import React from 'react';
import { FileImage } from 'lucide-react';
import { CategoryIcon, categoryColor } from '../utils/categories.jsx';
import { formatDate, formatRemaining } from '../utils/dates.js';
import StatusBadge from './StatusBadge.jsx';

export default function ProductCard({ product, onOpen }) {
  const isCert = product.recordType === 'certificate';
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(product);
    }
  };

  return (
    <article
      className="product-card"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(product)}
      onKeyDown={handleKeyDown}
      aria-label={`View details for ${product.name}`}
    >
      <div className="card-top">
        <span
          className="card-icon"
          style={{ color: categoryColor(product.category), background: `${categoryColor(product.category)}17` }}
        >
          {isCert ? <CategoryIcon category="Certificates" size={22} /> : <CategoryIcon category={product.category} size={22} />}
        </span>
        <StatusBadge status={product.status} label={product.label} compact />
      </div>

      <h3 className="card-title">{product.name}</h3>
      <p className="card-subtitle">
        {[product.brand, product.category].filter(Boolean).join(' · ') || 'Uncategorised'}
      </p>
      {isCert && <span className="record-type-chip">Certificate</span>}

      <div className="card-dates">
        <div>
          <span>{isCert ? 'Issued' : 'Purchased'}</span>
          <strong>{formatDate(product.purchaseDate)}</strong>
        </div>
        <div>
          <span>{isCert ? 'Valid until' : 'Warranty ends'}</span>
          <strong>{formatDate(product.expiryDate)}</strong>
        </div>
      </div>

      <div className="progress-label">
        <span>{isCert ? 'Validity used' : 'Warranty used'}</span>
        <span>{product.progress}%</span>
      </div>
      <div className="progress-track">
        <span className={`progress-fill ${product.status}`} style={{ width: `${product.progress}%` }} />
      </div>

      <div className="card-foot">
        <span className={`days-pill ${product.status}`}>{formatRemaining(product.daysRemaining)}</span>
        {product.bill && (
          <span className="bill-chip" title={isCert ? 'Certificate scan saved' : 'Bill photo saved'}>
            <FileImage size={14} /> {isCert ? 'Scan saved' : 'Bill saved'}
          </span>
        )}
      </div>
    </article>
  );
}
