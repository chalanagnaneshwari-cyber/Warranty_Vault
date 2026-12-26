import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileImage,
  ImageOff,
  LoaderCircle,
  Pencil,
  Plus,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { CategoryIcon, categoryColor } from '../utils/categories.jsx';
import { formatDate, formatRemaining, todayISO } from '../utils/dates.js';
import { fileUrl } from '../services/api.js';
import { useWarranty } from '../context/WarrantyContext.jsx';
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

const SERVICE_TYPES = [
  { value: 'repair', label: 'Repair' },
  { value: 'service', label: 'Service' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'replacement', label: 'Replacement' },
  { value: 'other', label: 'Other' },
];

const EMPTY_SERVICE = { type: 'service', date: '', cost: '', technician: '', notes: '' };

function serviceTypeLabel(type) {
  return SERVICE_TYPES.find((t) => t.value === type)?.label || 'Service';
}

function buildClaimChecklist(product) {
  const hasBill = Boolean(product.bill);
  const inWarranty = product.status !== 'expired';
  return [
    { id: 'bill', label: 'Original purchase bill / receipt', ok: hasBill, note: hasBill ? 'Attached in vault' : 'Missing — add a bill photo before claiming' },
    { id: 'warranty', label: 'Warranty is active or within claim window', ok: inWarranty, note: inWarranty ? formatRemaining(product.daysRemaining) : 'Warranty has expired' },
    { id: 'serial', label: 'Product name/model/serial details handy', ok: Boolean(product.name), note: [product.name, product.brand].filter(Boolean).join(' — ') || 'Missing product name' },
    { id: 'proof', label: 'Proof of purchase date', ok: Boolean(product.purchaseDate), note: product.purchaseDate ? formatDate(product.purchaseDate) : 'Missing purchase date' },
    { id: 'seller', label: 'Seller / store contact details', ok: Boolean(product.store), note: product.store || 'Add store name in product details' },
    { id: 'issue', label: 'Problem description and photos/videos of issue', ok: false, note: 'Prepare before contacting support' },
    { id: 'id', label: 'Identity proof (if required by brand/service center)', ok: false, note: 'Keep a government ID ready if requested' },
  ];
}

