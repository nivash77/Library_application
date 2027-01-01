import { bookMonogram, coverColor } from '../utils';

/**
 * A real CSS-3D book: front cover, spine, page block and back, built with
 * preserve-3d transforms. Decorative — the parent link/button carries the
 * accessible name, so this layer is aria-hidden.
 *
 * size: 'sm' (card / shelf) | 'md' | 'lg' (detail stage)
 */
export function Book3D({ book, color, title, author, size = 'md', float = false }) {
  const bg = color || (book ? coverColor(book.bookId) : '#0f766e');
  const name = title || book?.bookName || '';
  const who = author || book?.author || '';
  return (
    <div className={`book3d-scene book3d-scene--${size}`} aria-hidden="true">
      <div className={float ? 'book3d-float' : 'book3d-wrap'}>
        <div className="book3d">
          <div className="book3d__back" style={{ background: bg }} />
          <div className="book3d__spine" style={{ background: bg }}>
            <span>{name}</span>
          </div>
          <div className="book3d__pages" />
          <div className="book3d__front" style={{ background: bg }}>
            <span className="book3d__frame" />
            <span className="book3d__monogram">{bookMonogram(name)}</span>
            <span className="book3d__cover-meta">
              {name && <strong>{name}</strong>}
              {who && <span>{who}</span>}
            </span>
          </div>
        </div>
      </div>
      <div className="book3d__shadow" />
    </div>
  );
}
