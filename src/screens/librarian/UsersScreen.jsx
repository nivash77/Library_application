import { useEffect, useState } from 'react';
import { ShieldCheck, UserX, Users } from 'lucide-react';

import { EmptyState } from '../../components/EmptyState';
import { RoleChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { initials } from '../../utils';

export function UsersScreen() {
  const { users, currentUser } = useApp();
  const toast = useToast();
  const isAdmin = currentUser?.role === 'Admin';
  const repo = (window.__repo_unused, null);
  // Access repository through global app context pattern: we'll use fetch via actions exposed? simpler: call API through window-less approach.
  // We'll use the app's repository via a lightweight fetch here.
  const [requests, setRequests] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadRequests = async () => {
    if (!isAdmin) return;
    try {
      const token = localStorage.getItem('library_token');
      const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:18080').replace(/\/$/, '');
      const res = await fetch(`${base}/api/admin/librarian-requests`, { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json().catch(() => []);
      setRequests(Array.isArray(body) ? body : (body?.data ?? []));
    } catch {
      // ignore
    }
  };

  useEffect(() => { loadRequests(); }, [isAdmin]);

  const act = async (id, kind) => {
    setBusy(true);
    try {
      const token = localStorage.getItem('library_token');
      const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:18080').replace(/\/$/, '');
      const res = await fetch(`${base}/api/admin/librarian-requests/${id}/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: '{}' });
      const body = await res.json().catch(() => null);
      toast(body?.message || (res.ok ? 'Done.' : 'Failed.'));
      await loadRequests();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      {isAdmin && (
        <section className="card">
          <h2 className="card__title"><ShieldCheck size={18} /> Pending librarian requests</h2>
          {requests.length === 0 ? (
            <p className="muted">No pending librarian access requests.</p>
          ) : (
            requests.map((u) => (
              <div className="card list-row" key={u.userId}>
                <div className="row">
                  <span className="avatar avatar--lg">{initials(u.userName)}</span>
                  <div>
                    <strong>{u.userName}</strong>
                    <p className="muted">{u.email} · requested librarian access</p>
                  </div>
                </div>
                <div className="row">
                  <button className="btn btn--primary" disabled={busy} onClick={() => act(u.userId, 'approve')}>Approve</button>
                  <button className="btn btn--ghost" disabled={busy} onClick={() => act(u.userId, 'reject')}>Reject</button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      <section className="stack">
        <h2 className="section-title">{isAdmin ? 'All users & librarians' : 'Members'}</h2>
        {users.length === 0 ? (
          <EmptyState icon={UserX} title="No users found" subtitle="Users will appear here after they register." />
        ) : (
          users.map((u) => (
            <article className="card list-row" key={u.userId}>
              <div className="row">
                <span className="avatar avatar--lg">{initials(u.userName)}</span>
                <div>
                  <strong>{u.userName}</strong>
                  <p className="muted">{u.email} · ID #{u.userId}</p>
                  {u.librarianRequestStatus === 'pending' && <p className="muted">Librarian request: pending admin approval</p>}
                  {u.librarianRequestStatus === 'rejected' && <p className="muted">Librarian request: rejected</p>}
                </div>
              </div>
              <RoleChip role={u.role} />
            </article>
          ))
        )}
      </section>
    </div>
  );
}
