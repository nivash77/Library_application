# Learn React.js — Using This Library App as Your Classroom

This document teaches **React** by walking through the project in
`M:\Project\Library_application`. Every lesson points at real files you can
open side-by-side. It assumes Java knowledge (you have a Java library
project), so each React idea is mapped to the Java concept you already own.

> This folder previously held a Flutter version; the requirement was then
> corrected to React.js. What carries over unchanged: the feature set, the
> library rules (14-day loans, ₹1/day fees), the repository pattern mirroring
> your Java DAOs, and the backend API contract.

How to use it: run `npm install` then `npm run dev`, open
<http://localhost:5173>, read one lesson, open the named file, change one
small thing, and watch the browser hot-reload. Exercises are in Lesson 12.

---

## Lesson 0 — Java ↔ React dictionary

| Java (your backend) | React (JavaScript/JSX) equivalent | Where in this project |
|---|---|---|
| `Main.main(...)` | `createRoot(...).render(...)` in `src/main.jsx` | entry point + route table |
| `Scanner` console menus (`UserView`) | Screens = function components | `src/screens/**` |
| `System.out.println` text | JSX text / `{expression}` | everywhere |
| Model classes (`Model.Book`) | TS `interface Book` in `src/types.js` | models |
| DAO interfaces + JDBC impls | `LibraryRepository` interface + 2 impls | `src/repositories/` |
| `LibraryController` (what views call) | `AppProvider` context state | `src/context/AppProvider.jsx` |
| MySQL via JDBC | `fetch` to the Java API (MongoDB behind it) | repositories |
| `while(true)` menu loop + re-print | component re-renders when state changes | every screen |
| Menu numbers / navigation | React Router URLs (`/catalog`, `/books/:id`) | `src/main.jsx` |
| `javac` + `java Main` | `npm run dev` (Vite), `npm run build` | terminal |

The biggest mindset shift from Java: you don't write a loop that waits for
input. You **describe the UI for the current data** in a function that
returns JSX, and when data changes React re-runs that function and patches
the DOM. Think `render(state) -> screen`, re-run on every change.

---

## Lesson 1 — Toolchain: Node, npm, Vite

1. Install **Node.js 18+** from <https://nodejs.org/> (includes npm). Verify:

   ```powershell
   node --version   # e.g. v22.x
   npm --version
   ```

2. This project was scaffolded manually to the standard Vite layout. The
   generated equivalent is:

   ```powershell
   npm create vite@latest library_application -- --template react
   cd library_application
   npm install
   npm run dev
   ```

3. What each piece does:
   - **Node/npm** — runtime + package manager; `package.json` lists
     dependencies, `package-lock.json` pins exact versions.
   - **Vite** — dev server (port 5173, hot reload in ~ms) and production
     bundler (`npm run build` → `dist/`). Config: `vite.config.js`.
   - **Plain JavaScript (JSX)** — no TypeScript in this project: `.js` files
     for logic, `.jsx` files for components. Shapes of API objects are
     documented with JSDoc comments in `src/types.js` instead of interfaces.
   - **React 19 + ReactDOM** — the UI library; `react-dom/client` mounts it.
   - **React Router 7** — URL routing (`BrowserRouter`, `Routes`, `Link`).
   - **lucide-react** — SVG icons as components (`<BookOpen size={18} />`).

4. Daily commands: `npm run dev` (develop), `npm run build` (verify +
   production bundle), `npm run preview` (serve the build locally).

**Environment gotcha (saw this during setup):** npm 11 can block package
install scripts ("allow-scripts" warning for esbuild). Vite still built
fine here, but if Vite ever fails with an esbuild binary error, run
`npm install-scripts approve esbuild` (or check your npm config) and retry
`npm install`.

---

## Lesson 2 — JavaScript (JSX) for Java developers

This is a **plain JavaScript** project (no TypeScript): logic lives in `.js`
files, components in `.jsx` files. You only need these JS features to read
the whole codebase:

**Objects are everywhere (your JSON/DTO equivalent)** — documented in
`src/types.js` with JSDoc comments instead of interfaces:

```js
// A "Book" is a plain object with this shape:
{ bookId: 1, bookName: 'Effective Java', author: 'Joshua Bloch',
  available: true, totalBook: 2, publisherId: 102, amount: 600,
  domainId: 1, shelfNo: 12 }
```

