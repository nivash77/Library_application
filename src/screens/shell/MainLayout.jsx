import {
  Bell,
  BookOpen,
  LayoutDashboard,
  Library,
  LibraryBig,
  LogOut,
  MessageCircle,
  ReceiptText,
  Undo2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useEffect } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';

import { ReportIssueButton } from '../../components/ReportIssueButton';
import { RoleChip } from '../../components/StatusChips';
import { useApp } from '../../context/AppProvider';
import { appendLog, initials } from '../../utils';

const TITLES = {
  '/catalog': 'Catalog',
  '/my-books': 'My Books',
  '/notifications': 'Notifications',
  '/chat': 'Chat',
  '/account': 'Account',
  '/dashboard': 'Dashboard',
  '/manage-books': 'Manage Books',
  '/borrowings': 'Borrowings',
  '/users': 'Users',
};

const SUBTITLES = {
  '/catalog': 'Find your next read',
  '/my-books': 'Loans, returns, and fees',
  '/notifications': 'Updates and reminders',
  '/account': 'Your profile and settings',
  '/dashboard': 'Overview of the library',
  '/manage-books': 'Add and update the collection',
  '/borrowings': 'Track loans and returns',
  '/users': 'Members and access',
};

export function MainLayout() {
  const { currentUser, initialized, logout, myPendingFees, notifications, chatUnread } = useApp();
  const location = useLocation();

  useEffect(() => {
    if (currentUser) appendLog('page', `Opened ${location.pathname}`);
  }, [location.pathname, currentUser]);
  const unread = (notifications || []).filter((n) => !n.read).length;

  if (!initialized) {
    return (
      <div className="center-page">
        <div className="spinner" aria-label="Loading" />
        <p>Opening the library...</p>
      </div>
    );
  }
  if (!currentUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const admin = currentUser.role === 'Admin';
  const librarian = currentUser.role === 'Librarian' || admin;
  const chatItem = { to: '/chat', label: 'Chat', icon: MessageCircle, badge: chatUnread };
  const nav = librarian
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/manage-books', label: 'Books', icon: LibraryBig },
        { to: '/borrowings', label: 'Borrowings', icon: ReceiptText },
        { to: '/users', label: admin ? 'Manage users' : 'Users', icon: Users },
        { to: '/notifications', label: 'Alerts', icon: Bell, badge: unread },
        chatItem,
        { to: '/account', label: 'Account', icon: UserIcon },
      ]
    : [
        { to: '/catalog', label: 'Catalog', icon: BookOpen },
        { to: '/my-books', label: 'My Books', icon: Undo2 },
        { to: '/notifications', label: 'Alerts', icon: Bell, badge: unread },
        chatItem,
        { to: '/account', label: 'Account', icon: UserIcon },
      ];

  const title = TITLES[location.pathname] ?? (location.pathname.startsWith('/books/') ? 'Book details' : 'Library');
  const chatSubtitle = admin
    ? 'Chat with librarians and members'
    : librarian
      ? 'Admin, librarian, and member conversations'
      : 'Chat with librarians and admins';
  const subtitle = location.pathname === '/chat'
    ? chatSubtitle
    : (SUBTITLES[location.pathname] ?? (location.pathname.startsWith('/books/') ? 'Details and availability' : 'Library workspace'));
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="sidebar__brand-mark"><Library size={20} /></span>
          <span>
            Library
            <span className="sidebar__brand-sub">Management</span>
          </span>
        </div>

        <p className="sidebar__label">{librarian ? 'Workspace' : 'Collection'}</p>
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

        <ReportIssueButton />

        <div className="sidebar__footer">
          <div className="sidebar__user">
            {currentUser.profileImage
              ? <img src={currentUser.profileImage} alt="" className="avatar" style={{ objectFit: 'cover' }} />
              : <span className="avatar">{initials(currentUser.userName)}</span>}
            <div style={{ minWidth: 0 }}>
              <span className="sidebar__user-name">{currentUser.userName}</span>
              <span className="sidebar__user-role">{currentUser.role}</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="shell__main">
        <header className="topbar">
          <div>
            <p className="topbar__eyebrow">{subtitle}</p>
            <h1>{title}</h1>
          </div>
          <div className="topbar__user">
            <span className="topbar__date">{today}</span>
            <span className="chip chip--neutral user-chip" title={currentUser.email}>
              {currentUser.profileImage
                ? <img src={currentUser.profileImage} alt="" className="avatar" style={{ objectFit: 'cover' }} />
                : <span className="avatar">{initials(currentUser.userName)}</span>}
              {currentUser.userName}
            </span>
            <RoleChip role={currentUser.role} />
            <ReportIssueButton variant="icon" />
            <button type="button" className="icon-btn" title="Logout" aria-label="Logout" onClick={logout}>
              <LogOut size={19} />
            </button>
          </div>
        </header>

        <main className="content">
          {currentUser?.librarianRequestStatus === 'pending' && (
            <p className="callout callout--warn" style={{ marginBottom: 16 }}>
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

/** Role guard for librarian-only routes. */
export function RequireLibrarian() {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role !== 'Librarian' && currentUser.role !== 'Admin') return <Navigate to="/catalog" replace />;
  return <Outlet />;
}
