import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { ToastProvider } from './components/Toast';
import { AppProvider, useApp } from './context/AppProvider';
import { AuthScreen } from './screens/auth/AuthScreen';
import { ChatScreen } from './screens/chat/ChatScreen';
import { MainLayout, RequireLibrarian } from './screens/shell/MainLayout';
import { BookDetailScreen } from './screens/user/BookDetailScreen';
import { CatalogScreen } from './screens/user/CatalogScreen';
import { AccountScreen } from './screens/user/AccountScreen';
import { MyBooksScreen } from './screens/user/MyBooksScreen';
import { NotificationsScreen } from './screens/user/NotificationsScreen';
import { BorrowingsScreen } from './screens/librarian/BorrowingsScreen';
import { DashboardScreen } from './screens/librarian/DashboardScreen';
import { ManageBooksScreen } from './screens/librarian/ManageBooksScreen';
import { UsersScreen } from './screens/librarian/UsersScreen';
import './styles.css';

/**
 * Route table — the frontend "routes" layer. The backend stays in
 * LibraryManagement (Java); these URLs are browser-side only and map to
 * screens, which call the repository (mock demo data or HTTP API).
 *
 *   /login            AuthScreen (public)
 *   /catalog          user catalog          /books/:id   book detail
 *   /my-books         my loans/fees         /account     shared profile
 *   /dashboard        librarian home        /manage-books, /borrowings, /users
 */
function RoleHome() {
  const { currentUser } = useApp();
  const isStaff = currentUser?.role === 'Librarian' || currentUser?.role === 'Admin';
  return <Navigate to={isStaff ? '/dashboard' : '/catalog'} replace />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<AuthScreen />} />
            <Route element={<MainLayout />}>
              <Route index element={<RoleHome />} />
              <Route path="catalog" element={<CatalogScreen />} />
              <Route path="books/:bookId" element={<BookDetailScreen />} />
              <Route path="my-books" element={<MyBooksScreen />} />
              <Route path="notifications" element={<NotificationsScreen />} />
              <Route path="chat" element={<ChatScreen />} />
              <Route path="account" element={<AccountScreen />} />
              <Route element={<RequireLibrarian />}>
                <Route path="dashboard" element={<DashboardScreen />} />
                <Route path="manage-books" element={<ManageBooksScreen />} />
                <Route path="borrowings" element={<BorrowingsScreen />} />
                <Route path="users" element={<UsersScreen />} />
              </Route>
            </Route>
            <Route path="*" element={<RoleHome />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AppProvider>
  </StrictMode>,
);