**Optional / nullable:** `password` may simply be absent on a user object,
and functions return `null` for "not found" (`books.find(...) ?? null`).
There is no compile-time checking — be careful with property names; a typo
like `book.bookname` silently yields `undefined` instead of an error.

**Functions + arrow lambdas:** `books.filter((b) => b.bookName.includes(q))`
— your Java streams, same idea. Every event handler and callback in React
is an arrow function: `onClick={() => onReturn(loan)}`.

**Spread for immutability:** `{ ...book, totalBook: remaining }` creates a
copy with changes (the JS equivalent of a Java copy-constructor; React state
must be treated as immutable — see Lesson 4). `??` is "value or default":
`body?.data ?? []` in the API repository.

**Async:** `async/await` with `Promise` (≈ Java `CompletableFuture`):
`const message = await borrowBook(bookId);` Repository methods are `async`
so screens can `await` uniformly without caring about the network.

**Roles as strings + helper functions:** `'User' | 'Librarian'` is just a
string here; `roleFromString()` in `types.js` normalizes backend values.
Plain strings match JSON directly — no enum ceremony.

**Module system:** `import { useApp } from '../context/AppProvider'`,
`export function CatalogScreen() {...}` — files are modules, `src/main.jsx`
is the entry (like `Main`). `import React` is **not** needed with the modern
JSX transform configured in `vite.config.js` (`@vitejs/plugin-react`).

Try it: open `src/utils.js` and predict `feeOn(loanDueJan10, jan13)` — the
₹1/day rule. (Answer: 3.)

---

## Lesson 3 — Components & JSX

A component is a function returning JSX — HTML-like markup with `{ }` for
expressions:

```tsx
export function BookCard({ book }: { book: Book }) {
  return (
    <Link to={`/books/${book.bookId}`} className="book-card">
      <h3>{book.bookName}</h3>
      <p>{book.author} · ₹{book.amount}</p>
      <AvailabilityChip book={book} />
    </Link>
  );
}
```

Rules that matter:

- **Props are read-only inputs** (like constructor params). `{ book }` is
  destructuring — "take the `book` property out of the props object".
- **`className`, not `class`** — `class` is a reserved word in JS. Loop
  attributes use camelCase (`onClick`, `htmlFor` for `<label>`).
- **Lists need `key`:** `{visible.map((book) => <BookCard key={book.bookId} book={book} />)}`
  — React uses `key` to track identity across renders (use stable ids, never
  array indexes for reorderable lists).
- **Conditionals:** `{loading && <p>Loading…</p>}`, ternaries, and early
  returns (`if (!currentUser) return null;` in AccountScreen).
- **Composition:** page = small components (`BookCard`, chips, `ShelfLookup`,
  `FeeDialog`) assembled by screens — the same instinct as extracting methods
  in Java, except components are the unit of reuse *and* re-render.

Look at `src/components/StatusChips.jsx` for the "one place defines how
Available/Overdue looks" pattern, and `EmptyState.jsx` for a reusable
component with optional props.

---

## Lesson 4 — State: `useState`, props down, events up

Local UI state (search text, selected filter, dialog open) lives in the
component with `useState`; changing it re-renders that component:

```tsx
const [query, setQuery] = useState('');
// ...
<input value={query} onChange={(e) => setQuery(e.target.value)} />
```

Key ideas:

- **Controlled inputs:** the input's `value` comes from state and
  `onChange` writes back — state is the single source of truth (the opposite
  of scraping a `Scanner`/DOM later). See every form in this app.
- **Event handlers are props:** `onClick={() => onReturn(loan)}` passes a
  function *down* to buttons/cards; children call up via callbacks
  (`onPay`, `onClose` in `FeeDialog.jsx`). Data flows down, events flow up.
- **Never mutate state:** `setBooks([...books, newBook])` or spread-copy —
  React detects change by reference. (AppProvider always replaces its lists
  with fresh arrays from the API via `refresh()` after each mutation.)
- **Derived values are computed, not stored:** `visible` in CatalogScreen is
  `useMemo` over `books + query + filter`; `myPendingFees` in AppProvider is
  computed from borrowings each render. Don't duplicate derived data into
  more state — it will go stale.
