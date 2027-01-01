import { Bell, Check } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { formatDateTime } from '../../utils';

export function NotificationsScreen() {
  const { notifications, markNotificationRead, reservations, cancelReservation, books } = useApp();
  const toast = useToast();

  const bookName = (id) => books.find((b) => b.bookId === id)?.bookName || `Book #${id}`;

  return (
    <div className="stack">
      <section className="card">
        <h2 className="card__title"><Bell size={18} /> Notifications</h2>
        {notifications.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications" subtitle="Borrowing, returns, reservations and fee updates will appear here." />
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {notifications.map((n) => (
              <div key={n.notificationId} className="card" style={{ padding: 14, opacity: n.read ? 0.7 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                  <div>
                    <strong style={{ display: 'block', marginBottom: 4 }}>{n.type.replace(/_/g, ' ')}</strong>
                    <p style={{ margin: 0 }}>{n.message}</p>
                    <p className="muted" style={{ margin: '6px 0 0' }}>{formatDateTime(n.createdAt)}</p>
                  </div>
                  {!n.read && (
                    <button className="btn btn--ghost" onClick={async () => toast(await markNotificationRead(n.notificationId))}>
                      <Check size={15} /> Mark read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="card__title">My reservations</h2>
        {reservations.length === 0 ? (
          <p className="muted">No reservations. When a book is unavailable you can reserve it from its details page.</p>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {reservations.map((r) => (
              <div key={r.reservationId} className="list-row" style={{ padding: '10px 0' }}>
                <div>
                  <strong>{bookName(r.bookId)}</strong>
                  <p className="muted">Status: {r.status} · Queue position: {r.queuePosition} · {formatDateTime(r.createdAt)}</p>
                </div>
                {r.status === 'ACTIVE' && (
                  <button className="btn btn--ghost" onClick={async () => toast(await cancelReservation(r.reservationId))}>Cancel</button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
