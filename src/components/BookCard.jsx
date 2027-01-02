import { useRef } from 'react';
import { Link } from 'react-router-dom';

import { bookCanBorrow } from '../types';
import { formatMoney } from '../utils';
import { Book3D } from './Book3D';
import { AvailabilityChip, MiniChip } from './StatusChips';

/** Catalog tile with a physical 3D book that tilts toward the pointer. */
export function BookCard({ book }) {
  const ref = useRef(null);

  const onMove = (e) => {
    const el = ref.current;
    if (!el) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${((px - 0.5) * 2 * 6).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - py) * 2 * 5).toFixed(2)}deg`);
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <Link
      ref={ref}
      to={`/books/${book.bookId}`}
      className="book-card"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-label={`${book.bookName} by ${book.author}`}
    >
      <div className="book-card__stage">
        <Book3D book={book} size="sm" />
      </div>
      <div className="book-card__body">
        <h3>{book.bookName}</h3>
        <p>
          {book.author} <span className="book-card__dot" aria-hidden="true">·</span> {formatMoney(book.amount)}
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
