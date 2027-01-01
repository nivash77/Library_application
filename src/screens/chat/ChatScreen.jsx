import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessagesSquare, Send } from 'lucide-react';

import { EmptyState } from '../../components/EmptyState';
import { RoleChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { initials } from '../../utils';

// Admins never take part in chat — only Librarians and Members do.
const isStaffRole = (role) => role === 'Librarian';

function timeLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/**
 * Chat — separate conversations by audience:
 *  - Librarian: a "Librarians" group and a "Members" group.
 *  - Member: only librarians to chat with.
 *  - Admin: no chat (the backend also rejects every chat involving Admin).
 * Messages refresh by polling; the backend marks incoming mail read when
 * a conversation is loaded.
 */
export function ChatScreen() {
  const { currentUser, chatContacts, chatByPeer, refreshChat, fetchChatMessages, sendChatMessage } = useApp();
  const toast = useToast();

  const [searchParams] = useSearchParams();
  const peerParam = Number(searchParams.get('peerId')) || 0;

  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesRef = useRef(null);

  const staff = isStaffRole(currentUser?.role);
  const librarians = useMemo(() => chatContacts.filter((u) => isStaffRole(u.role)), [chatContacts]);
  const members = useMemo(() => chatContacts.filter((u) => u.role === 'User'), [chatContacts]);
  const selected = chatContacts.find((u) => u.userId === selectedId) ?? null;
  const selectedIsStaff = selected ? isStaffRole(selected.role) : false;

  // Refresh contacts/conversations whenever the chat screen is opened.
  useEffect(() => {
    refreshChat();
  }, [refreshChat]);

  // Pick a sensible default conversation: ?peerId= link wins, else first
  // unread, else first contact.
  useEffect(() => {
    if (chatContacts.length === 0) return;
    if (peerParam > 0 && chatContacts.some((u) => u.userId === peerParam)) {
      if (selectedId !== peerParam) setSelectedId(peerParam);
      return;
    }
    if (selectedId != null && chatContacts.some((u) => u.userId === selectedId)) return;
    const withUnread = chatContacts.find((u) => (chatByPeer[u.userId]?.unread || 0) > 0);
    setSelectedId((withUnread || chatContacts[0]).userId);
  }, [chatContacts, chatByPeer, selectedId, peerParam]);

  // Load the open conversation and poll for new messages.
  useEffect(() => {
    if (selectedId == null) {
      setMessages([]);
      return undefined;
    }
    let cancelled = false;
    const load = async () => {
      const rows = await fetchChatMessages(selectedId);
      if (!cancelled) {
        setMessages(rows);
        refreshChat();
      }
    };
    load();
    const t = setInterval(load, 3000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [selectedId, fetchChatMessages, refreshChat]);

  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, selectedId]);

  const onSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || selectedId == null || sending) return;
    setSending(true);
    try {
      const sent = await sendChatMessage(selectedId, text);
      setDraft('');
      if (sent) setMessages((prev) => [...prev, sent]);
    } catch (err) {
      toast(err?.message || 'Could not send the message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (currentUser?.role === 'Admin') {
    return (
      <div className="stack">
        <div className="page-head">
          <div>
            <h2>Chat</h2>
            <p>Chat is between librarians and members.</p>
          </div>
        </div>
        <section className="card">
          <EmptyState
            icon={MessagesSquare}
            title="Chat is not available for admin accounts"
            subtitle="Admins manage users, books, and issue reports. Librarians and members chat with each other."
          />
        </section>
      </div>
    );
  }

  const contactRow = (user) => {
    const conversation = chatByPeer[user.userId];
    const last = conversation?.lastMessage;
    const preview = !last
      ? user.email
      : `${last.senderId === currentUser?.userId ? 'You: ' : ''}${last.body}`;
    return (
      <button
        key={user.userId}
        type="button"
        className={`chat-contact${user.userId === selectedId ? ' is-active' : ''}`}
        onClick={() => setSelectedId(user.userId)}
        aria-current={user.userId === selectedId ? 'true' : undefined}
      >
        {user.profileImage
          ? <img src={user.profileImage} alt="" className="avatar" style={{ objectFit: 'cover' }} />
          : <span className="avatar">{initials(user.userName)}</span>}
        <span className="chat-contact__meta">
          <span className="chat-contact__name">{user.userName}</span>
          <span className="chat-contact__preview">{preview}</span>
        </span>
        {conversation?.unread > 0 && (
          <span className="chat-unread" aria-label={`${conversation.unread} unread messages`}>{conversation.unread}</span>
        )}
      </button>
    );
  };

  const renderGroup = (label, list) =>
    list.length > 0 && (
      <div className="chat-group" key={label}>
        <p className="chat-group__label">{label}</p>
        <div className="chat-contacts__list">{list.map(contactRow)}</div>
      </div>
    );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h2>{staff ? 'Chats' : 'Chat with a librarian'}</h2>
          <p>
            {staff
              ? 'Separate chats for the library team and for members.'
              : 'Message a librarian about books, loans, or fees.'}
          </p>
        </div>
      </div>

      {chatContacts.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={MessagesSquare}
            title="No one to chat with yet"
            subtitle={staff
              ? 'Members and librarians will appear here as soon as accounts exist.'
              : 'No librarian account is registered yet. Please visit the library desk for help.'}
          />
        </section>
      ) : (
        <div className="chat-layout">
          <aside className="card chat-contacts" aria-label="Contacts">
            {staff ? (
              <>
                {renderGroup('Librarians', librarians)}
                {renderGroup('Members', members)}
              </>
            ) : (
              renderGroup('Librarians', librarians)
            )}
          </aside>

          <section className="card chat-pane" aria-label="Conversation">
            {selected ? (
              <>
                <header className="chat-pane__head">
                  {selected.profileImage
                    ? <img src={selected.profileImage} alt="" className="avatar avatar--lg" style={{ objectFit: 'cover' }} />
                    : <span className="avatar avatar--lg">{initials(selected.userName)}</span>}
                  <div className="grow">
                    <strong>{selected.userName}</strong>
                    <span className="chat-pane__sub">
                      {selectedIsStaff ? (staff ? 'Librarian chat' : 'Library team') : 'Member chat'}
                    </span>
                  </div>
                  <RoleChip role={selected.role} />
                </header>

                <div className="chat-messages" ref={messagesRef} aria-live="polite">
                  {messages.length === 0 ? (
                    <p className="center muted small" style={{ margin: 'auto' }}>
                      No messages yet. Say hello to {selected.userName}.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.senderId === currentUser?.userId;
                      return (
                        <div key={m.messageId} className={`chat-msg${mine ? ' chat-msg--mine' : ' chat-msg--theirs'}`}>
                          <span className="chat-msg__body">{m.body}</span>
                          <span className="chat-msg__time">{timeLabel(m.createdAt)}{mine ? (m.read ? ' · Seen' : ' · Sent') : ''}</span>
                        </div>
                      );
                    })
                  )}
                </div>

                <form className="chat-compose" onSubmit={onSend}>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${selected.userName}...`}
                    aria-label={`Message ${selected.userName}`}
                    maxLength={1000}
                    autoComplete="off"
                  />
                  <button type="submit" className="btn btn--primary" disabled={!draft.trim() || sending}>
                    <Send size={16} /> Send
                  </button>
                </form>
              </>
            ) : (
              <EmptyState icon={MessagesSquare} title="Pick a contact" subtitle="Choose who you want to chat with." />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
