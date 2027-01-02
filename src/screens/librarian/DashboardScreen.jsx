import { BookOpen, IndianRupee, ReceiptText, Users } from 'lucide-react';

import { EmptyState } from '../../components/EmptyState';
import { Tilt } from '../../components/Tilt';
import { ShelfLookup } from '../../components/ShelfLookup';
import { BorrowingChip } from '../../components/StatusChips';
import { useApp } from '../../context/AppProvider';
import { formatDate, isOverdue, liveFee } from '../../utils';

/** Librarian home: key numbers and recent activity. */
export function DashboardScreen() {
  const { books, users, borrowings, bookById, userById } = useApp();
  const now = new Date();

  const totalCopies = books.reduce((sum, b) => sum + b.totalBook, 0);
  const activeLoans = borrowings.filter((t) => !t.isReturned);
  const overdueCount = activeLoans.filter((t) => isOverdue(t, now)).length;
  const pendingFees = borrowings.filter((t) => !t.isPaid).reduce((sum, t) => sum + liveFee(t, now), 0);
  const returnedCount = borrowings.filter((t) => t.isReturned).length;
  const chartMax = Math.max(1, activeLoans.length, returnedCount);
  const recent = [...borrowings].sort((a, b) => b.issueDate.localeCompare(a.issueDate)).slice(0, 8);

  const stats = [
    { icon: BookOpen, label: 'Book titles', value: String(books.length), sub: `${totalCopies} copies on shelves`, highlight: false },
    { icon: ReceiptText, label: 'Active loans', value: String(activeLoans.length), sub: overdueCount > 0 ? `${overdueCount} overdue` : 'None overdue', highlight: overdueCount > 0 },
    { icon: IndianRupee, label: 'Pending fees', value: `₹${pendingFees}`, sub: 'Across all members', highlight: pendingFees > 0 },
    { icon: Users, label: 'Registered users', value: String(users.length), sub: 'Users and librarians', highlight: false },
  ];

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h2>Library overview</h2>
          <p>See what is on the shelves, what is out, and what needs attention.</p>
        </div>
      </div>

      <div className="stat-grid">
        {stats.map((s) => (
          <Tilt key={s.label} max={6}>
            <article className={`card stat-card${s.highlight ? ' is-highlight' : ''}`}>
              <s.icon size={22} className="stat-card__icon" />
              <span className="muted small">{s.label}</span>
              <strong className="stat-card__value">{s.value}</strong>
              <span className="muted small">{s.sub}</span>
            </article>
          </Tilt>
        ))}
      </div>

      <section className="card">
        <h2 className="card__title">Loans by status</h2>
        <div className="chart-bars">
          {[
            { label: 'Active', value: activeLoans.length - overdueCount, cls: 'bar-fill--active' },
            { label: 'Overdue', value: overdueCount, cls: 'bar-fill--overdue' },
            { label: 'Returned', value: returnedCount, cls: 'bar-fill--returned' },
          ].map((row) => (
            <div className="bar-row" key={row.label}>
              <span className="bar-label">{row.label}</span>
              <span className="bar-track">
                <span
                  className={`bar-fill ${row.cls}`}
                  style={{ width: row.value > 0 ? `${Math.max(5, Math.round((row.value / chartMax) * 100))}%` : '0%' }}
                />
              </span>
              <span className="bar-value">{row.value}</span>
            </div>
          ))}
        </div>
      </section>

      <ShelfLookup />

      <section>
        <div className="page-head" style={{ marginBottom: 8 }}>
          <div>
            <h2 style={{ fontSize: '1.25rem' }}>Recent borrowing activity</h2>
            <p>The latest loans across the library.</p>
          </div>
        </div>
        {recent.length === 0 ? (
          <EmptyState icon={ReceiptText} title="No borrowing activity yet" subtitle="Loans will appear here as members borrow books." />
        ) : (
          recent.map((loan) => (
            <article className="card list-row" key={loan.transactionId}>
              <div>
                <strong>{bookById(loan.bookId)?.bookName ?? `Book #${loan.bookId}`}</strong>
                <p className="muted">
                  {userById(loan.userId)?.userName ?? `User ${loan.userId}`} · Issued {formatDate(loan.issueDate)}
                </p>
              </div>
              <BorrowingChip loan={loan} />
            </article>
          ))
        )}
      </section>
    </div>
  );
}