export default function ProductDetailModal({ product, onClose, onEdit, onDelete }) {
  const { addServiceRecord, updateServiceRecord, deleteServiceRecord } = useWarranty();
  const isCert = product.recordType === 'certificate';
  const [tab, setTab] = useState('details');
  const [serviceForm, setServiceForm] = useState({ ...EMPTY_SERVICE, date: todayISO() });
  const [editingId, setEditingId] = useState(null);
  const [savingService, setSavingService] = useState(false);
  const [serviceError, setServiceError] = useState('');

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

  const serviceHistory = useMemo(() => {
    const list = Array.isArray(product.serviceHistory) ? [...product.serviceHistory] : [];
    return list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }, [product.serviceHistory]);

  const claimChecklist = useMemo(() => buildClaimChecklist(product), [product]);
  const totalServiceCost = serviceHistory.reduce((sum, r) => sum + (Number(r.cost) || 0), 0);
  const fileName = `${product.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${isCert ? 'certificate' : 'bill'}.jpg`;

  const resetServiceForm = () => {
    setEditingId(null);
    setServiceForm({ ...EMPTY_SERVICE, date: todayISO() });
    setServiceError('');
  };

  const startEditService = (record) => {
    setEditingId(record.id || record._id);
    setServiceForm({
      type: record.type || 'service',
      date: record.date || todayISO(),
      cost: record.cost ?? '',
      technician: record.technician || '',
      notes: record.notes || '',
    });
    setServiceError('');
  };

  const saveService = async (event) => {
    event.preventDefault();
    if (!serviceForm.date) {
      setServiceError('Service date is required.');
      return;
    }
    setSavingService(true);
    setServiceError('');
    const payload = {
      type: serviceForm.type,
      date: serviceForm.date,
      cost: serviceForm.cost === '' ? null : Number(serviceForm.cost),
      technician: serviceForm.technician,
      notes: serviceForm.notes,
    };
    try {
      if (editingId) await updateServiceRecord(product.id, editingId, payload);
      else await addServiceRecord(product.id, payload);
      resetServiceForm();
    } catch (error) {
      setServiceError(error.message || 'Could not save the service record.');
    } finally {
      setSavingService(false);
    }
  };

  const removeService = async (record) => {
    const id = record.id || record._id;
    if (!id) return;
    if (!window.confirm('Delete this service record?')) return;
    try {
      await deleteServiceRecord(product.id, id);
      if (editingId === id) resetServiceForm();
    } catch {
      // toast handled in context
    }
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="modal-header">
          <div className="detail-title-wrap">
            <span className="card-icon large" style={{ color: categoryColor(product.category), background: `${categoryColor(product.category)}17` }}>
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

        <div className="detail-tabs">
          <button type="button" className={`detail-tab${tab === 'details' ? ' active' : ''}`} onClick={() => setTab('details')}>
            <ShieldCheck size={15} /> Details
          </button>
          {!isCert && (
            <>
              <button type="button" className={`detail-tab${tab === 'service' ? ' active' : ''}`} onClick={() => setTab('service')}>
                <Wrench size={15} /> Service history
                {serviceHistory.length > 0 && <span className="detail-tab-count">{serviceHistory.length}</span>}
              </button>
              <button type="button" className={`detail-tab${tab === 'claim' ? ' active' : ''}`} onClick={() => setTab('claim')}>
                <ClipboardCheck size={15} /> Claim assistant
              </button>
            </>
          )}
        </div>

        <div className="modal-body detail-body">
          {tab === 'details' && (
            <>
              <div className="detail-info">
                <div className="detail-status-row">
                  <StatusBadge status={product.status} label={product.label} />
                  <strong className={`detail-days ${product.status}`}>{formatRemaining(product.daysRemaining)}</strong>
                </div>

                <div className="coverage-card">
                  <div className="coverage-top">
                    <span><ShieldCheck size={16} /> {isCert ? 'Certificate validity' : 'Warranty coverage'}</span>
                    <strong>{product.progress}% used</strong>
                  </div>
                  <div className="progress-track large">
                    <span className={`progress-fill ${product.status}`} style={{ width: `${product.progress}%` }} />
                  </div>
                  <div className="coverage-dates">
                    <div><small>{isCert ? 'Issued' : 'Started'}</small><strong>{formatDate(product.purchaseDate)}</strong></div>
                    <div><small>{isCert ? 'Valid until' : 'Ends'}</small><strong>{formatDate(product.expiryDate)}</strong></div>
                  </div>
                </div>

                <div className="info-block">
                  <h4>{isCert ? 'Certificate details' : 'Purchase details'}</h4>
                  <InfoRow icon={Tag} label={isCert ? 'Issuing authority' : 'Brand'} value={product.brand} />
                  <InfoRow icon={CalendarDays} label={isCert ? 'Issued on' : 'Purchased'} value={formatDate(product.purchaseDate)} />
                  <InfoRow icon={Store} label={isCert ? 'Issued at / registered with' : 'Purchased from'} value={product.store} />
                  <InfoRow icon={ReceiptText} label={isCert ? 'Issue fee' : 'Amount'} value={product.price != null ? `$${Number(product.price).toLocaleString()}` : ''} />
                  <InfoRow icon={ShieldCheck} label={isCert ? 'Validity' : 'Warranty'} value={`${product.warrantyValue} ${product.warrantyUnit}`} />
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
                  <h4>{isCert ? 'Certificate photo / scan' : 'Bill / receipt'}</h4>
                  {product.bill && <span className="bill-saved"><FileImage size={14} /> Saved</span>}
                </div>
                {product.bill ? (
                  <>
                    <div className="bill-preview">
                      <img src={fileUrl(product.bill)} alt={`${isCert ? 'Certificate' : 'Bill'} for ${product.name}`} />
                    </div>
                    <div className="bill-tools">
                      <a className="btn btn-secondary" href={fileUrl(product.bill)} target="_blank" rel="noreferrer">
                        <ExternalLink size={16} /> Open full size
                      </a>
                      <a className="btn btn-secondary" href={fileUrl(product.bill)} download={fileName}>
                        <Download size={16} /> Download
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="bill-placeholder">
                    <ImageOff size={30} />
                    <strong>{isCert ? 'No certificate attached' : 'No bill attached'}</strong>
                    <span>{isCert
                      ? 'Add a photo or scan of your certificate so it is always here when you need it.'
                      : 'Add a photo of the receipt so it is always here when you need it.'}</span>
                    <button className="btn btn-secondary" type="button" onClick={() => onEdit(product)}>
                      <Pencil size={15} /> {isCert ? 'Add a certificate photo' : 'Add a bill'}
                    </button>
                  </div>
                )}
                <p className="bill-note">{isCert ? 'Certificate scans' : 'Bill images'} are stored on your PramaanVault server and served through the API.</p>
              </div>
            </>
          )}

          {tab === 'service' && (
            <div className="service-panel">
              <div className="service-summary">
                <div className="service-summary-card">
                  <span className="service-summary-label">Service records</span>
                  <strong>{serviceHistory.length}</strong>
                </div>
                <div className="service-summary-card">
                  <span className="service-summary-label">Total service cost</span>
                  <strong>${totalServiceCost.toLocaleString()}</strong>
                </div>
                <div className="service-summary-card">
                  <span className="service-summary-label">Last service</span>
                  <strong>{serviceHistory[0]?.date ? formatDate(serviceHistory[0].date) : '—'}</strong>
                </div>
              </div>

              <div className="service-layout">
                <form className="service-form" onSubmit={saveService}>
                  <div className="service-form-head">
                    <h4>{editingId ? 'Edit service record' : 'Add service record'}</h4>
                    {editingId && <button type="button" className="text-link" onClick={resetServiceForm}>Cancel edit</button>}
                  </div>
                  {serviceError && <div className="form-error-banner">{serviceError}</div>}
                  <div className="form-grid">
                    <label className="field">
                      <span>Type</span>
                      <select className="input" value={serviceForm.type} onChange={(e) => setServiceForm((f) => ({ ...f, type: e.target.value }))}>
                        {SERVICE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </label>
                    <label className="field">
                      <span>Service date <span className="req">*</span></span>
                      <input className="input" type="date" value={serviceForm.date} max={todayISO()} onChange={(e) => setServiceForm((f) => ({ ...f, date: e.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Cost</span>
                      <input className="input" type="number" min="0" step="0.01" placeholder="0.00" value={serviceForm.cost} onChange={(e) => setServiceForm((f) => ({ ...f, cost: e.target.value }))} />
                    </label>
                    <label className="field">
                      <span>Technician / service center</span>
                      <input className="input" type="text" placeholder="Who serviced it?" value={serviceForm.technician} onChange={(e) => setServiceForm((f) => ({ ...f, technician: e.target.value }))} />
                    </label>
                    <label className="field span-2">
                      <span>Notes</span>
                      <textarea className="input textarea" rows="3" placeholder="What was repaired, parts replaced, next due date..." value={serviceForm.notes} onChange={(e) => setServiceForm((f) => ({ ...f, notes: e.target.value }))} />
                    </label>
                  </div>
                  <div className="service-form-actions">
                    <button className="btn btn-primary" type="submit" disabled={savingService}>
                      {savingService ? <LoaderCircle size={16} className="spin" /> : editingId ? <Pencil size={16} /> : <Plus size={16} />}
                      {editingId ? 'Save changes' : 'Add record'}
                    </button>
                  </div>
                </form>

                <div className="service-history">
                  <div className="service-form-head">
                    <h4>History</h4>
                    <span className="muted-small">{serviceHistory.length ? 'Newest first' : 'No records yet'}</span>
                  </div>
                  {serviceHistory.length === 0 ? (
                    <div className="service-empty">
                      <Wrench size={24} />
                      <strong>No service history yet</strong>
                      <span>Record repairs, maintenance, costs and technician notes here.</span>
                    </div>
                  ) : (
                    <ul className="service-list">
                      {serviceHistory.map((record) => {
                        const id = record.id || record._id;
                        return (
                          <li key={id} className="service-item">
                            <div className="service-item-top">
                              <div>
                                <span className="service-type-pill">{serviceTypeLabel(record.type)}</span>
                                <strong className="service-item-date">{formatDate(record.date)}</strong>
                              </div>
                              <div className="service-item-actions">
                                <button type="button" className="icon-btn" title="Edit" onClick={() => startEditService(record)}><Pencil size={15} /></button>
                                <button type="button" className="icon-btn danger" title="Delete" onClick={() => removeService(record)}><Trash2 size={15} /></button>
                              </div>
                            </div>
                            <div className="service-item-meta">
                              <span>{record.technician || 'No technician noted'}</span>
                              <span>{record.cost != null ? `$${Number(record.cost).toLocaleString()}` : 'No cost'}</span>
                            </div>
                            {record.notes && <p className="service-item-notes">{record.notes}</p>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'claim' && (
            <div className="claim-panel">
              <div className={`claim-banner ${product.status === 'expired' ? 'expired' : 'ok'}`}>
                <div className="claim-banner-icon">
                  {product.status === 'expired' ? <ShieldAlert size={22} /> : <BadgeCheck size={22} />}
                </div>
                <div>
                  <strong>{product.status === 'expired' ? 'Warranty appears expired' : 'Warranty is active'}</strong>
                  <p>
                    {product.status === 'expired'
                      ? `This warranty ended on ${formatDate(product.expiryDate)}. You can still keep records, but the brand may decline a warranty claim.`
                      : `You have ${formatRemaining(product.daysRemaining).toLowerCase()} (${formatDate(product.expiryDate)}). Gather the documents below before contacting support.`}
                  </p>
                </div>
              </div>

              <div className="claim-layout">
                <div className="claim-card">
                  <h4>Claim-ready product details</h4>
                  <div className="claim-details">
                    <InfoRow icon={Tag} label="Product" value={product.name} />
                    <InfoRow icon={Tag} label="Brand" value={product.brand} />
                    <InfoRow icon={CalendarDays} label="Purchased" value={formatDate(product.purchaseDate)} />
                    <InfoRow icon={ShieldCheck} label="Warranty ends" value={formatDate(product.expiryDate)} />
                    <InfoRow icon={Store} label="Store / seller" value={product.store} />
                    <InfoRow icon={ReceiptText} label="Amount" value={product.price != null ? `$${Number(product.price).toLocaleString()}` : ''} />
                  </div>
                  <div className="claim-bill-actions">
                    <h4>Bill / receipt</h4>
                    {product.bill ? (
                      <div className="bill-tools">
                        <a className="btn btn-secondary" href={fileUrl(product.bill)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open bill</a>
                        <a className="btn btn-secondary" href={fileUrl(product.bill)} download={fileName}><Download size={16} /> Download bill</a>
                      </div>
                    ) : (
                      <div className="claim-missing-bill">
                        <span>No bill attached. A bill is usually required for claims.</span>
                        <button className="btn btn-secondary" type="button" onClick={() => onEdit(product)}><Pencil size={15} /> Add bill</button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="claim-card">
                  <h4>Claim document checklist</h4>
                  <ul className="claim-checklist">
                    {claimChecklist.map((item) => (
                      <li key={item.id} className={`claim-check-item ${item.ok ? 'ok' : 'todo'}`}>
                        <span className="claim-check-icon">{item.ok ? <BadgeCheck size={18} /> : <ShieldAlert size={18} />}</span>
                        <div>
                          <strong>{item.label}</strong>
                          <p>{item.note}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer detail-footer">
          <button className="btn btn-danger-ghost" type="button" onClick={() => onDelete(product)}>
            <Trash2 size={16} /> Delete
          </button>
          <div className="footer-right">
            <button className="btn btn-ghost" type="button" onClick={onClose}>Close</button>
            <button className="btn btn-primary" type="button" onClick={() => onEdit(product)}>
              <Pencil size={16} /> {isCert ? 'Edit certificate' : 'Edit product'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

