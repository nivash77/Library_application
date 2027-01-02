import { roleFromString } from '../types';
import { appendLog, num, str } from '../utils';
import { LibraryError } from './libraryRepository';

/**
 * HTTP implementation of the repository contract (see libraryRepository.js) —
 * speaks the JSON contract in docs/BACKEND_API.md. The Java backend is a
 * console app backed by MongoDB (no HTTP server yet), so this becomes useful
 * once that API exists. Until then the app runs in demo mode (default).
 *
 * Enable with .env.local:  VITE_USE_API=true, VITE_API_BASE_URL=http://localhost:8080
 */

// Tolerate both clean JSON names and raw Java/Mongo column names.
const parseBook = (j) => {
  const total = num(j.totalBook ?? j.total_book);
  return {
    bookId: num(j.bookId ?? j.book_id),
    bookName: str(j.bookName ?? j.bookname ?? j.name),
    author: str(j.author),
    available: Boolean(j.available ?? j.Available ?? total > 0),
    totalBook: total,
    publisherId: num(j.publisherId ?? j.publizerId ?? j.publisher_id),
    amount: num(j.amount ?? j.price),
    domainId: num(j.domainId ?? j.domain_id),
    shelfNo: num(j.shelfNo ?? j.selfNo ?? j.shelf_no),
    isbn: str(j.isbn ?? ''),
    description: str(j.description ?? ''),
    coverImage: str(j.coverImage ?? j.cover_image ?? ''),
    category: str(j.category ?? ''),
    language: str(j.language ?? ''),
    publicationYear: j.publicationYear ?? j.publication_year ?? null,
  };
};

const parseUser = (j) => ({
  userId: num(j.userId ?? j.user_id),
  userName: str(j.userName ?? j.username ?? j.user_name),
  email: str(j.email),
  role: roleFromString(j.role),
  librarianRequestStatus: str(j.librarianRequestStatus ?? j.librarian_request_status ?? 'none'),
  accountStatus: str(j.accountStatus ?? j.account_status ?? 'active'),
  profileImage: str(j.profileImage ?? j.profile_image ?? ''),
});

const parseBorrowing = (j) => ({
  transactionId: num(j.transactionId ?? j.transaction_id),
  userId: num(j.userId ?? j.user_id),
  bookId: num(j.bookId ?? j.book_id),
  issueDate: str(j.issueDate ?? j.issuedDate ?? j.issued_date),
  dueDate: str(j.dueDate ?? j.returnDate ?? j.return_date),
  actualReturnDate: j.actualReturnDate ?? j.returned_date ?? null,
  isReturned: Boolean(j.isReturned ?? j.is_returned),
  feesAmount: num(j.feesAmount ?? j.fees_amount),
  isPaid: Boolean(j.isPaid ?? j.is_paid),
  borrowingStatus: str(j.borrowingStatus ?? (j.isReturned ? 'RETURNED' : 'ACTIVE')),
  paymentDate: j.paymentDate ?? null,
  paymentReference: str(j.paymentReference ?? ''),
});

const parseChatMessage = (j) => ({
  messageId: num(j.messageId),
  senderId: num(j.senderId),
  receiverId: num(j.receiverId),
  senderName: str(j.senderName),
  receiverName: str(j.receiverName),
  body: str(j.body ?? j.message),
  read: Boolean(j.read),
  createdAt: str(j.createdAt),
});

export class ApiLibraryRepository {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  url(path) {
    const base = this.baseUrl.endsWith('/') ? this.baseUrl.slice(0, -1) : this.baseUrl;
    return `${base}${path}`;
  }

  get token() {
    return localStorage.getItem('library_token') || '';
  }
  setToken(token) {
    if (token) localStorage.setItem('library_token', token);
    else localStorage.removeItem('library_token');
  }

