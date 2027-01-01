/**
 * Domain shapes (documented as JSDoc) mirroring the Java backend models in
 * LibraryManagement/LibraryManagement/src/Model/:
 *
 * Book:
 *   { bookId, bookName, author, available, totalBook (copies on shelf),
 *     publisherId (Java: publizerId, spelling fixed here), amount (price ₹),
 *     domainId, shelfNo (Java: Domains.selfNo via SQL JOIN) }
 *
 * AppUser:
 *   { userId, userName, email, role, password? }
 *   role is exactly 'User' or 'Librarian'. Password exists only for demo mode.
 *   (Java quirk avoided: NormalUser passes "Librarian" to super() and
 *    Librarian passes "User", while their getRole() overrides return the
 *    opposite — the frontend uses the clean values stored in users.role.)
 *
 * Borrowing (mirrors Model.BorrowingTransaction):
 *   { transactionId, userId, bookId, issueDate, dueDate, actualReturnDate,
 *     isReturned, feesAmount (₹), isPaid }
 *   - dueDate          = Java `returnDate` on an active loan (the deadline)
 *   - actualReturnDate = when the book really came back (null while borrowed)
 *   Dates are ISO strings.
 *
 * ChatMessage (Mongo `chat_messages`):
 *   { messageId, senderId, receiverId, senderName, receiverName, body,
 *     read, createdAt }
 *   Rules: staff (Librarian/Admin) may chat with anyone; members may chat
 *   only with staff. The UI groups contacts into "Librarians & Admins"
 *   and "Members" for staff, and shows only the library team to members.
 */

/** A book can be borrowed only while copies remain (Java: isAvailable(count)). */
export const bookCanBorrow = (book) => book.totalBook > 0 && book.available;

export const roleFromString = (value) => {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (v === 'admin') return 'Admin';
  if (v === 'librarian') return 'Librarian';
  return 'User';
};
