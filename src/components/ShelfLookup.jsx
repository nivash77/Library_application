import { useState } from 'react';
import { LayoutGrid, Search } from 'lucide-react';

import { useApp } from '../context/AppProvider';

/**
 * "Shelf number of Book" — Java console option (UserDAOImpl.getSelfNoByBookName),
 * reused by the user Account screen and the librarian Dashboard.
 */
export function ShelfLookup() {
  const { shelfNoByBookName } = useApp();
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Book name is required');
      setResult(null);
      return;
    }
    setError(null);
    const shelf = await shelfNoByBookName(name);
    setResult(
      shelf > 0 ? `“${name.trim()}” is on shelf number ${shelf}.` : 'Book not found in the library.',
    );
  };

  return (
    <section className="card">
      <h2 className="card__title">
        <LayoutGrid size={18} /> Find a book&apos;s shelf
      </h2>
      <p className="muted">Type the exact book name, like the console menu does.</p>
      <form className="row" onSubmit={onSubmit} noValidate>
        <div className="field field--grow">
          <label htmlFor="shelf-name">Book name</label>
          <input
            id="shelf-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Effective Java"
          />
          {error && <span className="field-error">{error}</span>}
        </div>
        <button type="submit" className="btn btn--primary row__align-end">
          <Search size={16} /> Find
        </button>
      </form>
      {result && <p className="callout">{result}</p>}
    </section>
  );
}
