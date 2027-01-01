import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';

import { Book3D } from '../../components/Book3D';
import { useToast } from '../../components/Toast';
import { AvailabilityChip, BorrowingChip } from '../../components/StatusChips';
import { useApp } from '../../context/AppProvider';
import { bookCanBorrow } from '../../types';
import { daysLeft, dueText, formatDate, formatMoney } from '../../utils';

/**
 * Book details + borrow action.
 * Reads the book by id from global state on every render, so it can never
 * show stale data after a borrow/return elsewhere.
 */
export function BookDetailScreen() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { bookById, borrowBook, reserveBook, myActiveLoanFor, myPendingFees, loading, currentUser, borrowRequests } = useApp();

  const id = Number(bookId);
  const book = Number.isFinite(id) ? bookById(id) : undefined;
  const myLoan = Number.isFinite(id) ? myActiveLoanFor(id) : undefined;
  const myPendingRequest = (borrowRequests || []).find((r) => r.bookId === id && r.userId === currentUser?.userId && r.status === 'PENDING');

  if (!book) {
    return (
      <div>
        <BackButton />
        <p className="center muted">This book is no longer in the library.</p>
      </div>
    );
  }

  const onBorrow = async () => {
    const message = await borrowBook(book.bookId);
    toast(message);
    if (message.toLowerCase().includes('request sent') || message.toLowerCase().includes('waiting')) navigate('/my-books');
  };

  const rows = [
    ['Book ID', `#${book.bookId}`],
    ['Author', book.author],
    ['Price', formatMoney(book.amount)],
    ['Copies on shelf', String(book.totalBook)],
    ['Publisher ID', String(book.publisherId)],
    ['Domain ID', String(book.domainId)],
    ['Shelf number', book.shelfNo > 0 ? String(book.shelfNo) : '—'],
    ...(book.isbn ? [['ISBN', String(book.isbn)]] : []),
    ...(book.category ? [['Category', String(book.category)]] : []),
  ];

  return (
    <div className="narrow">
      <BackButton />

      <div className="detail-stage">
        <div className="book-stage">
          <div className="book-stage__label">
            <span>{book.category || 'Collection'}</span>
            <span>#{book.bookId}</span>
          </div>
          <Book3D book={book} size="lg" float />
          <div className="book-stage__plinth" aria-hidden="true" />
        </div>

        <div>
          <h2 className="detail-title">{book.bookName}</h2>
          <div className="chip-row">
            <AvailabilityChip book={book} />
            {myLoan && <BorrowingChip loan={myLoan} />}
          </div>

          {book.description && <p className="detail-desc">{book.description}</p>}

          <section className="card" style={{ marginTop: 18 }}>
            {rows.map(([label, value]) => (
              <div className="kv-row" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </section>

          {myLoan && (
            <p className="callout">
              You borrowed this book on {formatDate(myLoan.issueDate)}. Due date:{' '}
              {formatDate(myLoan.dueDate)} ({dueText(daysLeft(myLoan.dueDate))}). Return it from My Books.
            </p>
          )}

          {myPendingFees > 0 && !myLoan && currentUser?.role === 'User' && (
            <p className="callout callout--warn">
              You have {formatMoney(myPendingFees)} in pending fees. The backend blocks new borrows until
              fees are paid (see My Books → Pay fees).
            </p>
          )}

          {myPendingRequest && (
            <p className="callout callout--warn">
              Your borrow request is pending librarian/admin approval. It expires at {formatDate(myPendingRequest.expiresAt)} (24 hours after request). You can cancel it from My Books.
            </p>
          )}

          <div className="detail-actions">
            <button
              type="button"
              className="btn btn--primary btn--block btn--lg"
              disabled={!bookCanBorrow(book) || Boolean(myLoan) || Boolean(myPendingRequest) || loading || currentUser?.role !== 'User'}
              onClick={onBorrow}
            >
              <BookOpen size={18} />
              {myLoan ? 'Already borrowed by you' : myPendingRequest ? 'Borrow request pending approval' : bookCanBorrow(book) ? 'Request to borrow (needs approval)' : 'Out of stock'}
            </button>
            {!bookCanBorrow(book) && !myLoan && currentUser?.role === 'User' && (
              <button type="button" className="btn btn--outline btn--block" disabled={loading} onClick={async () => toast(await reserveBook(book.bookId))}>
                Reserve this book
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" className="btn btn--ghost back-btn" onClick={() => navigate('/catalog')}>
      <ArrowLeft size={17} /> Back to catalog
    </button>
  );
}
