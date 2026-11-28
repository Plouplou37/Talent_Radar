import { Toaster } from 'react-hot-toast';

/** Toasts, in the colours of the theme. */
export const AppToaster = () => (
  <Toaster
    position="bottom-right"
    toastOptions={{
      duration: 3500,
      style: {
        background: 'var(--color-surface-elevated)',
        color: 'var(--color-text)',
        border: '1px solid var(--color-border-hover)',
        borderRadius: '10px',
        fontSize: '0.875rem',
      },
      success: { iconTheme: { primary: 'var(--color-success)', secondary: '#0b0e13' } },
      error: { iconTheme: { primary: 'var(--color-error)', secondary: '#0b0e13' } },
    }}
  />
);
