# Library Application — React Frontend

A **React.js** frontend (Vite + React Router) for the existing
Java Library Management backend in
[`../LibraryManagement`](../LibraryManagement) (Java + MongoDB, MVC + DAO).
This folder is its browser UI — browse and search books, borrow & return,
late fees, and the full librarian toolset in screens instead of numbered
console menus. **All data comes from the database** through the backend's
HTTP API (`api.ApiServer` → MongoDB `library_db`); there is no static or
seed/demo data in the frontend.

> Note: this folder previously contained a Flutter version. Per the corrected
> requirement it is now a **React** frontend; the Flutter app and its docs have
> been removed, and Flutter (`C:\flutter`, installed earlier) is no longer
> needed for this project.

New to React? Start with **[docs/LEARN_REACT.md](docs/LEARN_REACT.md)** — a
lesson-by-lesson tour of React built around this exact codebase. Want to
connect the real Java backend? See **[docs/BACKEND_API.md](docs/BACKEND_API.md)**.

---

## Quick start (backend API + MongoDB required)

There is **no demo/static data** — the app is empty until the database has
records. Start the backend first (either way), then the frontend:

```powershell
# Option A — Docker (MongoDB + Java API server), from the backend folder:
cd M:\Project\LibraryManagement
docker compose up --build        # API on http://localhost:18080

# Option B — run the Java API server directly (needs local MongoDB):
# (see ../LibraryManagement/README.md for the javac + java commands)
```

```powershell
# Frontend:
cd M:\Project\Library_application
npm install
npm run dev        # http://localhost:5173 (hot reload on save)
```

You need [Node.js](https://nodejs.org/) 18+ (built/verified with Node 22 / npm 11).

**First run:** the database starts empty. Register the first account with
role **Librarian** on the login screen, then use **Books → Add a book** to
fill the catalog; readers register as **User** and borrow from there. Your
login session (only the user id) is kept in browser localStorage.

### Production build

```powershell
npm run build      # Vite build -> dist/
npm run preview    # serve dist/ locally (with SPA fallback, unlike naive static servers)
```

---

## Data flow (database only)

```
React frontend ──HTTP/JSON──▶ Java api.ApiServer ──DAOs──▶ MongoDB (library_db)
```

The UI calls the documented repository contract (`src/repositories/`, mirroring
the Java DAOs); the only implementation is `ApiLibraryRepository`, talking to
`VITE_API_BASE_URL` (default `http://localhost:8080`, set in `.env.local` from
`.env.example`). Static seed/mock data has been removed — if the API is down,
the login screen shows the connection error instead of fake data. The full
endpoint contract is in [docs/BACKEND_API.md](docs/BACKEND_API.md).

---

## Features — Java console → React screens

| Java console feature | React screen/route |
|---|---|
| `Main`: choose Librarian / User | Role picker on the Register screen |
| Register / login | `/login` (`AuthScreen`) |
| User 1: Borrow a book | `/catalog` → `/books/:id` → Borrow |
| User 2: Return a book | `/my-books` → Return book |
| User 3: Check pending fees | `/my-books` banner + Pay fees dialog |
| User 4: Change password | `/account` |
| User 5 / Librarian 7: shelf number | Shelf card on Account & Dashboard |
| Librarian 1: Add a book | `/manage-books` form |
| Librarian 2: Remove a book | `/manage-books` trash button (one copy at a time) |
| Librarian 3: View borrowed books | `/borrowings` (filterable) |
| Librarian 4: Mark fees as paid | `/borrowings` → Mark fees paid |
| Librarian 5: View all users | `/users` |
| Librarian 6: Get all books | `/manage-books` catalog list |

Library rules are copied from the backend, not reinvented: due date = issue
date + 14 days, late fee = ₹1 per late day, borrowing blocked while fees are
unpaid, adding an existing title+author adds copies, removing a book removes
one copy unless it is the last.

---

## Project structure

```
Library_application/
├─ package.json              # react, react-dom, react-router-dom, lucide-react
├─ vite.config.js            # Vite dev server (port 5173)
├─ index.html                # Vite entry page
├─ .env.example              # VITE_USE_API / VITE_API_BASE_URL template
├─ public/favicon.svg
└─ src/
   ├─ main.jsx               # entry + ROUTE TABLE (react-router)
   ├─ styles.css             # all styling (plain CSS, design tokens on top)
   ├─ config.js              # env vars + 14-day / ₹1 rules
   ├─ types.js               # Book / AppUser / Borrowing (mirror Model/*.java)
   ├─ utils.js               # dates, fees (feeOn/liveFee), validators
   ├─ repositories/
   │  ├─ libraryRepository.js  # contract = Java DAOs, one-to-one
   │  ├─ apiRepository.js      # HTTP/fetch to Java API -> MongoDB (only data source)
   │  └─ index.js              # creates the API repository
   ├─ context/AppProvider.jsx # global state (React counterpart of LibraryController)
   ├─ components/            # BookCard, chips, FeeDialog, ShelfLookup, Toast
   └─ screens/
      ├─ auth/AuthScreen.jsx
      ├─ shell/MainLayout.jsx   # sidebar (wide) / bottom nav (narrow) + guards
      ├─ user/                  # Catalog, BookDetail, MyBooks, Account
      └─ librarian/             # Dashboard, ManageBooks, Borrowings, Users
```

---

## Verify

```powershell
npm run build   # Vite production build (must pass clean)
npm run dev     # then open http://localhost:5173 (backend API must be running)
```

Verified (Node 22.19 / npm 11.18): `npm run build` passes; the Java API was
tested end-to-end (register/login/add-book/borrow/shelf against MongoDB),
the Docker backend image builds and serves on host port 18080, and the redesigned
login screen (live DB counts in the brand panel) was screenshot-tested.

---

## Known backend quirks (documented, not hidden)

Found while mapping the Java code to the frontend — full details in
[docs/BACKEND_API.md](docs/BACKEND_API.md#known-backend-quirks-to-fix-first):

- `NormalUser`/`Librarian` pass swapped role strings to `super(...)`; the
  frontend uses clean `User`/`Librarian` roles.
- Table/column names differ between `DBConnect.createTables()` DDL and DAO
  queries. Pick one schema before wiring the API.
- Passwords are plain text and DB credentials are hard-coded in
  `DBConnect.java` — both must change before any public deploy.
- Two parallel borrowing implementations exist with slightly different
  fee-blocking rules; the frontend follows the stricter one.

---

## Documentation

- **[docs/LEARN_REACT.md](docs/LEARN_REACT.md)** — learn React by reading this
  app: components/props/state, hooks, routing, forms, context state
  management, the repository pattern, fetch/API mode, styling, build/deploy.
- **[docs/BACKEND_API.md](docs/BACKEND_API.md)** — HTTP/JSON contract for
  connecting the Java backend, CORS, a JDK HttpServer bridge sketch reusing
  your DAOs, and consistency fixes to make first.
