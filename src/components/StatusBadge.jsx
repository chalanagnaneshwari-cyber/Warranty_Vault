import React from 'react';

export default function StatusBadge({ status, label, compact = false }) {
  return (
    <span className={`status-badge status-${status}${compact ? ' compact' : ''}`}>
      <span className="status-dot" />
      {label}
    </span>
  );
}
