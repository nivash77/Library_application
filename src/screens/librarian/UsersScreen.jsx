import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flag, MessageCircle, ShieldCheck, UserX } from 'lucide-react';

import { EmptyState } from '../../components/EmptyState';
import { RoleChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { formatDateTime, initials } from '../../utils';

export function UsersScreen() {
  const { users, currentUser, getLibrarianRequests, approveLibrarianRequest, rejectLibrarianRequest, getIssueReports } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const isAdmin = currentUser?.role === 'Admin';
  const [requests, setRequests] = useState([]);
  const [reports, setReports] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadRequests = useCallback(async () => {
    if (!isAdmin) {
      setRequests([]);
      return;
    }
    const data = await getLibrarianRequests();
    setRequests(Array.isArray(data) ? data : []);
  }, [getLibrarianRequests, isAdmin]);

  const loadReports = useCallback(async () => {
    if (!isAdmin) {
      setReports([]);
      return;
    }
    const data = await getIssueReports();
    setReports(Array.isArray(data) ? data : []);
  }, [getIssueReports, isAdmin]);

  useEffect(() => {
    loadRequests();
    loadReports();
  }, [loadRequests, loadReports]);

  const act = async (id, kind) => {
    setBusy(true);
    try {
      const message = kind === 'approve'
        ? await approveLibrarianRequest(id)
        : await rejectLibrarianRequest(id);
      toast(message);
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

      {isAdmin && (
        <section className="card">
          <h2 className="card__title"><Flag size={18} /> Issue reports</h2>
          {reports.length === 0 ? (
            <p className="muted">No issue reports submitted yet.</p>
          ) : (
            reports.map((r) => (
              <div className="card list-row" key={r.reportId} style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <strong>{r.userName}</strong> <RoleChip role={r.role} />
                  <p style={{ marginTop: 6 }}>{r.description}</p>
                  <p className="muted small" style={{ marginTop: 4 }}>{formatDateTime(r.createdAt)}</p>
                  {r.log && (
                    <details>
                      <summary className="small" style={{ cursor: 'pointer', marginTop: 8 }}>View session log</summary>
                      <pre className="report-log">{r.log}</pre>
                    </details>
                  )}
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
              <div className="row" style={{ alignItems: 'center' }}>
                <RoleChip role={u.role} />
                {u.userId !== currentUser?.userId && (
                  <button
                    type="button"
                    className="btn btn--tonal"
                    onClick={() => navigate(`/chat?peerId=${u.userId}`)}
                    aria-label={`Chat with ${u.userName}`}
                  >
                    <MessageCircle size={15} /> Chat
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
