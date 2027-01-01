# Connecting the Java Backend — API Contract & Bridge Guide

## Why a bridge is needed

The existing backend (`M:\Project\LibraryManagement`) is a **console app**:
`Main` → `View` (Scanner menus) → `LibraryController` → DAOs → JDBC → MySQL.
It has no HTTP server, and a browser-based React app **cannot** open JDBC
connections — browsers only speak HTTP(S) + JSON (and only same-origin or
CORS-approved origins).

So the integration path is:

```
React frontend ──HTTP/JSON──▶ Java HTTP API (new, thin) ──existing DAOs──▶ MySQL
   (this folder)              (to be added to backend)    BookDAO/UserDAO/...
```

**Status: implemented.** `api.ApiServer` (JDK HttpServer in the backend,
`LibraryManagement/LibraryManagement/src/api/`) serves exactly this contract
with CORS, delegating writes to the MongoDB DAOs; the React frontend has no
static/demo data anymore and reads everything through it (Docker Compose
runs MongoDB + this API on port 8080). The console app (`Main.Main`) remains
available for direct terminal use.

> **Database update:** the Java backend's storage has since migrated from
> MySQL/JDBC to **MongoDB** (`MongoConnect` + `.env` `MONGODB_URI`;
> collections `books`, `users`, `borrowed_books` in database `library_db`).
> The HTTP/JSON contract below is unchanged — it sits above the DAOs either
> way. The old MySQL schema-name mismatches (quirk 2) no longer apply to the
> new Mongo documents, whose field names already match the contract.

---

## The contract `ApiLibraryRepository` expects

Base URL from `VITE_API_BASE_URL` in `.env.local` (default `http://localhost:8080`); only used when `VITE_USE_API=true`.
All requests/responses are JSON. Errors: non-2xx with `{"message": "..."}` —
the UI shows that message verbatim, so write user-friendly messages.

### Books

| Method & path | Body → Response |
|---|---|
| `GET /api/books` | → `[{bookId, bookName, author, available, totalBook, publisherId, amount, domainId, shelfNo}]` |
| `GET /api/books/{id}` | → one book object |
| `POST /api/books` | book object (no `bookId`) → `{"message":"Book added successfully."}` |
| `DELETE /api/books/{id}` | → `{"message":"..."}` (one copy removed, or last copy deleted — same rule as Java) |
| `GET /api/books/shelf?name=Effective%20Java` | → `{"shelfNo":12}` or `{"shelfNo":-1}` |

### Auth / users

| Method & path | Body → Response |
|---|---|
| `POST /api/auth/register` | `{"userName","email","password","role":"User"\|"Librarian"}` → `{"userId": <id>}`; duplicate email → HTTP 409 or `{"userId":-2}` |
| `POST /api/auth/login` | `{"email","password"}` → `{userId,userName,email,role}` (never the password) |
| `POST /api/auth/change-password` | `{"email","oldPassword","newPassword"}` → `{"message":"..."}` |
| `GET /api/users` | → `[{userId,userName,email,role}]` |

### Borrowing

| Method & path | Body → Response |
|---|---|
| `GET /api/borrowings` | → all transactions · `GET /api/borrowings?userId=2` → one user's |
| `POST /api/borrowings/borrow` | `{"bookId","userId"}` → `{"message":"Book borrowed successfully! ..."}` |
| `POST /api/borrowings/return` | `{"bookId","userId"}` → `{"message":"Book returned... Late fee: ₹X"}` |
| `POST /api/borrowings/pay-fees` | `{"userId","bookId","amount"}` → `{"message":"Payment successful! ..."}` |

Transaction JSON (matches `BorrowingTransaction`):
`{transactionId, userId, bookId, issueDate, dueDate, actualReturnDate, isReturned, feesAmount, isPaid}`
with ISO-8601 dates (`2026-01-05T10:30:00.000`). The JavaScript parser also accepts
the Java column names (`issued_date`, `return_date`, …) — see
`Book.fromJson` / `Borrowing.fromJson` in `lib/models/`.

### Run the frontend against it

Create `.env.local` in `Library_application/` (see `.env.example`):

```powershell
VITE_USE_API=true
VITE_API_BASE_URL=http://localhost:8080
```

```powershell
npm run dev
```

Vite env vars are read when the dev server starts — restart `npm run dev` after changing `.env.local`.

---

## Option A (quickest): JDK built-in HttpServer bridge

No new dependencies — `com.sun.net.httpserver` ships with the JDK. Add a
small `api/ApiServer.java` next to your existing packages that instantiates
the same DAOs `Main` uses and maps routes to them:

```java
package api;

import Model.*;
import com.sun.net.httpserver.*;
import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

public class ApiServer {
    public static void main(String[] args) throws Exception {
        BookDAO bookDAO = new BookDAOImpl();
        UserDAO userDAO = new UserDAOImpl();
        BorrowingDAO borrowingDAO = new BorrowingDAOImpl(userDAO, bookDAO);

        HttpServer server = HttpServer.create(new InetSocketAddress(8080), 0);
        server.createContext("/api/", new ApiHandler(bookDAO, userDAO, borrowingDAO));
        server.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        server.start();
        System.out.println("API on http://localhost:8080");
    }
}
```

Each exchange: read the request body, call the DAO, write JSON with
`Content-Type: application/json`. Two details people miss:

