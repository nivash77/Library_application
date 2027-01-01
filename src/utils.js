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
export const liveFee = (loan, now = new Date()) =>
  loan.isReturned ? loan.feesAmount : feeOn(loan, now);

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
