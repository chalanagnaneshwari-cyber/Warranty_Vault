import React, { useEffect, useRef, useState } from 'react';
import { Award, FileImage, ImagePlus, LoaderCircle, Package, Save, X } from 'lucide-react';
import { useWarranty } from '../context/WarrantyContext.jsx';
import { api, fileUrl } from '../services/api.js';
import { CATEGORIES } from '../utils/categories.jsx';
import { todayISO } from '../utils/dates.js';
import { dataUrlToBlob, fileToDataUrl } from '../utils/image.js';

function emptyForm(recordType = 'product') {
  return {
    recordType,
    name: '',
    brand: '',
    category: recordType === 'certificate' ? 'Certificates' : 'Electronics',
    purchaseDate: todayISO(),
    warrantyValue: recordType === 'certificate' ? '10' : '2',
    warrantyUnit: 'years',
    price: '',
    store: '',
    notes: '',
    bill: null,
  };
}

export default function ProductFormModal({ product, defaultType = 'product', onClose }) {
  const { addProduct, updateProduct, addToast } = useWarranty();
  const [form, setForm] = useState(() => {
    const type = product?.recordType || defaultType || 'product';
    return {
      ...emptyForm(type),
      ...(product || {}),
      warrantyValue: String(product?.warrantyValue ?? (type === 'certificate' ? 10 : 2)),
      price: product?.price ?? '',
    };
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const isCert = form.recordType === 'certificate';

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

  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const setRecordType = (type) => {
    setForm((current) => ({
      ...current,
      recordType: type,
      category: type === 'certificate' ? 'Certificates' : (current.category === 'Certificates' ? 'Electronics' : current.category),
      warrantyValue: type === 'certificate' && String(current.warrantyValue) === '2' ? '10' : current.warrantyValue,
    }));
    setErrors({});
  };

  const handleFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      setField('bill', await fileToDataUrl(file));
    } catch (error) {
      setErrors((current) => ({ ...current, bill: error.message }));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = `Give this ${isCert ? 'certificate' : 'product'} a name.`;
    if (!form.purchaseDate) nextErrors.purchaseDate = `Choose the ${isCert ? 'issue' : 'purchase'} date.`;
    if (!Number(form.warrantyValue) || Number(form.warrantyValue) <= 0) {
      nextErrors.warrantyValue = `Enter a ${isCert ? 'validity' : 'warranty'} period greater than zero.`;
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      // A data URL means the user picked a new image in this session.
      // Upload the resized JPEG to the API and keep only its URL.
      let billUrl = form.bill || null;
      if (typeof billUrl === 'string' && billUrl.startsWith('data:')) {
        try {
          const uploaded = await api.uploadBill(dataUrlToBlob(billUrl));
          billUrl = uploaded.url;
        } catch (error) {
          addToast(error.message, 'error');
          return;
        }
      }

      const payload = {
        recordType: form.recordType || 'product',
        name: form.name.trim(),
        brand: form.brand.trim(),
        category: form.category,
        purchaseDate: form.purchaseDate,
        warrantyValue: Number(form.warrantyValue),
        warrantyUnit: form.warrantyUnit,
        price: form.price === '' ? null : Number(form.price),
        store: form.store.trim(),
        notes: form.notes.trim(),
        bill: billUrl,
        isSample: false,
      };

      if (product) await updateProduct(product.id, payload);
      else await addProduct(payload);
      onClose();
    } catch {
      // The context already surfaced the server error as a toast.
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal form-modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="modal-header">
          <div>
            <h2 id="form-title">
              {product ? (isCert ? 'Edit certificate' : 'Edit product') : (isCert ? 'Add a certificate' : 'Add a product')}
            </h2>
            <p>
              {isCert
                ? 'Store certificate details, validity and a photo of the document.'
                : 'Keep the bill and warranty details side by side.'}
            </p>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close dialog">
            <X size={20} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          <div className="modal-body form-grid">
            <div className="field field-wide">
              <span className="field-label">What are you adding?</span>
              <div className="record-type-switch" role="group" aria-label="Record type">
                <button
                  type="button"
                  className={`record-type-btn${!isCert ? ' active' : ''}`}
                  onClick={() => setRecordType('product')}
                >
                  <Package size={16} /> Product / warranty
                </button>
                <button
                  type="button"
                  className={`record-type-btn${isCert ? ' active' : ''}`}
                  onClick={() => setRecordType('certificate')}
                >
                  <Award size={16} /> Certificate
                </button>
              </div>
            </div>

            <div className="field field-wide">
              <label htmlFor="name">{isCert ? 'Certificate name' : 'Product name'} <span className="required">*</span></label>
              <input
                id="name"
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                placeholder={isCert ? 'e.g. Degree certificate, Car insurance' : 'e.g. MacBook Air 13-inch'}
                className={errors.name ? 'invalid' : ''}
                autoFocus
              />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="field">
              <label htmlFor="brand">{isCert ? 'Issuing authority' : 'Brand'}</label>
              <input
                id="brand"
                value={form.brand || ''}
                onChange={(event) => setField('brand', event.target.value)}
                placeholder={isCert ? 'e.g. University, Insurance company' : 'e.g. Apple'}
              />
            </div>

            <div className="field">
              <label htmlFor="category">Category <span className="required">*</span></label>
              <select id="category" value={form.category} onChange={(event) => setField('category', event.target.value)}>
                {CATEGORIES.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
              </select>
            </div>

            <div className="field">
              <label htmlFor="purchaseDate">{isCert ? 'Issue date' : 'Purchase date'} <span className="required">*</span></label>
              <input
                id="purchaseDate"
                type="date"
                max={todayISO()}
                value={form.purchaseDate}
                onChange={(event) => setField('purchaseDate', event.target.value)}
                className={errors.purchaseDate ? 'invalid' : ''}
              />
              {errors.purchaseDate && <span className="field-error">{errors.purchaseDate}</span>}
            </div>

            <div className="field">
              <label htmlFor="store">{isCert ? 'Issued at / registered with' : 'Purchased from'}</label>
              <input
                id="store"
                value={form.store || ''}
                onChange={(event) => setField('store', event.target.value)}
                placeholder={isCert ? 'Office, board or website' : 'Store or website'}
              />
            </div>

            <div className="field">
              <label htmlFor="warrantyValue">{isCert ? 'Validity period' : 'Warranty period'} <span className="required">*</span></label>
              <div className="warranty-input">
                <input
                  id="warrantyValue"
                  type="number"
                  min="1"
                  value={form.warrantyValue}
                  onChange={(event) => setField('warrantyValue', event.target.value)}
                  className={errors.warrantyValue ? 'invalid' : ''}
                />
                <select
                  aria-label={isCert ? 'Validity period unit' : 'Warranty period unit'}
                  value={form.warrantyUnit}
                  onChange={(event) => setField('warrantyUnit', event.target.value)}
                >
                  <option value="days">Days</option>
                  <option value="months">Months</option>
                  <option value="years">Years</option>
                </select>
              </div>
              {errors.warrantyValue && <span className="field-error">{errors.warrantyValue}</span>}
            </div>

            <div className="field">
              <label htmlFor="price">{isCert ? 'Issue fee' : 'Purchase amount'}</label>
              <input
                id="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price ?? ''}
                onChange={(event) => setField('price', event.target.value)}
                placeholder="Optional"
              />
            </div>

            <div className="field field-wide">
              <label>{isCert ? 'Certificate photo / scan' : 'Bill photo'}</label>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
              {form.bill ? (
                <div className="bill-upload has-image">
                  <img src={fileUrl(form.bill)} alt="Selected image preview" />
                  <div className="bill-upload-info">
                    <strong><FileImage size={16} /> {isCert ? 'Scan attached' : 'Bill attached'}</strong>
                    <span>Stored on your PramaanVault server.</span>
                    <div className="bill-actions">
                      <button type="button" onClick={() => fileInput.current?.click()}>Replace</button>
                      <button type="button" onClick={() => setField('bill', null)}>Remove</button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className={`bill-upload${dragging ? ' dragging' : ''}`}
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    handleFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  {busy ? <LoaderCircle size={22} className="spin" /> : <ImagePlus size={22} />}
                  <strong>{busy ? 'Preparing image...' : isCert ? 'Upload certificate photo' : 'Upload bill photo'}</strong>
                  <span>Click to browse or drag an image here · JPG, PNG, WebP</span>
                </button>
              )}
              {errors.bill && <span className="field-error">{errors.bill}</span>}
            </div>

            <div className="field field-wide">
              <label htmlFor="notes">Notes</label>
              <textarea
                id="notes"
                rows="3"
                value={form.notes || ''}
                onChange={(event) => setField('notes', event.target.value)}
                placeholder={isCert
                  ? 'Certificate number, name on certificate, renewal details...'
                  : 'Serial number, claim process, coverage details...'}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" type="submit" disabled={busy || saving}>
              {saving
                ? <><LoaderCircle size={17} className="spin" /> Saving...</>
                : <><Save size={17} /> {product ? 'Save changes' : isCert ? 'Add certificate' : 'Add to vault'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