1. **CORS headers on every response** (browsers block the React app
   otherwise, since it runs on a different origin — Vite dev server is
   `http://localhost:5173`):

   ```java
   exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
   exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
   exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
   if ("OPTIONS".equals(exchange.getRequestMethod())) { send(exchange, 204, ""); return; }
   ```

2. **Serialize by hand or add Jackson/Gson.** Your `Book` has no JSON
   getters of fixed names (`getBookName()`, `gettotalBook()`, `isAvailable()`),
   so build the JSON string explicitly with the field names from the tables
   above. Dates: format with `java.time`/`SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss")`.

This is a weekend-sized task and a good learning step — but hand-rolled JSON
gets old fast, which leads to Option B.

## Option B (recommended long-term): Spring Boot API

Keep every DAO, model and the MySQL schema; replace only the transport:

- `@RestController` classes mirroring the endpoint tables above, delegating
  to your existing `BookDAOImpl` / `UserDAOImpl` / `BorrowingDAOImpl`.
- Jackson serializes models automatically once getters are consistent
  (`getBookName` → `bookName` ✓; rename `gettotalBook()` → `getTotalBook()`
  or add `@JsonProperty`).
- `@CrossOrigin(origins = "*")` (tighten to your deploy origin later).
- Real password hashing (BCrypt) at the `UserDAO` boundary, and move DB
  credentials to `application.properties` / environment variables.

---

## Known backend quirks to fix first

These were found by reading the Java code while building the frontend. The
frontend is written defensively (tolerant JSON parsing, clean roles), but the
API layer should fix them properly:

1. **Role strings are swapped.** `NormalUser(int,String,String)` calls
   `super(id, name, email, "Librarian")` while `Librarian(...)` passes
   `"User"` — yet their overridden `getRole()` methods return the opposite.
   Anything reading the stored role vs. `getRole()` disagrees. The frontend
   uses exactly `User` / `Librarian`; normalize the backend to match.
2. **Schema names disagree with queries.** `DBConnect.createTables()` creates
   `Books(bookId, bookname, ...)`, `Users(user_id, user_name, ...)` and
   `BorrowedBooks(userId, bookId, issuedDate, feesAmount)` **without** an
   `isPaid` column — but the DAOs query `book_id`, `username`, `user_id`,
   `issued_date`, `fees_amount`, `isPaid`. As written, `createTables()`-made
   databases will not satisfy the DAOs. Pick one naming scheme (snake_case
   columns + camelCase JSON, as in the contract above) and align DDL + DAO SQL.
3. **Two borrowing implementations differ.** `controllers/Library.java`
   blocks returning a late book until the fee is paid and blocks borrowing
   with pending fees; `Model/BorrowingDAOImpl.java` allows return-then-pay
   and does not check pending fees on borrow. The frontend follows the
   stricter `controllers/Library` rules (block borrow; return records the fee;
   pay from My Books). Choose one behavior in the API.
4. **Plain-text passwords** (`password_hash` compared with `equals`) and
   **hard-coded DB credentials** in `DBConnect.java`. Hash with BCrypt before
   exposing login over HTTP, and externalize credentials. Do not deploy the
   login endpoint publicly until both are fixed.
5. **Spelling drift:** `publizerId` (Java) vs `publisherId` (JSON/JavaScript) and
   `selfNo` for shelf number. Renaming Java getters is safe within the backend
   (no external clients yet) and makes Jackson output match the contract.

## Suggested order of work

1. Unify the schema names (quirk 2) and confirm the *console* app still runs.
2. Add the HttpServer bridge (Option A) with CORS; smoke-test with curl.
3. Run the frontend with `VITE_USE_API=true`; fix contract mismatches.
4. Hash passwords + externalize DB config; then consider Spring Boot (Option B).

## Chat API (added)

All chat endpoints require a Bearer token. Admins never take part in chat
(callers with role `Admin` get no contacts, and any chat involving an
Admin is rejected). Allowed pairs: Librarian<->Librarian,
Librarian<->Member, Member<->Librarian; member-to-member returns 403.
Messages live in the MongoDB `chat_messages` collection.

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/chat/contacts` | GET | People the caller may chat with (librarians+members for librarians; librarians only for members; none for Admin) |
| `/api/chat/conversations` | GET | Per-peer summary: `{ peerId, unread, lastAt, lastMessage }`, newest first |
| `/api/chat/messages?peerId=<id>` | GET | Thread with a peer, oldest first; marks incoming messages read |
| `/api/chat/messages` | POST | Send `{ receiverId, body }` (1-1000 chars); returns the created message and notifies the receiver |

Message shape: `{ messageId, senderId, receiverId, senderName, receiverName, body, read, createdAt }`.
The frontend polls conversations every 5s (unread badge) and the open thread every 3s.

## Issue reports

"Report an issue" (sidebar/topbar) asks for username + description and
attaches the reporter's session logs automatically. The frontend captures
app + network logs in `localStorage` **scoped to the logged-in user only**
(per-user bucket `library_session_logs_<userId>`, entries stamped with the
user id) from login until logout (cleared on logout), and sends them with
the report — a report can never contain another user's logs. Network log
entries include a truncated response snippet (tokens redacted). The log is
attached at submit time but is **never shown to the reporter** — only an
admin can view it (in the Issue reports list). Reports live in
`issue_reports`.

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/issues` | POST | Submit `{ userName, description, log }` (any logged-in user; userId/role stamped from the token) |
| `/api/issues` | GET | List reports, newest first — **Admin only** |
