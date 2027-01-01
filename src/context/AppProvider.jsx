import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { createRepository, LibraryError, SESSION_ROLE_KEY, SESSION_USER_ID_KEY } from '../repositories';
import { liveFee } from '../utils';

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
  const [stats, setStats] = useState({ books: 0, users: 0 });
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async (knownUser) => {
    const nextBooks = await repository.getAllBooks();
    setBooks(nextBooks);
    try {
      const s = await repository.getStats?.();
      if (s) setStats({ books: s.books, users: s.users });
      else setStats({ books: nextBooks.length, users: 0 });
    } catch {
      setStats({ books: nextBooks.length, users: 0 });
    }

    const token = localStorage.getItem('library_token');
    const savedId = Number(localStorage.getItem(SESSION_USER_ID_KEY));
    const savedRole = localStorage.getItem(SESSION_ROLE_KEY);
    const who = knownUser || currentUser || (savedId ? { userId: savedId, role: savedRole || null } : null);
    if (token) {
      try {
        const isLibrarian = who?.role === 'Librarian' || who?.role === 'Admin';
        if (isLibrarian) {
          const [nextUsers, nextBorrowings] = await Promise.all([
            repository.getAllUsers(),
            repository.getAllBorrowings(),
          ]);
          setUsers(nextUsers);
          setBorrowings(nextBorrowings);
          setCurrentUser((prev) => {
            const base = knownUser || prev;
            const resolved = base ? (nextUsers.find((u) => u.userId === base.userId) ?? base) : prev;
            if (resolved?.role) localStorage.setItem(SESSION_ROLE_KEY, resolved.role);
            return resolved;
          });
        } else {
          const meId = who?.userId || savedId;
          if (meId) {
            const mine = await repository.getBorrowingsForUser(meId).catch(() => []);
            setBorrowings(mine);
          }
          setUsers((prev) => (knownUser ? [knownUser] : prev.length ? prev : []));
          if (knownUser?.role) localStorage.setItem(SESSION_ROLE_KEY, knownUser.role);
        }
        try { setNotifications(await repository.getNotifications?.() ?? []); } catch { /* ignore */ }
        try { setReservations(await repository.getReservations?.() ?? []); } catch { /* ignore */ }
        try { setBorrowRequests(await repository.getBorrowRequests?.() ?? []); } catch { /* ignore */ }
      } catch {
        // ignore protected fetch errors (e.g. not logged in yet)
      }
    } else {
      setUsers([]);
      setBorrowings([]);
      setNotifications([]);
      setReservations([]);
      setBorrowRequests([]);
    }
  }, [repository, currentUser]);

  useEffect(() => {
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
            }
          } catch (e) {
            // Only clear session on explicit auth failure, not on network errors.
            if (e && (e.status === 401 || e.status === 403)) {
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
        await refresh(me);
      } catch (e) {
        if (!cancelled) setError(e instanceof LibraryError ? e.message : 'Could not load library data.');
      } finally {
        if (!cancelled) setInitialized(true);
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
      await refresh(user);
      return serverMessage || `Registered successfully. Welcome, ${input.userName}!`;
    },
    [repository, refresh, run],
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setUsers([]);
    setBorrowings([]);
    setNotifications([]);
    setReservations([]);
    setBorrowRequests([]);
    localStorage.removeItem(SESSION_USER_ID_KEY);
    localStorage.removeItem(SESSION_ROLE_KEY);
    if (repository.setToken) repository.setToken(null);
  }, [repository]);

  const changePassword = useCallback(
    async (oldPassword, newPassword) => {
      if (!currentUser) return 'You are not logged in.';
      const message = await run(() => repository.changePassword(currentUser.email, oldPassword, newPassword));
      await refresh();
      return message ?? 'Could not change password.';
    },
    [currentUser, repository, refresh, run],
  );

  const updateProfileImage = useCallback(
    async (dataUrl) => {
      const message = await run(() => repository.updateProfileImage(dataUrl));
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
      await refresh();
      return message ?? 'Borrow failed.';
    },
    [currentUser, repository, refresh, run],
  );

  const returnBook = useCallback(
    async (bookId) => {
      if (!currentUser) return 'You are not logged in.';
      const message = await run(() => repository.returnBook(bookId, currentUser.userId));
      await refresh();
      return message ?? 'Return failed.';
    },
    [currentUser, repository, refresh, run],
  );

  const payFees = useCallback(
    async (userId, bookId, amount) => {
      const message = await run(() => repository.payFees(userId, bookId, amount));
      await refresh();
      return message ?? 'Payment failed.';
    },
    [repository, refresh, run],
  );

  const addBook = useCallback(
    async (book) => {
      const message = await run(() => repository.addBook(book));
      await refresh();
      return message ?? 'Could not add the book.';
    },
    [repository, refresh, run],
  );

  const updateBook = useCallback(
    async (book) => {
      const message = await run(() => repository.updateBook(book));
      await refresh();
      return message ?? 'Could not update the book.';
    },
    [repository, refresh, run],
  );

  const removeBook = useCallback(
    async (bookId) => {
      const message = await run(() => repository.removeBookById(bookId));
      await refresh();
      return message ?? 'Could not remove the book.';
    },
    [repository, refresh, run],
  );

  const shelfNoByBookName = useCallback(
    async (name) => (await run(() => repository.shelfNoByBookName(name))) ?? -1,
    [repository, run],
  );

  const reserveBook = useCallback(async (bookId) => {
    const message = await run(() => repository.reserveBook(bookId));
    await refresh();
    return message ?? 'Could not reserve book.';
  }, [repository, refresh, run]);

  const cancelReservation = useCallback(async (id) => {
    const message = await run(() => repository.cancelReservation(id));
    await refresh();
    return message ?? 'Could not cancel reservation.';
  }, [repository, refresh, run]);

  const markNotificationRead = useCallback(async (id) => {
    const message = await run(() => repository.markNotificationRead(id));
    await refresh();
    return message ?? 'Could not update notification.';
  }, [repository, refresh, run]);

  const approveBorrowRequest = useCallback(async (id) => {
    const message = await run(() => repository.approveBorrowRequest(id));
    await refresh();
    return message ?? 'Could not approve request.';
  }, [repository, refresh, run]);

  const rejectBorrowRequest = useCallback(async (id) => {
    const message = await run(() => repository.rejectBorrowRequest(id));
    await refresh();
    return message ?? 'Could not reject request.';
  }, [repository, refresh, run]);

  const cancelBorrowRequest = useCallback(async (id) => {
    const message = await run(() => repository.cancelBorrowRequest(id));
    await refresh();
    return message ?? 'Could not cancel request.';
  }, [repository, refresh, run]);

  const getLibrarianRequests = useCallback(async () => {
    return (await run(() => repository.getLibrarianRequests())) ?? [];
  }, [repository, run]);

  const approveLibrarianRequest = useCallback(async (userId) => {
    const message = await run(() => repository.approveLibrarianRequest(userId));
    await refresh();
    return message ?? 'Could not approve request.';
  }, [repository, refresh, run]);

  const rejectLibrarianRequest = useCallback(async (userId) => {
    const message = await run(() => repository.rejectLibrarianRequest(userId));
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
    return {
      currentUser,
      books,
      users,
      borrowings,
      notifications,
      reservations,
      borrowRequests,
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
      getLibrarianRequests,
      approveLibrarianRequest,
      rejectLibrarianRequest,
      shelfNoByBookName,
      resetDemoData,
    };
  }, [
    currentUser, books, users, borrowings, notifications, reservations, borrowRequests, stats, loading, initialized, error,
    login, register, logout, changePassword, updateProfileImage, borrowBook, returnBook, payFees,
    addBook, updateBook, removeBook, reserveBook, cancelReservation, markNotificationRead,
    approveBorrowRequest, rejectBorrowRequest, cancelBorrowRequest, getLibrarianRequests, approveLibrarianRequest, rejectLibrarianRequest, shelfNoByBookName, resetDemoData,
  ]);

  return <AppContext value={value}>{children}</AppContext>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