- `useEffect` = "run this after render when X changes" — used once in
  AppProvider (load + restore session on mount). If you find yourself
  syncing state with effects, recompute during render instead.

---

## Lesson 5 — Global state with Context (the "controller")

Passing `state` through five layers of props gets old, so app-wide data
lives in a **Context**: `src/context/AppProvider.jsx`.

```tsx
const { books, borrowBook, currentUser } = useApp();  // any screen, one line
```

How it mirrors your Java design:

- `AppProvider` ≈ `LibraryController` + DAOs: screens call actions
  (`login`, `borrowBook`, `payFees`…), which call the repository, then
  `refresh()` re-reads all lists and every consumer re-renders.
- Actions return the same user-facing message strings the Java DAOs return
  (`"Book borrowed successfully! Due in 14 days."`), so screens just toast
  them (`components/Toast.jsx` ≈ the console's printed result).
- Session persistence: user id in `localStorage`
  (`library_session_user_id_v1`), restored on mount — refresh keeps you
  restores it on reload (real auth tokens are the next step — see BACKEND_API doc).

This is deliberately plain React (no Redux/Zustand): `useState` +
`useCallback` + `useMemo` + `useContext`. When the context value changes,
consumers re-render — the exact equivalent of notifying listeners. Reach
for a state library only when profiling shows re-render pain.

Also note `useRef` for the repository instance: created once, stable across
renders — the object-graph wiring from `Main` (repository → provider →
screens) lives in `createRepository()` in `src/repositories/index.js`.

---

## Lesson 6 — Routing with React Router

`src/main.jsx` is the route table — the frontend's "routes" layer:

```tsx
<Routes>
  <Route path="/login" element={<AuthScreen />} />
  <Route element={<MainLayout />}>              {/* layout + guard */}
    <Route index element={<RoleHome />} />
    <Route path="catalog" element={<CatalogScreen />} />
    <Route path="books/:bookId" element={<BookDetailScreen />} />
    <Route path="my-books" element={<MyBooksScreen />} />
    <Route path="account" element={<AccountScreen />} />
    <Route element={<RequireLibrarian />}>      {/* role guard */}
      <Route path="dashboard" element={<DashboardScreen />} />
      ...
    </Route>
  </Route>
</Routes>
```

Concepts:

- **Layout routes:** `MainLayout` renders once (sidebar/topbar/bottom nav)
  and places the active screen at `<Outlet />` — switching tabs doesn't
  remount the chrome.
- **Params:** `useParams()` reads `:bookId`; `Link to={\`/books/${id}\`}`
  builds URLs. Detail screens read the entity from global state by id, so
  they can't show stale copies.
- **Guards:** `MainLayout` redirects to `/login` when logged out;
  `RequireLibrarian` bounces non-librarians to `/catalog`. Frontend guards
  are UX only — the API must enforce roles too (see Backend API doc).
- **Programmatic navigation:** `useNavigate()` after login/borrow/return.
- **NavLink** knows if it's active (`className={({isActive}) => ...}`) —
  that's how the sidebar highlights the current route.
- **SPA fallback caveat:** with `BrowserRouter`, refreshing on `/catalog`
  asks the *server* for `/catalog`. Vite dev/preview handle this; a naive
  static server (e.g. `python -m http.server`) returns 404 — host
  `dist/` on a server with SPA fallback (Lesson 10).

---

## Lesson 7 — Forms & validation

Pattern used in Auth, Add-Book, Change-Password, Fee dialog:

1. One `useState` per field (controlled inputs, Lesson 4).
2. On submit: `e.preventDefault()`, run validators from `utils.js`
   (`validateEmail`, `validatePassword`, `validatePositiveInt`) — each
   returns an error string or `null`, mirroring the old validator style.
3. Collect errors into a `Record<string, string>`, render under fields with
   `.field-error`; bail out if any exist; only then call the action.
4. `noValidate` on `<form>` disables browser popups so *your* messages show.

Also in this app: `<select>` for role, show/hide password toggle, and the
`FeeDialog` modal pattern (parent owns `open` + target loan; dialog owns
the amount input; Escape/backdrop click closes via `onMouseDown`).

---

## Lesson 8 — The repository pattern & database-only data

`src/repositories/libraryRepository.js` documents the contract — one method
per Java DAO operation, table in the comments. UI code depends only on it.
**All data comes from the database**: there is no static/seed/mock data in
the frontend anymore.

- **`ApiLibraryRepository`** (the only implementation): the contract over
  `fetch` + JSON, talking to the Java `api.ApiServer`, which delegates to the
  MongoDB DAOs (`library_db` collections `books`/`users`/`borrowed_books`).
  Parsers tolerate both clean names (`publisherId`) and raw Java column names
  (`publizerId`, `book_id`, `selfNo`) — see `BACKEND_API.md`. Failures become
  `LibraryError` with the server `message` shown verbatim (e.g. in the
  login screen's error alert when the API is down).
- **Rules live server-side:** register (`-2` duplicate email), borrow blocked
  by unpaid fees, 14-day due date, ₹1/day fee on return, pay-in-full,
  add-copy/remove-copy — all enforced by the Java DAOs, so the UI just
  displays the returned message strings.
- **Config:** `createRepository()` uses `VITE_API_BASE_URL` from `.env.local`
  (template: `.env.example`; default `http://localhost:8080`). Vite only
  exposes env vars prefixed `VITE_` to the browser — and they're
  **build-time** values: restart `npm run dev` after changing them.
- **Empty DB is the starting state:** first run has no books/users — register
  the first Librarian account in the UI, then add books (they persist in
  MongoDB). Only the login session id is kept in browser localStorage.

Try: DevTools → Network tab while borrowing a book — you'll see the real
`POST /api/borrowings/borrow` request; then check the same loan in MongoDB
Compass/`mongosh`. One source of truth, in the database.

---

## Lesson 9 — Styling (plain CSS, on purpose)

All styles live in `src/styles.css` — no CSS framework — so every rule is
visible and learnable. Tokens first (`--teal`, `--border`, `--radius`),
then components (`.btn`, `.card`, `.chip`, `.book-card`…).

Responsive strategy (compare with the old Flutter rail/bottom-bar):

- **Wide:** `.sidebar` fixed left nav; content `max-width: 1180px` centered.
- **Narrow (≤860px):** sidebar hides, `.bottomnav` fixed at the bottom —
  same routes/components, media query swaps chrome.
- **Grids that adapt:** `.book-grid` uses
  `repeat(auto-fill, minmax(240px, 1fr))` — columns appear as width allows,
  no JS breakpoint code. `.manage-layout` collapses to one column.
- Resize your browser to watch both breakpoints switch.

Generated book covers (color block + initial from `coverColor()` /
`bookMonogram()` in `utils.js`) keep the UI asset-free. Next steps if you
want them: CSS Modules, Tailwind, or a component library — the class names
here map 1:1 either way.

---

## Lesson 10 — Build, preview & deploy

```powershell
npm run build     # Vite -> dist/
npm run preview   # serve dist/ with SPA fallback (port 4173)
```

Deploy `dist/` to any static host **with SPA fallback** configured
(unknown paths → `index.html`): Netlify/Vercel do this automatically for
Vite apps; nginx: `try_files $uri /index.html;`; Apache: `.htaccess`
`FallbackResource`. Without it, refreshes/deep links on `/catalog` 404 —
you'll see exactly this with `python -m http.server` (Lesson 6).

Other production notes:

- Env vars are baked in at build time: build API mode with
  `VITE_USE_API=true` in the build environment, or keep URLs relative to
  your origin and proxy `/api` server-side.
- Bundle is ~323 kB JS (100 kB gzip) for this app — fine for an internal
  tool; code-splitting by route is the next lever if it grows.
- **Security:** the backend still stores plain-text passwords in MongoDB
  (legacy behavior) and the API has no auth tokens yet — fine on localhost,
  unacceptable in production. Real auth (hashed passwords server-side +
  httpOnly session/JWT, role checks in the API) is in the Backend API doc's
  fix list. Never put secrets in `VITE_*` vars; they're public.

---

## Lesson 11 — Debugging & verifying

```powershell
npm run build   # Vite parses/bundles everything — syntax errors fail here
                # (this is what catches leftover TS syntax or typos on import)
```

- **No type-checker in plain JS:** the build catches *syntax* errors only.
  Runtime mistakes (wrong property name → `undefined`, calling a missing
  function) show up in the browser console — keep DevTools open while
  developing, guard API data with the tolerant parsers in
  `apiRepository.js`, and lean on the documented shapes in `src/types.js`.
- **React DevTools** (browser extension) — inspect component tree, props,
  state, and context values live.
- **Browser DevTools console** — runtime errors + React warnings (missing
  `key`, state updates on unmounted components, etc.). Network tab shows
  API-mode `fetch` calls and CORS failures.
- **CORS errors** mean the *server* lacks `Access-Control-Allow-Origin`
  headers — no frontend setting fixes that (BACKEND_API.md has the headers).
- Hot reload covers components/styles; restart `npm run dev` after changing
  `vite.config.js` or `.env.local`.

---

## Lesson 12 — Guided exercises

Each is small and ends with something visible.

1. **Retheme.** Change `--teal` in `styles.css`. Save, watch it update. Change back.
2. **Validator.** Require 8-char passwords at *registration only*:
   `validatePassword(password, isLogin ? 6 : 8)` in `AuthScreen`.
3. **Sort the catalog.** Add a sort `<select>` (Title A–Z, Price ↑, Copies) to
   CatalogScreen; sort a *copy* inside the `useMemo` — why not mutate `books`?
4. **Fee preview.** On BookDetail, when you have the book borrowed, show
   "If returned today: ₹X" via `liveFee(myLoan)`.
5. **First librarian.** With an empty database, register the first account
   as Librarian, add three books via Manage Books, then register a User and
   borrow one — trace each step in DevTools → Network.
6. **Users search.** Add a search box to `UsersScreen` filtering by name/email.
7. **Loading skeleton.** While `loading && books.length === 0` in Catalog,
   render skeleton cards instead of text. (Try it: stop the API server.)
8. **Capstone: hardening.** The HTTP bridge (`api.ApiServer`) is implemented —
   now add the fixes from `BACKEND_API.md`: hashed passwords, auth tokens,
   and role enforcement in the API instead of only in the UI.

---

## Lesson 13 — Glossary & next steps

- **Component** — function returning JSX; re-runs when its props/state change.
- **Props** — read-only inputs passed parent → child.
- **State** — data a component owns (`useState`); updating re-renders it.
- **Effect** — side-effect after render (`useEffect`); avoid for derived data.
- **Context** — app-wide data without prop drilling (`AppProvider`).
- **Repository** — contract hiding *where* data lives (here: the Java API → MongoDB).
- **SPA fallback** — server returns `index.html` for unknown paths (refresh-safe URLs).
- **Hot reload** — Vite instantly applies saved changes, state preserved.

Next steps, in order: component tests (Vitest + Testing Library) → route-level
code splitting (`React.lazy`) → React Query for server state once the API is
real → auth hardening per BACKEND_API.md. Keep open:
<https://react.dev> (the official tutorial is excellent) and
<https://reactrouter.com>.

---

## Appendix — Troubleshooting FAQ

| Symptom | Fix |
|---|---|
| `node`/`npm` not recognized | Install Node.js 18+ from nodejs.org, open a **new** terminal |
| Port 5173 already in use | Another dev server is running — stop it, or `npm run dev -- --port 5174` |
| Blank page, console errors | Check DevTools console first error; often a runtime exception in a component |
| Refresh on `/catalog` gives 404 (static host) | Enable SPA fallback on the host (Lesson 10) — dev/preview servers already do |
| `.env.local` changesignored | Env vars are build-time: restart `npm run dev` (Lesson 8) |
| CORS error in console (API mode) | Server must send `Access-Control-Allow-Origin:*` — see BACKEND_API.md |
| Nothing renders / blank fields (`undefined`) | Plain JS has no type-checker: check property names against `src/types.js` (e.g. fetch uses `response.status`, not `statusCode`) and the browser console |
| "Warning: each child in a list should have a unique key" | Add `key={book.bookId}` to mapped components (Lesson 3) |
| State doesn't update after mutation | You mutated in place — replace with a new array/object (`setBooks([...])`) (Lesson 4) |
| Login screen shows "Cannot reach the backend" | Start the API first: `docker compose up --build` in `LibraryManagement` (or the local `api.ApiServer` java command), then reload |
| esbuild/postinstall complaints after `npm install` | npm 11 script blocking — see Lesson 1; `npm run build` is the real test |
