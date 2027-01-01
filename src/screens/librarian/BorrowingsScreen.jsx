import { useMemo, useState } from 'react';
import { IndianRupee, ReceiptText } from 'lucide-react';

import { FeeDialog } from '../../components/FeeDialog';
import { EmptyState } from '../../components/EmptyState';
import { BorrowingChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { formatDate, isOverdue, liveFee } from '../../utils';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'returned', label: 'Returned' },
  { value: 'unpaid', label: 'Unpaid fees' },
];

/** All transactions — menu 3 (view borrowed books) + menu 4 (mark fees paid). */
export function BorrowingsScreen() {
  const toast = useToast();
  const { borrowings, borrowRequests, bookById, userById, payFees, approveBorrowRequest, rejectBorrowRequest, loading } = useApp();
  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'overdue' | 'returned' | 'unpaid'
  const [payTarget, setPayTarget] = useState(null);
  const pendingRequests = (borrowRequests || []).filter((r) => r.status === 'PENDING');

  const loans = useMemo(() => {
    const now = new Date();
    const matches = (t) =>
      filter === 'all'
        ? true
        : filter === 'active'
          ? !t.isReturned
          : filter === 'overdue'
            ? isOverdue(t, now)
            : filter === 'returned'
              ? t.isReturned
              : !t.isPaid && liveFee(t, now) > 0;
    return borrowings.filter(matches).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  }, [borrowings, filter]);

  const onPay = async (amount) => {
    if (!payTarget) return;
    const message = await payFees(payTarget.userId, payTarget.bookId, amount);
    setPayTarget(null);
    toast(message);
  };

  return (
    <div>
      <h2 className="section-title">Borrow requests (approval needed)</h2>
      {pendingRequests.length === 0 ? <p className="muted">No pending borrow requests.</p> : pendingRequests.map((r) => {
        const book = bookById(r.bookId); const user = userById(r.userId);
        const expired = r.expiresAt && new Date(r.expiresAt).getTime() < Date.now();
        return (
          <article className="card loan-card" key={'req-' + r.requestId}>
            <div className="loan-card__head">
              <div>
                <h3>{book?.bookName ?? `Book #${r.bookId}`}</h3>
                <p className="muted">Requested by {user?.userName ?? `User ${r.userId}`} · Expires {formatDate(r.expiresAt)}</p>
                {expired && <p className="error-text">Expired (will auto-reject on next refresh).</p>}
              </div>
              <span className="chip chip--amber">PENDING</span>
            </div>
            <div className="row">
              <button type="button" className="btn btn--primary" disabled={loading} onClick={async ()=>toast(await approveBorrowRequest(r.requestId))}>Approve</button>
              <button type="button" className="btn btn--ghost" disabled={loading} onClick={async ()=>toast(await rejectBorrowRequest(r.requestId))}>Reject</button>
            </div>
          </article>
        );
      })}

      <h2 className="section-title">Borrowing records</h2>
      <div className="chip-row chip-row--filters">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={`filter-chip${filter === f.value ? ' is-active' : ''}`}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loans.length === 0 ? (
        <EmptyState icon={ReceiptText} title="No loans match this filter" subtitle="Try another filter above." />
      ) : (
        loans.map((loan) => {
          const book = bookById(loan.bookId);
          const user = userById(loan.userId);
          const fee = liveFee(loan);
          return (
            <article className="card loan-card" key={loan.transactionId}>
              <div className="loan-card__head">
                <div>
                  <h3>{book?.bookName ?? `Book #${loan.bookId}`}</h3>
                  <p className="muted">
                    Borrowed by {user?.userName ?? `User ${loan.userId}`}
                    {user ? ` (${user.email})` : ''}
                  </p>
                </div>
                <BorrowingChip loan={loan} />
              </div>
              <p className="muted">
                Issued {formatDate(loan.issueDate)} · Due {formatDate(loan.dueDate)}
                {loan.actualReturnDate ? ` · Returned ${formatDate(loan.actualReturnDate)}` : ''} · Txn #
                {loan.transactionId}
              </p>
              {!loan.isPaid && fee > 0 && (
                <>
                  <p className="error-text strong">Pending fee: ₹{fee}</p>
                  <button type="button" className="btn btn--tonal" disabled={loading} onClick={() => setPayTarget(loan)}>
                    <IndianRupee size={16} /> Mark fees paid (₹{fee})
                  </button>
                </>
              )}
            </article>
          );
        })
      )}

      <FeeDialog
        open={payTarget !== null}
        bookName={payTarget ? (bookById(payTarget.bookId)?.bookName ?? `Book ${payTarget.bookId}`) : ''}
        pendingFee={payTarget ? liveFee(payTarget) : 0}
        onClose={() => setPayTarget(null)}
        onPay={onPay}
      />
    </div>
  );
}
