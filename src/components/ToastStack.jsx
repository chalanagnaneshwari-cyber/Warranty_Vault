import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useWarranty } from '../context/WarrantyContext.jsx';

function Toast({ toast, onDismiss }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 4000);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const Icon = toast.type === 'error' ? AlertCircle : CheckCircle2;

  return (
    <div className={`toast toast-${toast.type}`} role="status">
      <Icon size={18} />
      <span>{toast.message}</span>
      <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification">
        <X size={15} />
      </button>
    </div>
  );
}

export default function ToastStack() {
  const { toasts, dismissToast } = useWarranty();
  return (
    <div className="toast-stack">
      {toasts.map((toast) => <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />)}
    </div>
  );
}
