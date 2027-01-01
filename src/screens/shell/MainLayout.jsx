import {
  Bell,
  BookOpen,
  LayoutDashboard,
  Library,
  LibraryBig,
  LogOut,
  ReceiptText,
  Undo2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';

import { RoleChip } from '../../components/StatusChips';
import { useApp } from '../../context/AppProvider';
import { initials } from '../../utils';

// Nav items are plain objects: { to, label, icon } where icon is a lucide component.
const TITLES = {
  '/catalog': 'Catalog',
  '/my-books': 'My Books',
  '/notifications': 'Notifications',
  '/account': 'Account',
  '/dashboard': 'Dashboard',
  '/manage-books': 'Manage Books',
  '/borrowings': 'Borrowings',
  '/users': 'Users',
};

/**
 * Logged-in frame: left sidebar on wide windows, bottom nav on narrow ones
 * (same routes/components — only CSS + layout change). Also acts as the
 * auth guard: no user -> redirect to /login.
 */
export function MainLayout() {
  const { currentUser, initialized, logout, myPendingFees, notifications } = useApp();
  const location = useLocation();
  const unread = (notifications || []).filter((n) => !n.read).length;

  if (!initialized) {
    return (
      <div className="center-page">
        <div className="spinner" aria-label="Loading" />
        <p>Opening the library…</p>
      </div>
    );
  }
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const admin = currentUser.role === 'Admin';
  const librarian = currentUser.role === 'Librarian' || admin;
  const nav = librarian
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/manage-books', label: 'Books', icon: LibraryBig },
        { to: '/borrowings', label: 'Borrowings', icon: ReceiptText },
        { to: '/users', label: admin ? 'Manage users' : 'Users', icon: Users },
        { to: '/notifications', label: 'Alerts', icon: Bell, badge: unread },
        { to: '/account', label: 'Account', icon: UserIcon },
      ]
    : [
        { to: '/catalog', label: 'Catalog', icon: BookOpen },
        { to: '/my-books', label: 'My Books', icon: Undo2 },
        { to: '/notifications', label: 'Alerts', icon: Bell, badge: unread },
        { to: '/account', label: 'Account', icon: UserIcon },
      ];

  const title = TITLES[location.pathname] ?? (location.pathname.startsWith('/books/') ? 'Book details' : 'Library');

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <Library size={30} />
          <span>Library</span>
        </div>
        <nav className="sidebar__nav" aria-label="Main">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
              <item.icon size={19} />
              <span>{item.label}</span>
              {item.label === 'My Books' && myPendingFees > 0 && <span className="nav-badge" aria-label="pending fees">!</span>}
              {item.badge > 0 && <span className="nav-badge" aria-label="unread notifications">{item.badge}</span>}
            </NavLink>
          ))}
        </nav>
        
      </aside>

      <div className="shell__main">
        <header className="topbar">
          <h1>{title}</h1>
          <div className="topbar__user">
            <span className="chip chip--neutral user-chip" title={currentUser.email}>
              {currentUser.profileImage
                ? <img src={currentUser.profileImage} alt="" className="avatar" style={{objectFit:'cover'}} />
                : <span className="avatar">{initials(currentUser.userName)}</span>}
              {currentUser.userName}
            </span>
            <RoleChip role={currentUser.role} />
            <button type="button" className="icon-btn" title="Logout" aria-label="Logout" onClick={logout}>
              <LogOut size={19} />
            </button>
          </div>
        </header>

        <main className="content">
          {currentUser?.librarianRequestStatus === 'pending' && (
            <p className="callout callout--warn" style={{marginBottom:16}}>
              Your librarian access request is pending admin approval. You can continue using the app as a member for now.
            </p>
          )}
          <Outlet />
        </main>
      </div>

      <nav className="bottomnav" aria-label="Main">
        {nav.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => `bottomnav__item${isActive ? ' is-active' : ''}`}>
            <item.icon size={21} />
            <span>{item.label}</span>
            {item.label === 'My Books' && myPendingFees > 0 && <span className="nav-badge nav-badge--corner">!</span>}
            {item.badge > 0 && <span className="nav-badge nav-badge--corner">{item.badge}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Role guard for librarian-only routes (defense in depth — API must also enforce). */
export function RequireLibrarian() {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role !== 'Librarian' && currentUser.role !== 'Admin') return <Navigate to="/catalog" replace />;
  return <Outlet />;
}
