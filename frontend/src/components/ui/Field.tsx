import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AlertIcon } from './icons';
import { cn } from '@/lib/cn';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (aria: { 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}

export function Field({ id, label, hint, error, required, children }: FieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-medium tracking-wide text-ink">
        {label}
        {required ? <span className="text-xs font-normal text-ink-subtle"> (required)</span> : null}
      </label>

      {children({
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(error ? { 'aria-invalid': true } : {}),
      })}

      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-subtle">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-center gap-1.5 text-xs text-danger"
        >
          <AlertIcon className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

const controlClasses =
  'w-full min-h-control rounded-sm border border-line-strong bg-surface-muted px-3 text-sm text-ink placeholder:text-ink-subtle transition-all duration-fast hover:border-line-strong/80 focus:border-line-strong focus-visible:outline-2 focus-visible:outline-ring disabled:bg-surface disabled:text-ink-subtle/50 disabled:cursor-not-allowed aria-[invalid=true]:border-danger max-sm:min-h-touch';

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(controlClasses, className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn(controlClasses, 'pr-4', className)}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cn(controlClasses, 'py-2', className)} />;
}

export function Checkbox({
  id,
  label,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <input
        {...rest}
        id={id}
        type="checkbox"
        className="size-4 rounded-xs border border-line-strong bg-surface-muted accent-inverse focus-visible:outline-2 focus-visible:outline-ring"
      />
      <label htmlFor={id} className="text-sm text-ink select-none">
        {label}
      </label>
    </div>
  );
}
