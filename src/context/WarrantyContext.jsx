import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getWarrantyInfo } from '../utils/dates.js';
import { api } from '../services/api.js';

const WarrantyContext = createContext(null);

function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function WarrantyProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const addToast = useCallback((message, type = 'success') => {
    const id = newId();
    setToasts((current) => [...current, { id, message, type }]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.listProducts();
      setProducts(Array.isArray(data) ? data : []);
      setLoadError(null);
      return true;
    } catch (error) {
      setLoadError(error.message);
      addToast(error.message, 'error');
      return false;
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const items = useMemo(
    () => products.map((product) => ({ ...product, ...getWarrantyInfo(product) })),
    [products],
  );

  const stats = useMemo(() => ({
    total: items.length,
    products: items.filter((item) => item.recordType !== 'certificate').length,
    certificates: items.filter((item) => item.recordType === 'certificate').length,
    valid: items.filter((item) => item.status === 'valid').length,
    soon: items.filter((item) => item.status === 'soon').length,
    expired: items.filter((item) => item.status === 'expired').length,
    value: items.reduce((sum, item) => sum + (Number(item.price) || 0), 0),
    hasSamples: items.some((item) => item.isSample),
  }), [items]);

  const runMutation = useCallback(async (action, { success, apply, failure }) => {
    try {
      const result = await action();
      apply(result);
      if (success) addToast(success);
      return result;
    } catch (error) {
      addToast(error.message || failure || 'Something went wrong.', 'error');
      throw error;
    }
  }, [addToast]);

  const addProduct = useCallback((product) => runMutation(
    () => api.createProduct(product),
    {
      success: 'Product added to your vault.',
      apply: (created) => setProducts((current) => [created, ...current]),
    },
  ), [runMutation]);

  const updateProduct = useCallback((id, changes) => runMutation(
    () => api.updateProduct(id, changes),
    {
      success: 'Product updated.',
      apply: (updated) => setProducts((current) => current.map(
        (product) => (product.id === id ? updated : product),
      )),
    },
  ), [runMutation]);

  const deleteProduct = useCallback((id) => runMutation(
    () => api.deleteProduct(id),
    {
      success: 'Product removed from your vault.',
      apply: () => setProducts((current) => current.filter((product) => product.id !== id)),
    },
  ), [runMutation]);

  const removeSamples = useCallback(() => runMutation(
    () => api.deleteSamples(),
    {
      success: 'Sample products removed.',
      apply: () => setProducts((current) => current.filter((product) => !product.isSample)),
    },
  ), [runMutation]);

  const clearAll = useCallback(() => runMutation(
    () => api.deleteAll(),
    {
      success: 'All products have been deleted.',
      apply: () => setProducts([]),
    },
  ), [runMutation]);

  const addServiceRecord = useCallback((productId, record) => runMutation(
    () => api.addServiceRecord(productId, record),
    {
      success: 'Service record added.',
      apply: (updated) => setProducts((current) => current.map((p) => (p.id === productId ? updated : p))),
    },
  ), [runMutation]);

  const updateServiceRecord = useCallback((productId, recordId, changes) => runMutation(
    () => api.updateServiceRecord(productId, recordId, changes),
    {
      success: 'Service record updated.',
      apply: (updated) => setProducts((current) => current.map((p) => (p.id === productId ? updated : p))),
    },
  ), [runMutation]);

  const deleteServiceRecord = useCallback((productId, recordId) => runMutation(
    () => api.deleteServiceRecord(productId, recordId),
    {
      success: 'Service record deleted.',
      apply: (updated) => setProducts((current) => current.map((p) => (p.id === productId ? updated : p))),
    },
  ), [runMutation]);

  const value = useMemo(() => ({
    items,
    stats,
    loading,
    loadError,
    refresh,
    toasts,
    addToast,
    dismissToast,
    addProduct,
    updateProduct,
    deleteProduct,
    removeSamples,
    clearAll,
    addServiceRecord,
    updateServiceRecord,
    deleteServiceRecord,
  }), [
    items,
    stats,
    loading,
    loadError,
    refresh,
    toasts,
    addToast,
    dismissToast,
    addProduct,
    updateProduct,
    deleteProduct,
    removeSamples,
    clearAll,
    addServiceRecord,
    updateServiceRecord,
    deleteServiceRecord,
  ]);

  return <WarrantyContext.Provider value={value}>{children}</WarrantyContext.Provider>;
}

export function useWarranty() {
  const context = useContext(WarrantyContext);
  if (!context) throw new Error('useWarranty must be used inside WarrantyProvider');
  return context;
}
