import { useState } from 'react';
import { Eye, EyeOff, Library, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Navigate } from 'react-router-dom';

import { Book3D } from '../../components/Book3D';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { validateEmail, validatePassword, validateRequired } from '../../utils';

/**
 * Login / Register screen.
 * Role is chosen at registration. The first account can become admin.
 */
export function AuthScreen() {
  const { login, register, currentUser, initialized, loading, error, books, stats } = useApp();
  const toast = useToast();

  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('User'); // 'User' | 'Librarian' | 'Admin'
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});

  if (initialized && currentUser) {
    const isStaff = currentUser.role === 'Librarian' || currentUser.role === 'Admin';
    return <Navigate to={isStaff ? '/dashboard' : '/catalog'} replace />;
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!isLogin) {
      const nameErr = validateRequired(name, 'Name');
      if (nameErr) next.name = nameErr;
    }
    const emailErr = validateEmail(email);
    if (emailErr) next.email = emailErr;
    const pwErr = validatePassword(password);
    if (pwErr) next.password = pwErr;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (isLogin) {
      await login(email.trim(), password);
    } else {
      const message = await register({ userName: name.trim(), email: email.trim(), role }, password);
      toast(message);
    }
  };

  return (
    <main className="auth-page">
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand__inner">
          <span className="auth-brand__mark"><Library size={28} /></span>
          <p className="auth-brand__eyebrow">Library Management</p>
          <h2>The quiet place<br />for every book.</h2>
          <p>Browse the catalog, borrow for 14 days, and keep track of returns and fees. Everything is backed by your library database.</p>
          <div className="auth-shelf">
            {(books.length > 0
              ? books.slice(0, 3)
              : [
                  { bookId: 1, bookName: 'Great Expectations', author: 'Charles Dickens' },
                  { bookId: 2, bookName: 'Pride and Prejudice', author: 'Jane Austen' },
                  { bookId: 3, bookName: 'Effective Java', author: 'Joshua Bloch' },
                ]
            ).map((b) => (
              <Book3D key={b.bookId} book={b} size="xs" />
            ))}
          </div>
          <ul className="auth-brand__stats">
            <li><strong>{stats.books ?? books.length}</strong><span>book titles</span></li>
            <li><strong>{stats.users ?? 0}</strong><span>members</span></li>
            <li><strong>₹1</strong><span>per late day</span></li>
          </ul>
        </div>
      </aside>

      <div className="auth-panel">
        <div className="auth-box">
          <div className="auth-head">
            <span className="auth-logo"><Library size={26} strokeWidth={1.8} /></span>
            <p className="auth-eyebrow">Welcome</p>
            <h1>{isLogin ? 'Sign in' : 'Create account'}</h1>
            <p>
              {isLogin
                ? 'Use your library account to browse books, manage loans, and see what is due.'
                : 'Register to start borrowing books and tracking your reading from one place.'}
            </p>
          </div>

          <div className="segmented" role="tablist" aria-label="Login or register">
            <button type="button" role="tab" aria-selected={isLogin} className={isLogin ? 'is-active' : ''} onClick={() => setIsLogin(true)}>
              Login
            </button>
            <button type="button" role="tab" aria-selected={!isLogin} className={!isLogin ? 'is-active' : ''} onClick={() => setIsLogin(false)}>
              Register
            </button>
          </div>

          <form className="card auth-card" onSubmit={onSubmit} noValidate>
            {!isLogin && (
              <>
                <div className="field">
                  <label htmlFor="auth-name">Full name</label>
                  <div className="input-icon">
                    <UserIcon size={17} />
                    <input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
                  </div>
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </div>
                <div className="field">
                  <label htmlFor="auth-role">Account type</label>
                  <div className="input-icon">
                    <ShieldCheck size={17} />
                    <select id="auth-role" value={role} onChange={(e) => setRole(e.target.value)}>
                      <option value="User">Member</option>
                      <option value="Librarian">Request librarian access</option>
                      {(stats.users ?? 0) === 0 && <option value="Admin">Admin (first account)</option>}
                    </select>
                  </div>
                  {role === 'Librarian' && (stats.users ?? 0) > 0 && (
                    <span className="field-hint">Librarian access needs admin approval. You can use the app as a member until approved.</span>
                  )}
                </div>
              </>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <div className="input-icon">
                <Mail size={17} />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div className="input-icon">
                <Lock size={17} />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isLogin ? 'Enter your password' : 'Create a password'}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>

            <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={loading}>
              {loading ? 'Please wait...' : isLogin ? 'Sign in' : 'Create account'}
            </button>
          </form>

          {error && <p className="callout callout--warn auth-error" role="alert">{error}</p>}
          <p className="auth-note">
            {isLogin
              ? 'New here? Switch to Register. The first account you create can manage the library as admin.'
              : 'Already have an account? Switch to Login.'}
          </p>
        </div>
      </div>
    </main>
  );
}
