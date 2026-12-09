import React, { useEffect } from 'react';
import {
  CalendarDays,
  Download,
  ExternalLink,
  FileImage,
  ImageOff,
  Pencil,
  ReceiptText,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryIcon, categoryColor } from '../utils/categories.jsx';
import { formatDate, formatRemaining } from '../utils/dates.js';
import StatusBadge from './StatusBadge.jsx';

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="info-row">
      <span className="info-icon"><Icon size={16} /></span>
      <span className="info-label">{label}</span>
      <strong>{value || '—'}</strong>
    </div>
  );
}

export default function ProductDetailModal({ product, onClose, onEdit, onDelete }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.classList.add('modal-open');
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  const fileName = `${product.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-bill.jpg`;

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="modal-header">
          <div className="detail-title-wrap">
            <span
              className="card-icon large"
              style={{ color: categoryColor(product.category), background: `${categoryColor(product.category)}17` }}
            >
              <CategoryIcon category={product.category} size={24} />
            </span>
            <div>
              <h2 id="detail-title">{product.name}</h2>
              <p>{[product.brand, product.category].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body detail-body">
          <div className="detail-info">
            <div className="detail-status-row">
              <StatusBadge status={product.status} label={product.label} />
              <strong className={`detail-days ${product.status}`}>{formatRemaining(product.daysRemaining)}</strong>
            </div>

            <div className="coverage-card">
              <div className="coverage-top">
                <span><ShieldCheck size={16} /> Warranty coverage</span>
                <strong>{product.progress}% used</strong>
              </div>
              <div className="progress-track large">
                <span className={`progress-fill ${product.status}`} style={{ width: `${product.progress}%` }} />
              </div>
              <div className="coverage-dates">
                <div><small>Started</small><strong>{formatDate(product.purchaseDate)}</strong></div>
                <div><small>Ends</small><strong>{formatDate(product.expiryDate)}</strong></div>
              </div>
            </div>

            <div className="info-block">
              <h4>Purchase details</h4>
              <InfoRow icon={Tag} label="Brand" value={product.brand} />
              <InfoRow icon={CalendarDays} label="Purchased" value={formatDate(product.purchaseDate)} />
              <InfoRow icon={Store} label="Purchased from" value={product.store} />
              <InfoRow icon={ReceiptText} label="Amount" value={product.price != null ? `$${Number(product.price).toLocaleString()}` : ''} />
              <InfoRow icon={ShieldCheck} label="Warranty" value={`${product.warrantyValue} ${product.warrantyUnit}`} />
            </div>

            {product.notes && (
              <div className="info-block">
                <h4>Notes</h4>
                <p className="detail-notes">{product.notes}</p>
              </div>
            )}
          </div>

          <div className="detail-bill">
            <div className="bill-panel-head">
              <h4>Bill / receipt</h4>
              {product.bill && <span className="bill-saved"><FileImage size={14} /> Saved</span>}
            </div>
            {product.bill ? (
              <>
                <div className="bill-preview">
                  <img src={product.bill} alt={`Bill for ${product.name}`} />
                </div>
                <div className="bill-tools">
                  <a
                    className="btn btn-secondary"
                    href={product.bill}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={16} /> Open full size
                  </a>
                  <a className="btn btn-secondary" href={product.bill} download={fileName}>
                    <Download size={16} /> Download
                  </a>
                </div>
              </>
            ) : (
              <div className="bill-placeholder">
                <ImageOff size={30} />
                <strong>No bill attached</strong>
                <span>Add a photo of the receipt so it is always here when you need it.</span>
                <button className="btn btn-secondary" type="button" onClick={() => onEdit(product)}>
                  <Pencil size={15} /> Add a bill
                </button>
              </div>
            )}
            <p className="bill-note">Bill images are stored on your WarrantyVault server and served through the API.</p>
          </div>
        </div>

        <div className="modal-footer detail-footer">
          <button className="btn btn-danger-ghost" type="button" onClick={() => onDelete(product)}>
            <Trash2 size={16} /> Delete
          </button>
          <div className="footer-right">
            <button className="btn btn-ghost" type="button" onClick={onClose}>Close</button>
            <button className="btn btn-primary" type="button" onClick={() => onEdit(product)}>
              <Pencil size={16} /> Edit product
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
