import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { createRepository, LibraryError, SESSION_ROLE_KEY, SESSION_USER_ID_KEY } from '../repositories';
import { appendLog, clearSessionLogs, getSessionLogsText, installGlobalLogHandlers, liveFee, logSessionContext } from '../utils';

const AppContext = createContext(null);

/**
 * Single source of truth for the UI — the React counterpart of the Java
 * `LibraryController` + the DAOs it wraps. Screens call these actions;
 * after each mutation we re-read the lists (`refresh`) and React re-renders
 * every consumer automatically. State shape is documented in src/types.js.
 */
export function AppProvider({ children }) {
  const repositoryRef = useRef(null);
  if (!repositoryRef.current) repositoryRef.current = createRepository();
  const repository = repositoryRef.current;

  const [currentUser, setCurrentUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [users, setUsers] = useState([]);
  const [borrowings, setBorrowings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [borrowRequests, setBorrowRequests] = useState([]);
  const [chatContacts, setChatContacts] = useState([]);
  const [chatConversations, setChatConversations] = useState([]);
  const [stats, setStats] = useState({ books: 0, users: 0 });
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async (knownUser) => {
    const token = localStorage.getItem('library_token');
    const savedId = Number(localStorage.getItem(SESSION_USER_ID_KEY));
    const savedRole = localStorage.getItem(SESSION_ROLE_KEY);
    const who = knownUser || currentUser || (savedId ? { userId: savedId, role: savedRole || null } : null);
    const isStaff = who?.role === 'Librarian' || who?.role === 'Admin';

    // Public catalog data loads in parallel and must never block the
    // authenticated shell/chat if the free backend is cold-starting.
    const [booksResult, statsResult] = await Promise.allSettled([
      repository.getAllBooks(),
      repository.getStats ? repository.getStats() : Promise.resolve(null),
    ]);
    if (booksResult.status === 'fulfilled') setBooks(booksResult.value || []);
    const nextStats = statsResult.status === 'fulfilled' ? statsResult.value : null;
    if (nextStats) {
      setStats({ books: nextStats.books, users: nextStats.users });
    } else if (booksResult.status === 'fulfilled') {
      setStats((prev) => ({ ...prev, books: (booksResult.value || []).length }));
    }

    if (!token) {
      setUsers([]);
      setBorrowings([]);
      setNotifications([]);
      setReservations([]);
      setBorrowRequests([]);
      setChatContacts([]);
      setChatConversations([]);
      return;
    }

    try {
      if (isStaff) {
        const [usersResult, borrowingsResult, notResult, reservationsResult, requestsResult, contactsResult, conversationsResult] = await Promise.allSettled([
          repository.getAllUsers(),
          repository.getAllBorrowings(),
          repository.getNotifications ? repository.getNotifications() : Promise.resolve([]),
          repository.getReservations ? repository.getReservations() : Promise.resolve([]),
          repository.getBorrowRequests ? repository.getBorrowRequests() : Promise.resolve([]),
          repository.getChatContacts ? repository.getChatContacts() : Promise.resolve([]),
          repository.getChatConversations ? repository.getChatConversations() : Promise.resolve([]),
        ]);

        if (usersResult.status === 'fulfilled') {
          const nextUsers = usersResult.value || [];
          setUsers(nextUsers);
          setCurrentUser((prev) => {
            const base = knownUser || prev;
            const resolved = base ? (nextUsers.find((u) => u.userId === base.userId) ?? base) : prev;
            if (resolved?.role) localStorage.setItem(SESSION_ROLE_KEY, resolved.role);
            return resolved;
          });
        }
        if (borrowingsResult.status === 'fulfilled') setBorrowings(borrowingsResult.value || []);
        if (notResult.status === 'fulfilled') setNotifications(notResult.value || []);
        if (reservationsResult.status === 'fulfilled') setReservations(reservationsResult.value || []);
        if (requestsResult.status === 'fulfilled') setBorrowRequests(requestsResult.value || []);
        if (contactsResult.status === 'fulfilled') setChatContacts(contactsResult.value || []);
        if (conversationsResult.status === 'fulfilled') setChatConversations(conversationsResult.value || []);
      } else {
        const meId = who?.userId || savedId;
        const [borrowingsResult, notResult, reservationsResult, contactsResult, conversationsResult] = await Promise.allSettled([
          meId ? repository.getBorrowingsForUser(meId) : Promise.resolve([]),
          repository.getNotifications ? repository.getNotifications() : Promise.resolve([]),
          repository.getReservations ? repository.getReservations() : Promise.resolve([]),
          repository.getChatContacts ? repository.getChatContacts() : Promise.resolve([]),
          repository.getChatConversations ? repository.getChatConversations() : Promise.resolve([]),
        ]);

        if (borrowingsResult.status === 'fulfilled') setBorrowings(borrowingsResult.value || []);
        setUsers((prev) => (knownUser ? [knownUser] : prev));
        if (knownUser?.role) localStorage.setItem(SESSION_ROLE_KEY, knownUser.role);
        if (notResult.status === 'fulfilled') setNotifications(notResult.value || []);
        if (reservationsResult.status === 'fulfilled') setReservations(reservationsResult.value || []);
        if (contactsResult.status === 'fulfilled') setChatContacts(contactsResult.value || []);
        if (conversationsResult.status === 'fulfilled') setChatConversations(conversationsResult.value || []);
      }
    } catch {
      // Individual requests use allSettled; this is only a defensive boundary.
    }
  }, [repository, currentUser]);

  /** Lightweight chat refresh (contacts + conversation summaries/unread). One failing endpoint must not discard the other. */
  const refreshChat = useCallback(async () => {
    const [contactsResult, conversationsResult] = await Promise.allSettled([
      repository.getChatContacts ? repository.getChatContacts() : Promise.resolve([]),
      repository.getChatConversations ? repository.getChatConversations() : Promise.resolve([]),
    ]);
    if (contactsResult.status === 'fulfilled') setChatContacts(contactsResult.value || []);
    if (conversationsResult.status === 'fulfilled') setChatConversations(conversationsResult.value || []);
  }, [repository]);

  // Poll chat summaries while logged in so unread badges stay current.
  useEffect(() => {
    if (!currentUser) return undefined;
    const run = () => { if (!document.hidden) refreshChat(); };
    run();
    const t = setInterval(run, 15000);
    document.addEventListener('visibilitychange', run);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', run); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.userId, refreshChat]);

  useEffect(() => {
    installGlobalLogHandlers();
    let cancelled = false;
    (async () => {
      try {
        let me = null;
        const token = localStorage.getItem('library_token');
        if (token && repository.getMe) {
          try {
            me = await repository.getMe();
            if (!cancelled && me) {
              setCurrentUser(me);
              if (me.role) localStorage.setItem(SESSION_ROLE_KEY, me.role);
              appendLog('session', `Session restored for ${me.userName} (${me.role}) #${me.userId}`);
              logSessionContext(me);
            }
          } catch (e) {
            // Only clear session on explicit auth failure, not on network errors.
            if (e && (e.status === 401 || e.status === 403)) {
              appendLog('auth', `Session invalid (${e.status}) — signed out`);
              localStorage.removeItem('library_token');
              localStorage.removeItem(SESSION_USER_ID_KEY);
              localStorage.removeItem(SESSION_ROLE_KEY);
            } else {
              // keep token; fall back to stored session so refresh can still work
              const savedId = Number(localStorage.getItem(SESSION_USER_ID_KEY));
              const savedRole = localStorage.getItem(SESSION_ROLE_KEY);
              if (savedId > 0) me = { userId: savedId, role: savedRole || null };
            }
          }
        }
        if (!cancelled) {
          // The shell can render as soon as the session is known. List/chat
          // data then streams in without keeping the full-screen loader up.
          setInitialized(true);
          refresh(me).catch((refreshError) => {
            if (!cancelled) {
              setError(refreshError instanceof LibraryError ? refreshError.message : 'Could not load library data.');
            }
          });
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof LibraryError ? e.message : 'Could not restore the session.');
          setInitialized(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on mount. refresh/repository are stable refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = useCallback(async (action) => {
    setLoading(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e instanceof LibraryError ? e.message : 'Something went wrong. Please try again.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(
    async (email, password) => {
      const user = await run(() => repository.loginUser(email, password));
      if (!user) {
        setError((prev) => prev ?? 'Login failed. Check your email and password.');
        return false;
      }
      setCurrentUser(user);
      localStorage.setItem(SESSION_USER_ID_KEY, String(user.userId));
      if (user.role) localStorage.setItem(SESSION_ROLE_KEY, user.role);
      clearSessionLogs(user.userId);
      appendLog('auth', `Logged in as ${user.userName} (${user.role}) #${user.userId}`);
      logSessionContext(user);
      await refresh(user);
      return true;
    },
    [repository, refresh, run],
  );

  const register = useCallback(
    async (input, password) => {
      const result = await run(() => repository.registerUser(input, password));
      const id = typeof result === 'object' ? result?.id : result;
      const serverMessage = typeof result === 'object' ? result?.message : null;
      if (id === null || id === undefined) return 'Registration failed. Please try again.';
      if (id === -2) return serverMessage || 'An account with this email already exists. Try logging in.';
      if (id <= 0) return serverMessage || 'Registration failed. Please try again.';
      // After register we have a token; get own profile via /me.
      let me = null;
      try { me = await repository.getMe?.(); } catch { me = null; }
      const user = me ?? { userId: id, userName: input.userName, email: input.email, role: 'User' };
      setCurrentUser(user);
      localStorage.setItem(SESSION_USER_ID_KEY, String(id));
      if (user.role) localStorage.setItem(SESSION_ROLE_KEY, user.role);
      clearSessionLogs(user.userId);
      appendLog('auth', `Registered/logged in as ${user.userName} (${user.role}) #${user.userId}`);
      logSessionContext(user);
      await refresh(user);
      return serverMessage || `Registered successfully. Welcome, ${input.userName}!`;
    },
    [repository, refresh, run],
  );

  const logout = useCallback(() => {
    appendLog('auth', 'Logged out');
    clearSessionLogs();
    setCurrentUser(null);
    setUsers([]);
    setBorrowings([]);
    setNotifications([]);
    setReservations([]);
    setBorrowRequests([]);
    setChatContacts([]);
    setChatConversations([]);
    localStorage.removeItem(SESSION_USER_ID_KEY);
    localStorage.removeItem(SESSION_ROLE_KEY);
    if (repository.setToken) repository.setToken(null);
  }, [repository]);

  const changePassword = useCallback(
    async (oldPassword, newPassword) => {
      if (!currentUser) return 'You are not logged in.';
      const message = await run(() => repository.changePassword(currentUser.email, oldPassword, newPassword));
      appendLog('action', `Change password for ${currentUser.email} -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Could not change password.';
    },
    [currentUser, repository, refresh, run],
  );

  const updateProfileImage = useCallback(
    async (dataUrl) => {
      const message = await run(() => repository.updateProfileImage(dataUrl));
      appendLog('action', `Update profile photo (${Math.round((dataUrl?.length || 0) / 1024)} KB) -> ${message ?? 'failed'}`);
      // refresh own profile
      try { const me = await repository.getMe?.(); if (me) setCurrentUser(me); } catch {}
      await refresh();
      return message ?? 'Could not update profile photo.';
    },
    [repository, refresh, run],
  );

  const borrowBook = useCallback(
    async (bookId) => {
      if (!currentUser) return 'You are not logged in.';
      const message = await run(() => repository.borrowBook(bookId, currentUser.userId));
      appendLog('action', `Borrow book #${bookId} -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Borrow failed.';
    },
    [currentUser, repository, refresh, run],
  );

  const returnBook = useCallback(
    async (bookId) => {
      if (!currentUser) return 'You are not logged in.';
      const message = await run(() => repository.returnBook(bookId, currentUser.userId));
      appendLog('action', `Return book #${bookId} -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Return failed.';
    },
    [currentUser, repository, refresh, run],
  );

  const payFees = useCallback(
    async (userId, bookId, amount) => {
      const message = await run(() => repository.payFees(userId, bookId, amount));
      appendLog('action', `Pay fees user #${userId} book #${bookId} amount=${amount} -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Payment failed.';
    },
    [repository, refresh, run],
  );

  const addBook = useCallback(
    async (book) => {
      const message = await run(() => repository.addBook(book));
      appendLog('action', `Add book "${book?.bookName || ''}" -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Could not add the book.';
    },
    [repository, refresh, run],
  );

  const updateBook = useCallback(
    async (book) => {
      const message = await run(() => repository.updateBook(book));
      appendLog('action', `Update book #${book?.bookId} "${book?.bookName || ''}" -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Could not update the book.';
    },
    [repository, refresh, run],
  );

  const removeBook = useCallback(
    async (bookId) => {
      const message = await run(() => repository.removeBookById(bookId));
      appendLog('action', `Remove book #${bookId} -> ${message ?? 'failed'}`);
      await refresh();
      return message ?? 'Could not remove the book.';
    },
    [repository, refresh, run],
  );

  const fetchChatMessages = useCallback(async (peerId) => {
    try {
      return (await repository.getChatMessages(peerId)) ?? [];
    } catch {
      return [];
    }
  }, [repository]);

  const sendChatMessage = useCallback(async (receiverId, text) => {
    appendLog('chat', `Sent chat message to user #${receiverId} (${String(text || '').length} chars)`);
    const sent = await repository.sendChatMessage(receiverId, text);
    await refreshChat();
    return sent;
  }, [repository, refreshChat]);

  const shelfNoByBookName = useCallback(
    async (name) => {
      const shelf = (await run(() => repository.shelfNoByBookName(name))) ?? -1;
      appendLog('action', `Shelf lookup "${name}" -> shelf ${shelf}`);
      return shelf;
    },
    [repository, run],
  );

  const reserveBook = useCallback(async (bookId) => {
    const message = await run(() => repository.reserveBook(bookId));
    appendLog('action', `Reserve book #${bookId} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not reserve book.';
  }, [repository, refresh, run]);

  const cancelReservation = useCallback(async (id) => {
    const message = await run(() => repository.cancelReservation(id));
    appendLog('action', `Cancel reservation #${id} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not cancel reservation.';
  }, [repository, refresh, run]);

  const markNotificationRead = useCallback(async (id) => {
    const message = await run(() => repository.markNotificationRead(id));
    appendLog('action', `Mark notification #${id} read -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not update notification.';
  }, [repository, refresh, run]);

  const approveBorrowRequest = useCallback(async (id) => {
    const message = await run(() => repository.approveBorrowRequest(id));
    appendLog('action', `Approve borrow request #${id} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not approve request.';
  }, [repository, refresh, run]);

  const rejectBorrowRequest = useCallback(async (id) => {
    const message = await run(() => repository.rejectBorrowRequest(id));
    appendLog('action', `Reject borrow request #${id} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not reject request.';
  }, [repository, refresh, run]);

  const cancelBorrowRequest = useCallback(async (id) => {
    const message = await run(() => repository.cancelBorrowRequest(id));
    appendLog('action', `Cancel borrow request #${id} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not cancel request.';
  }, [repository, refresh, run]);

  const submitIssueReport = useCallback(async ({ userName, description }) => {
    appendLog('report', 'Issue report submitted');
    const message = await run(() => repository.submitIssueReport({
      userName,
      description,
      log: getSessionLogsText(),
    }));
    return message ?? 'Could not submit the report.';
  }, [repository, run]);

  const getIssueReports = useCallback(async () => {
    return (await run(() => repository.getIssueReports())) ?? [];
  }, [repository, run]);

  const getLibrarianRequests = useCallback(async () => {
    return (await run(() => repository.getLibrarianRequests())) ?? [];
  }, [repository, run]);

  const approveLibrarianRequest = useCallback(async (userId) => {
    const message = await run(() => repository.approveLibrarianRequest(userId));
    appendLog('action', `Approve librarian request user #${userId} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not approve request.';
  }, [repository, refresh, run]);

  const rejectLibrarianRequest = useCallback(async (userId) => {
    const message = await run(() => repository.rejectLibrarianRequest(userId));
    appendLog('action', `Reject librarian request user #${userId} -> ${message ?? 'failed'}`);
    await refresh();
    return message ?? 'Could not reject request.';
  }, [repository, refresh, run]);

  const resetDemoData = useCallback(async () => {
    await run(async () => {
      await repository.resetDemoData();
      setCurrentUser(null);
      await refresh();
    });
  }, [repository, refresh, run]);

  const value = useMemo(() => {
    const now = new Date();
    const mine = currentUser ? borrowings.filter((t) => t.userId === currentUser.userId) : [];
    const chatByPeer = {};
    for (const c of chatConversations) chatByPeer[c.peerId] = c;
    const chatUnread = chatConversations.reduce((sum, c) => sum + (c.unread || 0), 0);
    return {
      currentUser,
      books,
      users,
      borrowings,
      notifications,
      reservations,
      borrowRequests,
      chatContacts,
      chatConversations,
      chatByPeer,
      chatUnread,
      stats,
      loading,
      initialized,
      error,
      isApiMode: true,
      myBorrowings: mine,
      myPendingFees: mine.filter((t) => !t.isPaid).reduce((sum, t) => sum + liveFee(t, now), 0),
      bookById: (id) => books.find((b) => b.bookId === id),
      userById: (id) => users.find((u) => u.userId === id),
      myActiveLoanFor: (bookId) => mine.find((t) => t.bookId === bookId && !t.isReturned),
      login,
      register,
      logout,
      changePassword,
      updateProfileImage,
      borrowBook,
      returnBook,
      payFees,
      addBook,
      updateBook,
      removeBook,
      reserveBook,
      cancelReservation,
      markNotificationRead,
      approveBorrowRequest,
      rejectBorrowRequest,
      cancelBorrowRequest,
      submitIssueReport,
      getIssueReports,
      getLibrarianRequests,
      approveLibrarianRequest,
      rejectLibrarianRequest,
      shelfNoByBookName,
      refreshChat,
      fetchChatMessages,
      sendChatMessage,
      resetDemoData,
    };
  }, [
    currentUser, books, users, borrowings, notifications, reservations, borrowRequests, chatContacts, chatConversations, stats, loading, initialized, error,
    login, register, logout, changePassword, updateProfileImage, borrowBook, returnBook, payFees,
    addBook, updateBook, removeBook, reserveBook, cancelReservation, markNotificationRead,
    approveBorrowRequest, rejectBorrowRequest, cancelBorrowRequest, submitIssueReport, getIssueReports, getLibrarianRequests, approveLibrarianRequest, rejectLibrarianRequest, shelfNoByBookName, refreshChat, fetchChatMessages, sendChatMessage, resetDemoData,
  ]);

  return <AppContext value={value}>{children}</AppContext>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
