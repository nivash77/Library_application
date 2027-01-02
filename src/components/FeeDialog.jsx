import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

import { validatePositiveInt } from '../utils';

/**
 * Amount prompt for BorrowingDAO.payFees(userId, bookId, amount).
 * Controlled modal: parent owns `open` + target loan, this owns the input.
 * Props: { open, bookName, pendingFee, onClose, onPay(amount) }
 */
export function FeeDialog({ open, bookName, pendingFee, onClose, onPay }) {
  const [amount, setAmount] = useState(String(pendingFee));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setAmount(String(pendingFee));
      setError(null);
    }
  }, [open, pendingFee]);

  if (!open) return null;

  const submit = (e) => {
    e.preventDefault();
    const err = validatePositiveInt(amount, 'Amount');
    if (err) {
      setError(err);
      return;
    }
    onPay(Number(amount));
  };

  return createPortal(
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Pay fees for ${bookName}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal__head">
          <h2>Pay fees — {bookName}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="fee-amount">Amount (₹)</label>
            <input
              id="fee-amount"
              type="number"
              min={0}
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <span className="hint">Pending fee is ₹{pendingFee}. The backend accepts amounts covering the full fee.</span>
            {error && <span className="field-error">{error}</span>}
          </div>
          <div className="modal__actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              Pay
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
