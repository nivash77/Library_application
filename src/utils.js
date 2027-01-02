import { config } from './config';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `5 Jan 2026` from an ISO string (null-safe). */
export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** `₹450` — the Java backend uses ₹ for fees and book amounts. */
export const formatMoney = (amount) => `₹${amount}`;

/** Whole days from today until due date (negative = overdue). Date-only compare. */
export function daysLeft(dueIso, now = new Date()) {
  const due = new Date(dueIso);
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((dueDay.getTime() - today.getTime()) / 86_400_000);
}

export function dueText(days) {
  if (days > 1) return `${days} days left`;
  if (days === 1) return 'Due tomorrow';
  if (days === 0) return 'Due today';
  if (days === -1) return '1 day overdue';
  return `${-days} days overdue`;
}

/**
 * Late fee if returned now — Java rule: ₹1 per late day, whole days only.
 * Mirrors (now - due) / 86400000 in BorrowingDAOImpl.returnBook.
 */
export function feeOn(loan, on = new Date()) {
  const due = new Date(loan.dueDate);
  if (on.getTime() <= due.getTime()) return loan.feesAmount;
  const daysLate = Math.floor((on.getTime() - due.getTime()) / 86_400_000);
  return Math.max(loan.feesAmount, daysLate * config.lateFeePerDay);
}

/** Live fee to display/pay for a loan (active loans accrue; returned are fixed). */
export const liveFee = (loan, now = new Date()) => {
  if (loan.isPaid) return 0;
  return loan.isReturned ? loan.feesAmount : feeOn(loan, now);
};

export const isOverdue = (loan, now = new Date()) =>
  !loan.isReturned && now.getTime() > new Date(loan.dueDate).getTime();

export const hasUnpaidFees = (loan, now = new Date()) => !loan.isPaid && liveFee(loan, now) > 0;

export function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const bookMonogram = (bookName) =>
  bookName.trim() ? bookName.trim()[0].toUpperCase() : '?';

/** Deterministic cover color per book id (generated covers, no images). */
const COVER_COLORS = ['#0f766e', '#1d4ed8', '#b45309', '#7c2d12', '#365314', '#5b21b6', '#0f3d3e', '#9d174d'];
export const coverColor = (bookId) => COVER_COLORS[Math.abs(bookId) % COVER_COLORS.length];

/** ISO date helper used by seed data and the mock repository. */
export function isoDaysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

// --- Validators: return an error string, or null when valid -----------------
export const validateRequired = (value, label = 'This field') =>
  value.trim() ? null : `${label} is required`;

export const validateEmail = (value) => {
  if (!value.trim()) return 'Email is required';
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim()) ? null : 'Enter a valid email address';
};

export const validatePassword = (value, minLength = 6) => {
  if (!value) return 'Password is required';
  return value.length >= minLength ? null : `Password must be at least ${minLength} characters`;
};

export const validatePositiveInt = (value, label = 'Number') => {
  if (!value.trim()) return `${label} is required`;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? null : 'Enter a valid whole number (0 or more)';
};

