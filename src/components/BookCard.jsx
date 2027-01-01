import { Link } from 'react-router-dom';

import { bookCanBorrow } from '../types';
import { bookMonogram, coverColor, formatMoney } from '../utils';
import { AvailabilityChip, MiniChip } from './StatusChips';

/** Catalog tile. The "cover" is generated (color + initial) — no image assets needed. */
export function BookCard({ book }) {
  return (
    <Link to={`/books/${book.bookId}`} className="book-card">
      <div className="book-card__cover" style={{ background: coverColor(book.bookId) }}>
        <span className="book-card__monogram">{bookMonogram(book.bookName)}</span>
        <span className="book-card__author">{book.author}</span>
      </div>
      <div className="book-card__body">
        <h3>{book.bookName}</h3>
        <p>
          {book.author} · {formatMoney(book.amount)}
        </p>
        <div className="chip-row">
          <AvailabilityChip book={book} />
          <MiniChip label={`${book.totalBook} copies`} />
          {book.shelfNo > 0 && <MiniChip label={`Shelf ${book.shelfNo}`} />}
          {!bookCanBorrow(book) && <span className="visually-hidden">unavailable</span>}
        </div>
      </div>
    </Link>
  );
}
