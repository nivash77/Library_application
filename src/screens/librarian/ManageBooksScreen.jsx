import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookX, Pencil, Plus, Search, Trash2, X } from 'lucide-react';

import { BookCoverThumb } from '../../components/Book3D';
import { EmptyState } from '../../components/EmptyState';
import { AvailabilityChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { formatMoney, validatePositiveInt, validateRequired } from '../../utils';

const initialForm = { name: '', author: '', publisherId: '101', domainId: '1', shelfNo: '12', copies: '1', amount: '499', isbn: '', category: '', description: '' };

/** Add / edit / remove books (librarian). Details are entered in a popup dialog. */
export function ManageBooksScreen() {
  const toast = useToast();
  const { books, addBook, updateBook, removeBook, loading } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter(
      (b) =>
        !q ||
        b.bookName.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.category || '').toLowerCase().includes(q) ||
        (b.isbn || '').toLowerCase().includes(q),
    );
  }, [books, query]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(initialForm);
    setErrors({});
  };

  const startAdd = () => {
    setEditingId(null);
    setForm(initialForm);
    setErrors({});
    setFormOpen(true);
  };

  const startEdit = (book) => {
    setEditingId(book.bookId);
    setForm({
      name: book.bookName,
      author: book.author,
      publisherId: String(book.publisherId ?? 0),
      domainId: String(book.domainId ?? 0),
      shelfNo: String(book.shelfNo ?? 0),
      copies: String(book.totalBook ?? 0),
      amount: String(book.amount ?? 0),
      isbn: book.isbn || '',
      category: book.category || '',
      description: book.description || '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    const nameErr = validateRequired(form.name, 'Book name');
    if (nameErr) next.name = nameErr;
    const authorErr = validateRequired(form.author, 'Author');
    if (authorErr) next.author = authorErr;
    for (const [key, label] of [
      ['publisherId', 'Publisher ID'],
      ['domainId', 'Domain ID'],
      ['shelfNo', 'Shelf number'],
      ['copies', 'Copies'],
      ['amount', 'Price'],
    ]) {
      const err = validatePositiveInt(form[key], label);
      if (err) next[key] = err;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const copies = Number(form.copies);
    const payload = {
      bookName: form.name.trim(),
      author: form.author.trim(),
      available: copies > 0,
      totalBook: copies,
      publisherId: Number(form.publisherId),
      amount: Number(form.amount),
      domainId: Number(form.domainId),
      shelfNo: Number(form.shelfNo),
      isbn: form.isbn.trim() || undefined,
      category: form.category.trim() || undefined,
      description: form.description.trim() || undefined,
    };

    const message = editingId ? await updateBook({ ...payload, bookId: editingId }) : await addBook(payload);
    toast(message);
    if (message.toLowerCase().includes('success') || message.toLowerCase().includes('updated')) {
      closeForm();
    }
  };

  const onRemove = async (book) => {
    if (confirmRemoveId !== book.bookId) {
      setConfirmRemoveId(book.bookId);
      return;
    }
    setConfirmRemoveId(null);
    toast(await removeBook(book.bookId));
  };

  return (
    <div>
      <div className="row manage-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by title, author, category, ISBN…" aria-label="Filter books" />
        </div>
        <button type="button" className="btn btn--primary" onClick={startAdd}>
          <Plus size={18} /> Add book
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={BookX}
          title="No books found"
          subtitle="Add the first book, or clear the filter."
          actionLabel="Add a book"
          onAction={startAdd}
        />
      ) : (
        visible.map((book) => (
          <article className="card list-row manage-book-row" key={book.bookId}>
            <BookCoverThumb book={book} />
            <div className="grow">
              <strong>{book.bookName}</strong>
              <p className="muted">
                {book.author} · {formatMoney(book.amount)} · {book.totalBook} copies · Shelf {book.shelfNo} · ID #{book.bookId}
                {book.category ? ` · ${book.category}` : ''}
                {book.isbn ? ` · ISBN ${book.isbn}` : ''}
              </p>
              {confirmRemoveId === book.bookId && (
                <p className="error-text">
                  {book.totalBook > 1
                    ? `This removes ONE copy. ${book.totalBook - 1} will remain. Click trash again to confirm.`
                    : 'This is the last copy — the book leaves the catalog. Click trash again to confirm.'}
                </p>
              )}
            </div>
            <div className="row manage-actions">
              <AvailabilityChip book={book} />
              <button type="button" className="icon-btn" title="Edit book" aria-label={`Edit ${book.bookName}`} onClick={() => startEdit(book)}>
                <Pencil size={18} />
              </button>
              <button
                type="button"
                className={`icon-btn${confirmRemoveId === book.bookId ? ' is-danger' : ''}`}
                title="Remove book"
                aria-label={`Remove ${book.bookName}`}
                onClick={() => onRemove(book)}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </article>
        ))
      )}

      {formOpen && createPortal(
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closeForm(); }}>
          <div className="modal book-form-modal" role="dialog" aria-modal="true" aria-labelledby="book-form-title">
            <div className="modal__head">
              <div>
                <h2 id="book-form-title">{editingId ? `Edit book #${editingId}` : 'Add a book'}</h2>
                <p className="muted small">
                  {editingId
                    ? 'Update the book details. Changes are saved to the database.'
                    : 'New books are saved to MongoDB. If the same title + author exists, copies are added.'}
                </p>
              </div>
              <button type="button" className="icon-btn" aria-label="Close" onClick={closeForm}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={onSubmit} noValidate>
              <div className="field">
                <label htmlFor="bk-name">Book name</label>
                <input id="bk-name" value={form.name} onChange={set('name')} autoFocus />
                {errors.name && <span className="field-error">{errors.name}</span>}
              </div>
              <div className="field">
                <label htmlFor="bk-author">Author</label>
                <input id="bk-author" value={form.author} onChange={set('author')} />
                {errors.author && <span className="field-error">{errors.author}</span>}
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="bk-category">Category (optional)</label>
                  <input id="bk-category" value={form.category} onChange={set('category')} placeholder="e.g. Programming" />
                </div>
                <div className="field">
                  <label htmlFor="bk-isbn">ISBN (optional)</label>
                  <input id="bk-isbn" value={form.isbn} onChange={set('isbn')} placeholder="978-..." />
                </div>
              </div>
              <div className="field">
                <label htmlFor="bk-desc">Description (optional)</label>
                <textarea id="bk-desc" value={form.description} onChange={set('description')} placeholder="Short description" rows={2} />
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="bk-publisher">Publisher ID</label>
                  <input id="bk-publisher" type="number" min={0} value={form.publisherId} onChange={set('publisherId')} />
                  {errors.publisherId && <span className="field-error">{errors.publisherId}</span>}
                </div>
                <div className="field">
                  <label htmlFor="bk-domain">Domain ID</label>
                  <input id="bk-domain" type="number" min={0} value={form.domainId} onChange={set('domainId')} />
                  {errors.domainId && <span className="field-error">{errors.domainId}</span>}
                </div>
              </div>
              <div className="field-row field-row--3">
                <div className="field">
                  <label htmlFor="bk-copies">Total copies</label>
                  <input id="bk-copies" type="number" min={0} value={form.copies} onChange={set('copies')} />
                  {errors.copies && <span className="field-error">{errors.copies}</span>}
                </div>
                <div className="field">
                  <label htmlFor="bk-amount">Price (₹)</label>
                  <input id="bk-amount" type="number" min={0} value={form.amount} onChange={set('amount')} />
                  {errors.amount && <span className="field-error">{errors.amount}</span>}
                </div>
                <div className="field">
                  <label htmlFor="bk-shelf">Shelf number</label>
                  <input id="bk-shelf" type="number" min={0} value={form.shelfNo} onChange={set('shelfNo')} />
                  {errors.shelfNo && <span className="field-error">{errors.shelfNo}</span>}
                </div>
              </div>

              <div className="modal__actions">
                <button type="button" className="btn btn--outline" onClick={closeForm}>Cancel</button>
                <button type="submit" className="btn btn--primary" disabled={loading}>
                  {editingId ? <><Pencil size={16} /> Save changes</> : <><Plus size={16} /> Add book</>}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
