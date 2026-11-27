import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
  type FC,
} from 'react';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';

export type ToastType = 'info' | 'error' | 'success';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Notification Container (Fixed above bottom player bar) */}
      <div className="fixed bottom-24 right-6 z-[9999] flex flex-col gap-2 max-w-sm pointer-events-none select-none">
        {toasts.map((toast) => {
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xl text-xs font-medium text-[var(--color-text)] animate-in fade-in slide-in-from-bottom-3 duration-200"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {toast.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-text)] flex-shrink-0" />
                )}
                {toast.type === 'error' && (
                  <AlertCircle className="w-4 h-4 text-[var(--color-error)] flex-shrink-0" />
                )}
                {toast.type === 'info' && (
                  <Info className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
                )}
                <span className="leading-snug break-words">{toast.message}</span>
              </div>

              <button
                onClick={() => removeToast(toast.id)}
                className="p-1 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors flex-shrink-0"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
