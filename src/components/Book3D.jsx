import { useState } from 'react';

import { bookMonogram, coverColor } from '../utils';

/**
 * A real CSS-3D book: front cover, spine, page block and back, built with
 * preserve-3d transforms. When the API provides a cover image it is used as
 * the front texture; otherwise the monogram cover is rendered.
 *
 * size: 'xs' | 'sm' | 'md' | 'lg'
 */
export function Book3D({ book, color, title, author, size = 'md', float = false }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const bg = color || (book ? coverColor(book.bookId) : '#0f766e');
  const name = title || book?.bookName || '';
  const who = author || book?.author || '';
  const coverUrl = !coverFailed ? (book?.coverImage || '') : '';

  return (
    <div className={`book3d-scene book3d-scene--${size}`} aria-hidden="true">
      <div className={float ? 'book3d-float' : 'book3d-wrap'}>
        <div className="book3d">
          <div className="book3d__back" style={{ background: bg }} />
          <div className="book3d__spine" style={{ background: bg }}>
            <span>{name}</span>
          </div>
          <div className="book3d__pages" />
          <div
            className={`book3d__front${coverUrl ? ' book3d__front--image' : ''}`}
            style={coverUrl ? undefined : { background: bg }}
          >
            {coverUrl ? (
              <img
                className="book3d__cover-img"
                src={coverUrl}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setCoverFailed(true)}
              />
            ) : (
              <>
                <span className="book3d__frame" />
                <span className="book3d__monogram">{bookMonogram(name)}</span>
                <span className="book3d__cover-meta">
                  {name && <strong>{name}</strong>}
                  {who && <span>{who}</span>}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="book3d__shadow" />
    </div>
  );
}

/** Small list/table cover with the same image/fallback rules as Book3D. */
export function BookCoverThumb({ book, className = '' }) {
  const [failed, setFailed] = useState(false);
  const name = book?.bookName || '';
  const cover = !failed ? (book?.coverImage || '') : '';

  if (cover) {
    return (
      <img
        className={`book-cover-thumb ${className}`.trim()}
        src={cover}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={`book-cover-thumb book-cover-thumb--fallback ${className}`.trim()}
      style={{ background: coverColor(book?.bookId ?? name) }}
      aria-hidden="true"
    >
      {bookMonogram(name)}
    </span>
  );
}
