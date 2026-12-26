import React from 'react';
import {
  Award,
  Car,
  Laptop,
  Package,
  Refrigerator,
  Shirt,
  Smartphone,
  Sofa,
} from 'lucide-react';

export const CATEGORIES = [
  'Electronics',
  'Mobile & Gadgets',
  'Home Appliances',
  'Furniture',
  'Automotive',
  'Fashion',
  'Certificates',
  'Other',
];

const ICONS = {
  Certificates: Award,
  Electronics: Laptop,
  'Mobile & Gadgets': Smartphone,
  'Home Appliances': Refrigerator,
  Furniture: Sofa,
  Automotive: Car,
  Fashion: Shirt,
  Other: Package,
};

const COLORS = {
  Certificates: '#8b5cf6',
  Electronics: '#6366f1',
  'Mobile & Gadgets': '#0ea5e9',
  'Home Appliances': '#14b8a6',
  Furniture: '#f59e0b',
  Automotive: '#f43f5e',
  Fashion: '#a855f7',
  Other: '#94a3b8',
};

export function CategoryIcon({ category, size = 20, ...props }) {
  const Icon = ICONS[category] || Package;
  return <Icon size={size} strokeWidth={1.8} {...props} />;
}

export function categoryColor(category) {
  return COLORS[category] || '#94a3b8';
}

export const STATUS_COLORS = {
  valid: '#10b981',
  soon: '#f59e0b',
  expired: '#f43f5e',
};


