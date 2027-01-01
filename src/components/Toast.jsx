import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

const ToastContext = createContext(() => {});

export const useToast = () => useContext(ToastContext);

/** Minimal toast (snackbar) — the web equivalent of the console's printed result strings. */
export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const timer = useRef(undefined);

  const show = useCallback((text) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 4500);
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      {message && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          <span>{message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setMessage(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </ToastContext>
  );
}
