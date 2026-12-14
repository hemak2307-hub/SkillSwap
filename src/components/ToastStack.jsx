import React from 'react';

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.type}`}>
          <span>{toast.message}</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ padding: '2px 7px', fontSize: '0.75rem' }}
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss message"
          >
            &times;
          </button>
        </div>
      ))}
    </div>
  );
}
