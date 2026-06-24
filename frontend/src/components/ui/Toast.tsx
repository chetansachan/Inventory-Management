import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CheckIcon, CloseIcon, AlertIcon } from './icons';
import { cn } from '@/lib/cn';

type ToastTone = 'success' | 'danger' | 'info';

interface ToastInput {
  title: string;
  message?: string;
  tone?: ToastTone;
  duration?: number;
}

interface ToastRecord extends ToastInput {
  id: number;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider');
  return value;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextId = useRef(0);

  const notify = useCallback((input: ToastInput) => {
    nextId.current += 1;
    setToasts((current) => [...current, { ...input, id: nextId.current, tone: input.tone ?? 'info' }]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 grid w-[calc(100vw-var(--spacing-10))] max-w-prose gap-2">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastRecord;
  onDismiss: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration ?? 6000);
    return () => clearTimeout(timer);
  }, [paused, onDismiss, toast.id, toast.duration]);

  const Icon = toast.tone === 'success' ? CheckIcon : toast.tone === 'danger' ? AlertIcon : CheckIcon;

  return (
    <div
      role={toast.tone === 'danger' ? 'alert' : 'status'}
      aria-live={toast.tone === 'danger' ? 'assertive' : 'polite'}
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        'pointer-events-auto flex items-start gap-3 rounded-lg border bg-surface p-3.5 shadow-1 transition-all',
        toast.tone === 'danger' && 'border-danger/40',
        toast.tone === 'success' && 'border-success/40',
        toast.tone === 'info' && 'border-line-strong',
      )}
    >
      <Icon
        className={cn(
          'mt-0.5 size-4 shrink-0',
          toast.tone === 'danger' && 'text-danger',
          toast.tone === 'success' && 'text-success',
          toast.tone === 'info' && 'text-link-bright',
        )}
      />
      <div className="grid flex-1 gap-0.5">
        <p className="text-sm font-medium text-ink">{toast.title}</p>
        {toast.message ? <p className="text-xs text-ink-subtle">{toast.message}</p> : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="min-h-control rounded-xs p-1.5 text-ink-subtle transition-colors hover:bg-accent hover:text-ink"
      >
        <CloseIcon className="size-3.5" />
      </button>
    </div>
  );
}
