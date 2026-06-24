import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  block?: boolean;
  leadingIcon?: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-inverse text-ink-inverse hover:bg-inverse-hover active:bg-inverse-hover shadow-1 font-medium',
  secondary:
    'border border-line-strong bg-surface text-ink hover:bg-accent hover:border-line-strong active:bg-accent-strong font-normal',
  ghost:
    'bg-transparent text-ink-subtle hover:bg-accent hover:text-ink active:bg-accent-strong font-normal',
  destructive:
    'bg-danger text-ink hover:bg-danger-strong active:bg-danger-strong font-medium',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-control px-3 text-sm rounded-xs gap-1.5',
  md: 'min-h-control px-4 text-sm rounded-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  block = false,
  leadingIcon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-disabled={disabled || undefined}
      className={cn(
        'inline-flex items-center justify-center border border-transparent whitespace-nowrap select-none',
        'transition-all duration-fast active:scale-[0.98]',
        'focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2',
        'disabled:border-line-subtle disabled:bg-surface-muted disabled:text-ink-subtle/50 disabled:cursor-not-allowed disabled:active:scale-100',
        'max-sm:min-h-touch',
        VARIANTS[variant],
        SIZES[size],
        block && 'w-full',
        className,
      )}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="size-icon animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        leadingIcon
      )}
      <span className="truncate">{children}</span>
    </button>
  );
}
