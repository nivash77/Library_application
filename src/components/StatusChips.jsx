import { AlertTriangle, BookOpen, CheckCircle2, Clock, IndianRupee, User, UserCog, XCircle } from 'lucide-react';

import { bookCanBorrow } from '../types';
import { daysLeft, dueText, formatMoney, hasUnpaidFees, isOverdue } from '../utils';

const chip = (tone, label, Icon) => (
  <span className={`chip chip--${tone}`}>
    <Icon size={13} /> {label}
  </span>
);

export function AvailabilityChip({ book }) {
  return bookCanBorrow(book)
    ? chip('green', 'Available', CheckCircle2)
    : chip('red', 'Out of stock', XCircle);
}

export function BorrowingChip({ loan }) {
  const now = new Date();
  if (!loan.isReturned) {
    return isOverdue(loan, now)
      ? chip('red', `Overdue · ${dueText(daysLeft(loan.dueDate, now))}`, AlertTriangle)
      : chip('blue', dueText(daysLeft(loan.dueDate, now)), Clock);
  }
  if (hasUnpaidFees(loan, now)) {
    return chip('amber', `Returned · ${formatMoney(loan.feesAmount)} unpaid`, IndianRupee);
  }
  return chip('green', 'Returned', CheckCircle2);
}

export function RoleChip({ role }) {
  if (role === 'Admin') return chip('teal', 'Admin', UserCog);
  return role === 'Librarian'
    ? chip('teal', 'Librarian', UserCog)
    : chip('indigo', 'Member', User);
}

export function MiniChip({ label }) {
  return (
    <span className="chip chip--neutral">
      <BookOpen size={13} /> {label}
    </span>
  );
}
