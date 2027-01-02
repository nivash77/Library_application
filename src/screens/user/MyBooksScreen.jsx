import { useState } from 'react';
import { IndianRupee, Undo2 } from 'lucide-react';

import { FeeDialog } from '../../components/FeeDialog';
import { EmptyState } from '../../components/EmptyState';
import { BorrowingChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { formatDate, formatMoney, liveFee } from '../../utils';

/**
 * My Books: active loans (return here) + history with fees/payments.
 * Combines user-menu options 2 (Return), 3 (Check pending fees) and pay-fees.
 */
export function MyBooksScreen() {
  const toast = useToast();
  const { myBorrowings, myPendingFees, bookById, returnBook, payFees, loading, borrowRequests, cancelBorrowRequest, currentUser } = useApp();
  const [payTarget, setPayTarget] = useState(null);

  const active = myBorrowings.filter((t) => !t.isReturned);
  const history = myBorrowings.filter((t) => t.isReturned);
  const myRequests = (borrowRequests || []).filter((r) => r.userId === currentUser?.userId);
  const now = new Date();

  const onReturn = async (loan) => toast(await returnBook(loan.bookId));

  const onPay = async (amount) => {
    if (!payTarget) return;
    const message = await payFees(payTarget.userId, payTarget.bookId, amount);
    setPayTarget(null);
    toast(message);
  };

  const renderLoan = (loan) => {
    const book = bookById(loan.bookId);
    const fee = liveFee(loan, now);
    return (
      <article className="card loan-card" key={loan.transactionId}>
        <div className="loan-card__head">
          <h3>{book?.bookName ?? `Book #${loan.bookId}`}</h3>
          <BorrowingChip loan={loan} />
        </div>
        <p className="muted">
          Issued {formatDate(loan.issueDate)} · Due {formatDate(loan.dueDate)}
          {loan.actualReturnDate ? ` · Returned ${formatDate(loan.actualReturnDate)}` : ''}
        </p>
        {!loan.isReturned && fee > 0 && (
          <p className="error-text">
            Late fee so far: ₹{fee} (₹1 per day). You can pay now, or return the book first and pay
            afterwards.
          </p>
        )}
        <div className="row">
          {!loan.isReturned && (
            <button type="button" className="btn btn--primary" disabled={loading} onClick={() => onReturn(loan)}>
              <Undo2 size={16} /> Return book
            </button>
          )}
          {!loan.isPaid && fee > 0 && (
            <button type="button" className="btn btn--tonal" disabled={loading} onClick={() => setPayTarget(loan)}>
              <IndianRupee size={16} /> Pay fees (₹{fee})
            </button>
          )}
          {loan.isPaid && loan.isReturned && loan.feesAmount === 0 && <span className="chip chip--green">Settled</span>}
          {loan.isPaid && loan.isReturned && loan.feesAmount > 0 && <span className="chip chip--neutral">Fees paid</span>}
        </div>
      </article>
    );
  };

  return (
    <div>
      {myPendingFees > 0 && (
        <p className="callout callout--warn">
          <strong>Pending fees: {formatMoney(myPendingFees)}.</strong> You cannot borrow new books until this is
          cleared.
        </p>
      )}

      <h2 className="section-title">Borrow requests</h2>
      {myRequests.length === 0 ? (
        <p className="muted">No borrow requests.</p>
      ) : (
        myRequests.map((r) => {
          const book = bookById(r.bookId);
          const expired = r.status === 'PENDING' && r.expiresAt && new Date(r.expiresAt).getTime() < Date.now();
          return (
            <article className="card loan-card" key={r.requestId}>
              <div className="loan-card__head">
                <h3>{book?.bookName ?? `Book #${r.bookId}`}</h3>
                <span className={`chip chip--${r.status === 'PENDING' && !expired ? 'amber' : r.status === 'APPROVED' ? 'green' : 'red'}`}>{expired ? 'EXPIRED (pending)' : r.status}</span>
              </div>
              <p className="muted">Requested {formatDate(r.requestedAt)} · Expires {formatDate(r.expiresAt)}</p>
              {r.status === 'PENDING' && <p className="muted">Waiting for librarian/admin approval. This request auto-expires in 24 hours if no action is taken.</p>}
              {r.status === 'REJECTED' && <p className="error-text">Request was rejected by librarian/admin.</p>}
              {r.status === 'EXPIRED' && <p className="error-text">Request expired after 24 hours with no action.</p>}
              {r.status === 'APPROVED' && <p className="muted">Approved. The book was issued to you.</p>}
              {r.status === 'PENDING' && !expired && (
                <button type="button" className="btn btn--ghost" disabled={loading} onClick={async () => toast(await cancelBorrowRequest(r.requestId))}>Cancel request</button>
              )}
            </article>
          );
        })
      )}

      <h2 className="section-title">Currently borrowed</h2>
      {active.length === 0 ? (
        <EmptyState icon={Undo2} title="No active loans" subtitle="Borrow a book from the Catalog to see it here." />
      ) : (
        active.map(renderLoan)
      )}

      <h2 className="section-title">History</h2>
      {history.length === 0 ? (
        <EmptyState icon={Undo2} title="Nothing returned yet" subtitle="Books you return will appear here with their fee status." />
      ) : (
        history.map(renderLoan)
      )}

      <FeeDialog
        open={payTarget !== null}
        bookName={payTarget ? (bookById(payTarget.bookId)?.bookName ?? `Book ${payTarget.bookId}`) : ''}
        pendingFee={payTarget ? liveFee(payTarget, new Date()) : 0}
        onClose={() => setPayTarget(null)}
        onPay={onPay}
      />
    </div>
  );
}
