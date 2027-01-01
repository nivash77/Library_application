import { useMemo, useState } from 'react';
import { BookX, Search, X } from 'lucide-react';

import { BookCard } from '../../components/BookCard';
import { EmptyState } from '../../components/EmptyState';
import { useApp } from '../../context/AppProvider';
import { bookCanBorrow } from '../../types';

const FILTERS = [
  { value: 'all', label: 'All books' },
  { value: 'available', label: 'Available' },
  { value: 'out', label: 'Out of stock' },
];

/** Catalog: search + availability filter + responsive grid (CSS columns adapt automatically). */
export function CatalogScreen() {
  const { books, loading } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'available' | 'out'

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((book) => {
      const matchesFilter =
        filter === 'all' ? true : filter === 'available' ? bookCanBorrow(book) : !bookCanBorrow(book);
      const matchesQuery =
        !q || book.bookName.toLowerCase().includes(q) || book.author.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [books, query, filter]);

  return (
    <div>
      <div className="search-field">
        <Search size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title or author…"
          aria-label="Search books"
        />
        {query && (
          <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQuery('')}>
            <X size={16} />
          </button>
        )}
      </div>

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
        <span className="chip chip--neutral">{visible.length} shown</span>
      </div>

      {loading && books.length === 0 ? (
        <div className="book-grid" aria-label="Loading books">
          {Array.from({ length: 6 }).map((_, i) => (
            <div className="book-card skeleton-card" key={i} aria-hidden="true">
              <div className="skel skel-cover" />
              <div className="skel skel-line" />
              <div className="skel skel-line short" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={BookX}
          title="No books match your search"
          subtitle="Try a different title or author, or clear the availability filter."
          actionLabel="Clear search"
          onAction={() => {
            setQuery('');
            setFilter('all');
          }}
        />
      ) : (
        <div className="book-grid">
          {visible.map((book) => (
            <BookCard key={book.bookId} book={book} />
          ))}
        </div>
      )}
    </div>
  );
}
