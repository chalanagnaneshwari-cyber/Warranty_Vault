import React from 'react';
import { Plus, SearchX } from 'lucide-react';

export default function EmptyState({ filtered, onAdd, onReset }) {
  return (
    <div className="empty-state">
      <div className="empty-art">
        {filtered ? <SearchX size={34} /> : <Plus size={34} />}
      </div>
      <h3>{filtered ? 'No matching products' : 'Your vault is empty'}</h3>
      <p>
        {filtered
          ? 'Try a different search term or clear your filters.'
          : 'Add your first product to keep its bill and warranty countdown together.'}
      </p>
      {filtered ? (
        <button className="btn btn-secondary" type="button" onClick={onReset}>Clear filters</button>
      ) : (
        <button className="btn btn-primary" type="button" onClick={onAdd}>
          <Plus size={17} /> Add first product
        </button>
      )}
    </div>
  );
}
