/**
 * Accessible gothic-themed button primitive with WCAG AA contrast.
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    className = '',
    type = 'button',
    children,
    ...rest
  },
  ref
) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-accent-warm text-text-on-accent hover:bg-accent-warm-hover',
    secondary:
      'bg-surface-light text-text-primary border border-border-subtle hover:bg-hover-bg',
    ghost:
      'bg-transparent text-text-secondary hover:text-text-primary hover:bg-hover-bg',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
  };

  return (
    <button
      ref={ref}
      type={type}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});
