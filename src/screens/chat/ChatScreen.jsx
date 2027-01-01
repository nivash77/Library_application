import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessagesSquare, Send } from 'lucide-react';

import { EmptyState } from '../../components/EmptyState';
import { RoleChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { initials } from '../../utils';

// Chat staff roles are librarians and admins.
const isStaffRole = (role) => role === 'Librarian' || role === 'Admin';

function timeLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/**
 * Chat — conversations are grouped by role:
 *  - Admin/Librarian: Admins, Librarians, and Members groups.
 *  - Member: Admins and Librarians groups.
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
  const peerHandledRef = useRef(0);

  const isAdmin = currentUser?.role === 'Admin';
  const staff = isStaffRole(currentUser?.role) || isAdmin;
  const librarians = useMemo(() => chatContacts.filter((u) => u.role === 'Librarian'), [chatContacts]);
  const members = useMemo(() => chatContacts.filter((u) => u.role === 'User'), [chatContacts]);
  const admins = useMemo(() => chatContacts.filter((u) => u.role === 'Admin'), [chatContacts]);
  const selected = chatContacts.find((u) => u.userId === selectedId) ?? null;

  // Refresh contacts/conversations whenever the chat screen is opened.
  useEffect(() => {
    refreshChat();
  }, [refreshChat]);

  // Pick a sensible default conversation. A ?peerId= deep link is applied
  // once; after that the user's own click selection must win.
  useEffect(() => {
    if (chatContacts.length === 0) return;

    if (peerParam > 0 && chatContacts.some((u) => u.userId === peerParam)) {
      if (peerHandledRef.current !== peerParam) {
        peerHandledRef.current = peerParam;
        setSelectedId(peerParam);
      }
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
    const load = async (withSummary = false) => {
      if (document.hidden) return;
      const rows = await fetchChatMessages(selectedId);
      if (!cancelled) {
        setMessages(rows);
        if (withSummary) refreshChat();
      }
    };
    load(true);
    const t = setInterval(() => load(false), 10000);
    const onVisible = () => { if (!document.hidden) load(true); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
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

    const tempId = `pending-${Date.now()}`;
    const optimistic = {
      messageId: tempId,
      senderId: currentUser?.userId,
      receiverId: selectedId,
      senderName: currentUser?.userName,
      receiverName: selected?.userName,
      body: text,
      read: false,
      createdAt: new Date().toISOString(),
      pending: true,
    };

    setSending(true);
    setDraft('');
    setMessages((prev) => [...prev, optimistic]);
    try {
      const sent = await sendChatMessage(selectedId, text);
      if (sent) {
        setMessages((prev) => prev.map((m) => (m.messageId === tempId ? sent : m)));
      } else {
        setMessages((prev) => prev.filter((m) => m.messageId !== tempId));
        setDraft(text);
        toast('Message could not be confirmed. Please try again.');
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.messageId !== tempId));
      setDraft(text);
      toast(err?.message || 'Could not send the message. Please try again.');
    } finally {
      setSending(false);
    }
  };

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
        data-user-id={user.userId}
        data-role={user.role}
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
          <h2>{staff ? 'Chats' : 'Chat'}</h2>
          <p>
            {isAdmin
              ? 'Chat with librarians and members.'
              : staff
                ? 'Separate chats for admins, librarians, and members.'
                : 'Message a librarian or admin for help.'}
          </p>
        </div>
      </div>

      {chatContacts.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={MessagesSquare}
            title="No one to chat with yet"
            subtitle={staff ? 'Contacts will appear here as soon as accounts exist.' : 'No staff account is available yet.'}
          />
        </section>
      ) : (
        <div className="chat-layout">
          <aside className="card chat-contacts" aria-label="Contacts">
            {staff ? (
              <>
                {renderGroup('Admins', admins)}
                {renderGroup('Librarians', librarians)}
                {renderGroup('Members', members)}
              </>
            ) : (
              <>
                {renderGroup('Admins', admins)}
                {renderGroup('Librarians', librarians)}
              </>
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
                      {selected.role === 'Admin'
                        ? 'Admin conversation'
                        : selected.role === 'Librarian'
                          ? 'Librarian conversation'
                          : 'Member conversation'}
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
                          <span className="chat-msg__time">{timeLabel(m.createdAt)}{mine ? (m.pending ? ' · Sending…' : m.read ? ' · Seen' : ' · Sent') : ''}</span>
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
