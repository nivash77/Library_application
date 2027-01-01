/**
 * Repository contract between the UI and any data source — mirrors the Java
 * DAO layer one-to-one (Java has interfaces; in plain JavaScript the contract
 * is this documented method list, implemented by both repository classes):
 *
 * | Java (existing backend)           | Here                          |
 * |-----------------------------------|-------------------------------|
 * | BookDAO.addBook / getAllBooks...  | addBook / getAllBooks...      |
 * | UserDAO.loginUser / registerUser  | loginUser / registerUser      |
 * | BorrowingDAO.borrowBook / payFees | borrowBook / payFees          |
 * | UserDAO.getSelfNoByBookName       | shelfNoByBookName             |
 *
 * Methods (all async):
 *   getAllBooks()                       -> Book[]
 *   getBookById(bookId)                 -> Book | null
 *   addBook(bookWithoutId)              -> message string
 *   updateBook(bookWithId)              -> message string
 *   removeBookById(bookId)              -> message string
 *   getAllUsers()                       -> AppUser[]
 *   loginUser(email, password)          -> AppUser | null
 *   registerUser({userName,email,role}, password)
 *                                       -> new id (>0), -2 duplicate email, -1 failure (Java convention)
 *   changePassword(email, oldPw, newPw) -> message string
 *   shelfNoByBookName(bookName)         -> number (-1 if not found)
 *   getAllBorrowings()                  -> Borrowing[]
 *   getBorrowingsForUser(userId)        -> Borrowing[]
 *   getActiveBorrowing(userId, bookId)  -> Borrowing | null
 *   borrowBook(bookId, userId)          -> message string
 *   returnBook(bookId, userId)          -> message string
 *   payFees(userId, bookId, amount)     -> message string
 *   resetDemoData()                     -> void (removed with static data; throws)
 *
 * Implementation: ApiLibraryRepository (HTTP JSON, docs/BACKEND_API.md
 * contract) — the only data source; there is no static/mock data anymore.
 * Shapes are documented in src/types.js.
 */

/** Shown to the user (toast) when something goes wrong. */
export class LibraryError extends Error {
  constructor(message) {
    super(message);
    this.name = 'LibraryError';
  }
}

export const SESSION_USER_ID_KEY = 'library_session_user_id_v1';
export const SESSION_ROLE_KEY = 'library_session_role_v1';
