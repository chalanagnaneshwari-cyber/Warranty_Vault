import { Product } from './models/Product.js';

function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function offsetDateISO(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

/** Demo products that mirror the original client-side samples. */
function demoProducts() {
  return [
    {
      name: 'MacBook Air 13"',
      brand: 'Apple',
      category: 'Electronics',
      purchaseDate: offsetDateISO(-285),
      warrantyValue: 3,
      warrantyUnit: 'years',
      price: 1099,
      store: 'Apple Store',
      notes: 'AppleCare+ covers accidental damage until the end of the term.',
      bill: null,
      isSample: true,
    },
    {
      name: 'Galaxy S24 Ultra',
      brand: 'Samsung',
      category: 'Mobile & Gadgets',
      purchaseDate: offsetDateISO(-338),
      warrantyValue: 1,
      warrantyUnit: 'years',
      price: 1299,
      store: 'Best Buy',
      notes: '',
      bill: null,
      isSample: true,
    },
    {
      name: 'WH-1000XM5 Headphones',
      brand: 'Sony',
      category: 'Electronics',
      purchaseDate: offsetDateISO(-520),
      warrantyValue: 2,
      warrantyUnit: 'years',
      price: 349,
      store: 'Amazon',
      notes: '',
      bill: null,
      isSample: true,
    },
    {
      name: 'V15 Detect Cordless Vacuum',
      brand: 'Dyson',
      category: 'Home Appliances',
      purchaseDate: offsetDateISO(-680),
      warrantyValue: 2,
      warrantyUnit: 'years',
      price: 749,
      store: 'Dyson Store',
      notes: 'Keep the original receipt for service claims.',
      bill: null,
      isSample: true,
    },
    {
      name: 'Aeron Office Chair',
      brand: 'Herman Miller',
      category: 'Furniture',
      purchaseDate: offsetDateISO(-1660),
      warrantyValue: 5,
      warrantyUnit: 'years',
      price: 1395,
      store: 'Design Within Reach',
      notes: '12-year warranty on the frame; 5 years on parts.',
      bill: null,
      isSample: true,
    },
    {
      name: 'MX Master 3S Mouse',
      brand: 'Logitech',
      category: 'Mobile & Gadgets',
      purchaseDate: offsetDateISO(-330),
      warrantyValue: 1,
      warrantyUnit: 'years',
      price: 99,
      store: 'Amazon',
      notes: '',
      bill: null,
      isSample: true,
    },
  ];
}

/** Returns sample docs owned by the given user. */
export function sampleProducts(ownerId) {
  return demoProducts().map((product) => ({ ...product, owner: ownerId }));
}

/** Adds demo products for a user who has an empty vault. */
export async function seedSamplesForUser(ownerId) {
  const existing = await Product.countDocuments({ owner: ownerId });
  if (existing > 0) return 0;

  const inserted = await Product.insertMany(sampleProducts(ownerId));
  return inserted.length;
}