  async request(path, init) {
    let response;
    const method = (init?.method || 'GET').toUpperCase();
    const startedAt = Date.now();
    const reqBytes = init?.body ? new Blob([init.body]).size : 0;
    const auth = this.token ? { Authorization: `Bearer ${this.token}` } : {};
    const timeoutMs = method === 'GET' ? 30_000 : 15_000;
    const maxAttempts = method === 'GET' ? 2 : 1;
    const headers = { Accept: 'application/json', ...auth, ...(init?.headers ?? {}) };
    // A JSON content type is only needed for requests with a body. Setting it
    // on every GET makes CORS preflight behavior less cache-friendly.
    if (init?.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    let lastErr;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        response = await fetch(this.url(path), {
          ...init,
          headers,
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (method === 'GET' && [502, 503, 504].includes(response.status) && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 600 * attempt));
          continue;
        }
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 600 * attempt));
          continue;
        }
      }
    }
    if (lastErr || !response) {
      appendLog('network-error', `${method} ${path} -> FAILED (${Date.now() - startedAt}ms): ${lastErr?.name || 'network error'}`, {
        ms: Date.now() - startedAt,
        reqBytes,
      });
      throw new LibraryError(
        `Cannot reach the backend at ${this.baseUrl}. It may be starting up (cold start). Please wait a moment and try again.`,
      );
    }
    const durationMs = Date.now() - startedAt;
    // Capture the response text (for the report log) before parsing it.
    const responseText = await response.clone().text().catch(() => '');
    let body = null;
    try { body = responseText ? JSON.parse(responseText) : null; } catch { body = null; }
    const netMeta = { status: response.status, ms: durationMs };
    if (reqBytes > 0) netMeta.reqBytes = reqBytes;
    if (responseText) netMeta.resBytes = responseText.length;
    if (responseText) {
      // Response snippet for the log — truncated, whitespace-collapsed, and
      // with tokens redacted so credentials never land in a report.
      let snippet = responseText.replace(/\s+/g, ' ').trim();
      snippet = snippet.replace(/"token"\s*:\s*"[^"]*"/g, '"token":"***"');
      if (path.includes('/api/auth/login') || path.includes('/api/auth/register')) {
        snippet = '(auth response hidden)';
      } else if (snippet.length > 300) {
        snippet = `${snippet.slice(0, 300)}...`;
      }
      if (snippet) netMeta.res = snippet;
    }
    appendLog('network', `${method} ${path} -> ${response.status} (${durationMs}ms)`, netMeta);
    if (!response.ok) {
      const serverMessage = body && !Array.isArray(body) && typeof body.message === 'string' ? body.message : '';
      appendLog('http-error', `${method} ${path} -> ${response.status}${serverMessage ? `: ${serverMessage}` : ''}`, { status: response.status });
      const message =
        body && !Array.isArray(body) && typeof body.message === 'string'
          ? body.message
          : `Request failed (${response.status}).`;
      const err = new LibraryError(message);
      err.status = response.status;
      throw err;
    }
    return body;
  }

  asList(body, parse) {
    const rows = Array.isArray(body) ? body : body?.data;
    if (!Array.isArray(rows)) return [];
    return rows.filter((r) => typeof r === 'object' && r !== null).map(parse);
  }

  messageOf(body, fallback) {
    if (body && typeof body === 'object' && 'message' in body) return String(body.message);
    return fallback;
  }

  // ---- Books ---------------------------------------------------------------
  async getStats() {
    const body = await this.request('/api/stats');
    return { books: num(body?.books), users: num(body?.users) };
  }

  async getAllBooks() {
    return this.asList(await this.request('/api/books'), parseBook);
  }

  async getBookById(bookId) {
    const body = await this.request(`/api/books/${bookId}`);
    return body ? parseBook(body) : null;
  }

  async addBook(book) {
    const body = await this.request('/api/books', { method: 'POST', body: JSON.stringify(book) });
    return this.messageOf(body, 'Book added successfully.');
  }

  async updateBook(book) {
    const body = await this.request(`/api/books/${book.bookId}`, { method: 'PUT', body: JSON.stringify(book) });
    return this.messageOf(body, 'Book updated successfully.');
  }

  async removeBookById(bookId) {
    const body = await this.request(`/api/books/${bookId}`, { method: 'DELETE' });
    return this.messageOf(body, 'Book removed successfully.');
  }

  // ---- Users ---------------------------------------------------------------
  async getAllUsers() {
    return this.asList(await this.request('/api/users'), parseUser);
  }

  async loginUser(email, password) {
    const body = await this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    if (body?.token) this.setToken(body.token);
    const user = body?.user ? body.user : body;
    return user ? parseUser(user) : null;
  }

  async registerUser(input, password) {
    const body = await this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...input, password }),
    });
    if (body?.token) this.setToken(body.token);
    return { id: num(body?.userId ?? body?.user_id) || -1, message: str(body?.message) };
  }

  async getMe() {
    const body = await this.request('/api/auth/me');
    return body ? parseUser(body.user ?? body) : null;
  }

  async updateProfileImage(profileImage) {
    return this.messageOf(await this.request('/api/users/me/profile', { method: 'PUT', body: JSON.stringify({ profileImage }) }), 'Profile photo updated.');
  }

  async changePassword(email, oldPassword, newPassword) {
    const body = await this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), oldPassword, newPassword }),
    });
    return this.messageOf(body, 'Password changed successfully.');
  }

  async shelfNoByBookName(bookName) {
    const query = new URLSearchParams({ name: bookName.trim() }).toString();
    const body = await this.request(`/api/books/shelf?${query}`);
    const shelf = num(body?.shelfNo ?? body?.selfNo ?? -1);
    return shelf === 0 ? -1 : shelf;
  }

  // ---- Borrowing -------------------------------------------------------------
  async getAllBorrowings() {
    return this.asList(await this.request('/api/borrowings'), parseBorrowing);
  }

  async getBorrowingsForUser(userId) {
    return this.asList(await this.request(`/api/borrowings?userId=${userId}`), parseBorrowing);
  }

  async getActiveBorrowing(userId, bookId) {
    const mine = await this.getBorrowingsForUser(userId);
    return mine.find((t) => t.bookId === bookId && !t.isReturned) ?? null;
  }

  async borrowBook(bookId, userId) {
    const body = await this.request('/api/borrowings/borrow', {
      method: 'POST',
      body: JSON.stringify({ bookId, userId }),
    });
    return this.messageOf(body, 'Borrow request sent.');
  }

  async getBorrowRequests() {
    return this.asList(await this.request('/api/borrow-requests'), (j) => ({
      requestId: num(j.requestId),
      userId: num(j.userId),
      bookId: num(j.bookId),
      status: str(j.status),
      requestedAt: str(j.requestedAt),
      expiresAt: str(j.expiresAt),
      resolvedAt: j.resolvedAt ?? null,
      resolvedBy: num(j.resolvedBy),
      note: str(j.note),
    }));
  }
  async approveBorrowRequest(requestId) {
    return this.messageOf(await this.request(`/api/borrow-requests/${requestId}/approve`, { method: 'POST', body: '{}' }), 'Approved.');
  }
  async rejectBorrowRequest(requestId) {
    return this.messageOf(await this.request(`/api/borrow-requests/${requestId}/reject`, { method: 'POST', body: '{}' }), 'Rejected.');
  }
  async cancelBorrowRequest(requestId) {
    return this.messageOf(await this.request(`/api/borrow-requests/${requestId}/cancel`, { method: 'POST', body: '{}' }), 'Cancelled.');
  }

  async returnBook(bookId, userId) {
    const body = await this.request('/api/borrowings/return', {
      method: 'POST',
      body: JSON.stringify({ bookId, userId }),
    });
    return this.messageOf(body, 'Book returned successfully!');
  }

  async payFees(userId, bookId, amount) {
    const body = await this.request('/api/borrowings/pay-fees', {
      method: 'POST',
      body: JSON.stringify({ userId, bookId, amount }),
    });
    return this.messageOf(body, 'Payment successful!');
  }

  // ---- Notifications ----------------------------------------------------------
  async getNotifications() {
    return this.asList(await this.request('/api/notifications'), (j) => ({
      notificationId: num(j.notificationId),
      userId: num(j.userId),
      type: str(j.type),
      message: str(j.message),
      read: Boolean(j.read),
      createdAt: str(j.createdAt),
    }));
  }
  async markNotificationRead(id) {
    return this.messageOf(await this.request(`/api/notifications/${id}/read`, { method: 'POST', body: '{}' }), 'Marked as read.');
  }

  // ---- Reservations -----------------------------------------------------------
  async getReservations() {
    return this.asList(await this.request('/api/reservations'), (j) => ({
      reservationId: num(j.reservationId),
      userId: num(j.userId),
      bookId: num(j.bookId),
      status: str(j.status),
      queuePosition: num(j.queuePosition),
      createdAt: str(j.createdAt),
    }));
  }
  async reserveBook(bookId) {
    const body = await this.request('/api/reservations', { method: 'POST', body: JSON.stringify({ bookId }) });
    return this.messageOf(body, 'Reservation placed.');
  }
  async cancelReservation(reservationId) {
    return this.messageOf(await this.request(`/api/reservations/${reservationId}`, { method: 'DELETE' }), 'Reservation cancelled.');
  }

  async getLibrarianRequests() {
    return this.asList(await this.request('/api/admin/librarian-requests'), (j) => ({
      userId: num(j.userId),
      userName: str(j.userName),
      email: str(j.email),
      role: str(j.role),
      librarianRequestStatus: str(j.librarianRequestStatus),
      accountStatus: str(j.accountStatus),
    }));
  }
  async approveLibrarianRequest(userId) {
    return this.messageOf(await this.request(`/api/admin/librarian-requests/${userId}/approve`, { method: 'POST', body: '{}' }), 'Approved.');
  }
  async rejectLibrarianRequest(userId) {
    return this.messageOf(await this.request(`/api/admin/librarian-requests/${userId}/reject`, { method: 'POST', body: '{}' }), 'Rejected.');
  }

  // ---- Chat ---------------------------------------------------------------------
  async getChatContacts() {
    return this.asList(await this.request('/api/chat/contacts'), parseUser);
  }

  async getChatConversations() {
    return this.asList(await this.request('/api/chat/conversations'), (j) => ({
      peerId: num(j.peerId),
      unread: num(j.unread),
      lastAt: str(j.lastAt),
      lastMessage: j.lastMessage ? parseChatMessage(j.lastMessage) : null,
    }));
  }

  async getChatMessages(peerId) {
    return this.asList(await this.request(`/api/chat/messages?peerId=${peerId}`), parseChatMessage);
  }

  async sendChatMessage(receiverId, body) {
    const response = await this.request('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ receiverId, body }),
    });
    return response ? parseChatMessage(response) : null;
  }

  // ---- Issue reports -----------------------------------------------------------
  async submitIssueReport({ userName, description, log }) {
    const body = await this.request('/api/issues', {
      method: 'POST',
      body: JSON.stringify({ userName, description, log }),
    });
    return this.messageOf(body, 'Issue report submitted. Thank you.');
  }

  async getIssueReports() {
    return this.asList(await this.request('/api/issues'), (j) => ({
      reportId: num(j.reportId),
      userId: num(j.userId),
      userName: str(j.userName),
      role: str(j.role),
      description: str(j.description),
      log: str(j.log),
      createdAt: str(j.createdAt),
    }));
  }

  async resetDemoData() {
    throw new LibraryError('Reset demo data only works in demo mode (VITE_USE_API=false).');
  }
}