/** Tolerant number coercion for API JSON in either naming convention. */
export const num = (value) => {
  const n = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export const str = (value) => (value == null ? '' : String(value));

// --- Session logs (for Report an issue) ---------------------------------------
// Logs are scoped to the CURRENT user only: each account gets its own
// localStorage bucket (`library_session_logs_<userId>`) and every entry is
// stamped with that user id. A report therefore only ever attaches the
// logged-in user's own logs — never another user's, and never pre-login
// traffic (which lands in a throwaway anon bucket that is cleared on
// login). Buckets accumulate from login until logout, then are cleared.
// Network calls are logged by the API repository; global JS errors are
// captured by installGlobalLogHandlers().

const LOG_KEY_PREFIX = 'library_session_logs_';
const LOG_ANON_KEY = 'library_session_logs_anon';
const LOG_LEGACY_KEY = 'library_session_logs'; // pre-scoping key, cleaned up on sight
// Mirrors SESSION_USER_ID_KEY in repositories/libraryRepository.js (kept
// local to avoid a utils <-> repository import cycle).
const SESSION_USER_ID_KEY = 'library_session_user_id_v1';
const LOG_LIMIT = 200;

function currentLogUserId() {
  try {
    const id = Number(localStorage.getItem(SESSION_USER_ID_KEY));
    return Number.isFinite(id) && id > 0 ? String(id) : null;
  } catch {
    return null;
  }
}

function logStorageKey() {
  const uid = currentLogUserId();
  return uid ? LOG_KEY_PREFIX + uid : LOG_ANON_KEY;
}

export function appendLog(type, message, meta = {}) {
  try {
    const uid = currentLogUserId();
    const entry = {
      ts: new Date().toISOString(),
      type: String(type),
      msg: String(message),
      uid: uid || 'anon',
      page: typeof window !== 'undefined' ? window.location.pathname : '',
    };
    if (meta && Object.keys(meta).length > 0) entry.meta = meta;
    const key = logStorageKey();
    let entries = [];
    try { entries = JSON.parse(localStorage.getItem(key) || '[]'); } catch { entries = []; }
    if (!Array.isArray(entries)) entries = [];
    entries.push(entry);
    if (entries.length > LOG_LIMIT) entries = entries.slice(entries.length - LOG_LIMIT);
    localStorage.setItem(key, JSON.stringify(entries));
    localStorage.removeItem(LOG_LEGACY_KEY);
  } catch { /* storage unavailable — logging must never break the app */ }
}

export function getSessionLogs() {
  try {
    const uid = currentLogUserId();
    if (!uid) return [];
    const parsed = JSON.parse(localStorage.getItem(LOG_KEY_PREFIX + uid) || '[]');
    if (!Array.isArray(parsed)) return [];
    // Belt and braces: only ever return entries belonging to this user.
    return parsed.filter((e) => !e.uid || e.uid === uid);
  } catch {
    return [];
  }
}

export function getSessionLogsText() {
  const entries = getSessionLogs();
  if (entries.length === 0) return '(no logs captured in this session)';
  const header = `=== Session log for user #${currentLogUserId() || '?'} === generated ${new Date().toISOString()} (${entries.length} entries)`;
  const lines = entries.map((e) => {
    const metaStr = e.meta
      ? Object.entries(e.meta)
          .filter(([, v]) => v !== '' && v != null)
          .map(([k, v]) => `${k}=${v}`)
          .join(' ')
      : '';
    const pageStr = e.page ? ` page=${e.page}` : '';
    return `${e.ts} [${e.type}]${pageStr} ${e.msg}${metaStr ? ` (${metaStr})` : ''}`;
  });
  let text = [header, ...lines].join('\n');
  // Backend accepts up to 20000 chars — drop oldest lines until it fits.
  while (text.length > 19000 && lines.length > 1) {
    lines.shift();
    text = [header, '... (older entries omitted)', ...lines].join('\n');
  }
  return text;
}

/** One rich context entry (device/browser/session) per login. */
export function logSessionContext(user) {
  try {
    appendLog('session', `Logged-in user: ${user?.userName || ''} (${user?.role || ''}) #${user?.userId || ''}`, {
      ua: typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 120) : '',
      lang: typeof navigator !== 'undefined' ? navigator.language : '',
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: typeof window !== 'undefined' && window.screen ? `${window.screen.width}x${window.screen.height}` : '',
      viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
      online: typeof navigator !== 'undefined' && navigator.onLine ? 'yes' : 'no',
    });
  } catch { /* ignore */ }
}

export function clearSessionLogs(userId) {
  try {
    const uid = userId ? String(userId) : currentLogUserId();
    if (uid) localStorage.removeItem(LOG_KEY_PREFIX + uid);
    localStorage.removeItem(LOG_ANON_KEY);
    localStorage.removeItem(LOG_LEGACY_KEY);
  } catch { /* ignore */ }
}

export function installGlobalLogHandlers() {
  if (typeof window === 'undefined' || window.__libraryLogHandlersInstalled) return;
  window.__libraryLogHandlersInstalled = true;
  const stackOf = (err) => (err?.stack ? String(err.stack).split('\n').slice(0, 3).join(' | ').slice(0, 500) : '');
  window.addEventListener('error', (e) => {
    appendLog('error', e.message || 'Uncaught error', {
      source: e.filename || '',
      line: e.lineno || 0,
      stack: stackOf(e.error),
    });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason;
    appendLog('error', reason?.message || String(reason || 'Unhandled promise rejection'), { stack: stackOf(reason) });
  });
  // Also capture console.error output (React warnings, vendor errors).
  const origConsoleError = console.error.bind(console);
  console.error = (...args) => {
    try {
      const text = args
        .map((a) => (a instanceof Error ? `${a.message} ${stackOf(a)}` : String(a)))
        .join(' ')
        .slice(0, 500);
      if (text) appendLog('console-error', text);
    } catch { /* ignore */ }
    origConsoleError(...args);
  };
}
