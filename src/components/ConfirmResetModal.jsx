import React from 'react';

export default function ConfirmResetModal({ isOpen, onCancel, onConfirm }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reset-modal-title">
      <div className="modal-card">
        <h3 id="reset-modal-title" style={{ marginTop: 0, marginBottom: '8px' }}>
          Reset Demo Data?
        </h3>
        <p style={{ marginTop: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
          This will clear all new bookings, custom skill offers, ratings, and wallet transactions,
          and restore Raj, Priya, Arun, and Sneha to 10 credits each with fresh 7-day slots.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
          <button type="button" className="btn btn-outline" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            Confirm Reset
          </button>
        </div>
      </div>
    </div>
  );
}
