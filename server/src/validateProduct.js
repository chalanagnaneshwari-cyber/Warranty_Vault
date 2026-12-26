import { CATEGORIES, WARRANTY_UNITS, SERVICE_TYPES, RECORD_TYPES } from './models/Product.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
  );
}

/**
 * Normalises and validates a product payload coming from the client.
 * Returns { data, errors, valid }. With `partial` only supplied keys are checked,
 * which lets PUT act as a safe partial update.
 */
export function validateProductInput(body = {}, { partial = false } = {}) {
  const errors = {};
  const data = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const want = (key) => !partial || has(key);

  if (want('name')) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) errors.name = 'Product name is required.';
    else if (name.length > 120) errors.name = 'Product name is too long.';
    else data.name = name;
  }

  if (want('brand')) {
    const brand = typeof body.brand === 'string' ? body.brand.trim() : '';
    if (brand.length > 80) errors.brand = 'Brand is too long.';
    else data.brand = brand;
  }

  if (has('recordType') || !partial) {
    const type = body.recordType ?? 'product';
    if (!RECORD_TYPES.includes(type)) errors.recordType = 'Choose a valid record type.';
    else data.recordType = type;
  }

  if (want('category')) {
    if (!CATEGORIES.includes(body.category)) errors.category = 'Choose a valid category.';
    else data.category = body.category;
  }

  if (want('purchaseDate')) {
    if (!isRealDate(body.purchaseDate)) {
      errors.purchaseDate = 'Choose a valid purchase date.';
    } else if (new Date(`${body.purchaseDate}T23:59:59`).getTime() > Date.now() + 86_400_000) {
      errors.purchaseDate = 'Purchase date cannot be in the future.';
    } else {
      data.purchaseDate = body.purchaseDate;
    }
  }

  if (want('warrantyValue')) {
    const value = Number(body.warrantyValue);
    if (!Number.isFinite(value) || value <= 0) {
      errors.warrantyValue = 'Warranty length must be greater than zero.';
    } else if (value > 100) {
      errors.warrantyValue = 'Warranty length looks too large (max 100).';
    } else {
      data.warrantyValue = value;
    }
  }

  if (want('warrantyUnit')) {
    if (!WARRANTY_UNITS.includes(body.warrantyUnit)) {
      errors.warrantyUnit = 'Choose days, months or years.';
    } else {
      data.warrantyUnit = body.warrantyUnit;
    }
  }

  if (want('price')) {
    if (body.price === null || body.price === undefined || body.price === '') {
      data.price = null;
    } else {
      const value = Number(body.price);
      if (!Number.isFinite(value) || value < 0) {
        errors.price = 'Purchase amount must be zero or more.';
      } else {
        data.price = value;
      }
    }
  }

  if (want('store')) {
    const store = typeof body.store === 'string' ? body.store.trim() : '';
    if (store.length > 120) errors.store = 'Store name is too long.';
    else data.store = store;
  }

  if (want('notes')) {
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    if (notes.length > 2000) errors.notes = 'Notes are too long.';
    else data.notes = notes;
  }

  if (has('bill')) {
    const bill = body.bill;
    if (bill === null || bill === undefined || bill === '') {
      data.bill = null;
    } else if (typeof bill !== 'string' || !/^\/uploads\/[A-Za-z0-9._-]+$/.test(bill)) {
      errors.bill = 'Bill must be an image uploaded through the app.';
    } else {
      data.bill = bill;
    }
  }

  if (has('isSample')) data.isSample = Boolean(body.isSample);

  return { data, errors, valid: Object.keys(errors).length === 0 };
}

export function validateServiceInput(body = {}, { partial = false } = {}) {
  const errors = {};
  const data = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const want = (key) => !partial || has(key);

  if (want('type')) {
    if (!SERVICE_TYPES.includes(body.type)) errors.type = 'Choose a valid service type.';
    else data.type = body.type;
  }

  if (want('date')) {
    if (!isRealDate(body.date)) errors.date = 'Choose a valid service date.';
    else if (new Date(`${body.date}T23:59:59`).getTime() > Date.now() + 86_400_000) errors.date = 'Service date cannot be in the future.';
    else data.date = body.date;
  }

  if (want('cost')) {
    if (body.cost === null || body.cost === undefined || body.cost === '') {
      data.cost = null;
    } else {
      const value = Number(body.cost);
      if (!Number.isFinite(value) || value < 0) errors.cost = 'Service cost must be zero or more.';
      else data.cost = value;
    }
  }

  if (want('technician')) {
    const technician = typeof body.technician === 'string' ? body.technician.trim() : '';
    if (technician.length > 120) errors.technician = 'Technician name is too long.';
    else data.technician = technician;
  }

  if (want('notes')) {
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    if (notes.length > 2000) errors.notes = 'Notes are too long.';
    else data.notes = notes;
  }

  return { data, errors, valid: Object.keys(errors).length === 0 };
}

