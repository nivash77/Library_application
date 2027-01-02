import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flag, ShieldCheck, X } from 'lucide-react';

import { useApp } from '../context/AppProvider';
import { useToast } from './Toast';
import { validateRequired } from '../utils';

/**
 * "Report an issue" — asks for username and a description of the issue.
 * The current user's session logs (app + network, incl. responses, kept in
 * localStorage from login until logout) are attached automatically at
 * submit time, but are never shown to the reporter — only an admin can
 * view them in the Issue reports list.
 *
 * variant="sidebar" renders a full-width dark button; variant="icon"
 * renders a topbar icon button. Both open the same dialog.
 */
export function ReportIssueButton({ variant = 'sidebar' }) {
  const { currentUser, submitIssueReport, loading } = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [userName, setUserName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setUserName(currentUser?.userName || '');
    setDescription('');
    setError('');
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!currentUser) return null;

  const onSubmit = async (e) => {
    e.preventDefault();
    const nameErr = validateRequired(userName, 'Username');
    const descErr = validateRequired(description, 'Issue description');
    if (nameErr || descErr) {
      setError(nameErr || descErr);
      return;
    }
    const message = await submitIssueReport({ userName: userName.trim(), description: description.trim() });
    toast(message);
    if (!/could not|failed/i.test(message)) setOpen(false);
  };

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          className="icon-btn"
          title="Report an issue"
          aria-label="Report an issue"
          onClick={() => setOpen(true)}
        >
          <Flag size={19} />
        </button>
      ) : (
        <button type="button" className="report-btn" onClick={() => setOpen(true)}>
          <Flag size={16} /> Report an issue
        </button>
      )}

      {open && createPortal(
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="modal report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title">
            <div className="modal__head">
              <div>
                <h2 id="report-title">Report an issue</h2>
                <p className="muted small">Tell us what went wrong. Your session logs are attached automatically.</p>
              </div>
              <button type="button" className="icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={onSubmit} noValidate>
              <div className="field">
                <label htmlFor="report-username">Username</label>
                <input
                  id="report-username"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                />
              </div>

              <div className="field">
                <label htmlFor="report-description">Describe the issue</label>
                <textarea
                  id="report-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What happened? What did you expect instead?"
                  rows={4}
                  maxLength={2000}
                  autoFocus
                />
              </div>

              <p className="report-note">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  Your session logs (app and network activity for your account, incl. responses) are
                  attached automatically. They are <strong>not shown to you</strong> — only an admin can view them.
                </span>
              </p>

              {error && <p className="field-error" role="alert">{error}</p>}

              <div className="modal__actions">
                <button type="button" className="btn btn--outline" onClick={() => setOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn--primary" disabled={loading}>
                  {loading ? 'Sending...' : 'Submit report'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
