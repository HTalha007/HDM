/**
 * Accessible toast notification component for errors, warnings, and room-cleared celebrations.
 */
export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  message: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

const BORDER_BY_VARIANT: Record<ToastVariant, string> = {
  info: 'border-l-accent-warm',
  success: 'border-l-success-lit',
  warning: 'border-l-severity-medium',
  error: 'border-l-severity-heavy',
};

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
      className={`fixed bottom-5 right-5 z-50 max-w-md rounded-lg bg-surface-dark border border-border-subtle border-l-4 ${BORDER_BY_VARIANT[toast.variant]} px-4 py-3 shadow-2xl flex items-start gap-3`}
    >
      <p className="text-sm text-text-primary leading-relaxed flex-1">
        {toast.message}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-text-secondary hover:text-text-primary text-sm px-1.5 py-0.5 rounded"
      >
        ×
      </button>
    </div>
  );
}
