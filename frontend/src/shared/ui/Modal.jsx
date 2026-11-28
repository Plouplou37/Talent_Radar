import { XMarkIcon } from '@heroicons/react/24/outline';
import { useEffect } from 'react';
import { modalStyles } from './styles';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

/**
 * A dialog over the page. Closes on Escape, on the backdrop and on its cross.
 * @param {Object} props
 * @param {boolean} props.open - Whether it shows
 * @param {Function} props.onClose - Asked to close
 * @param {React.ReactNode} props.title - Optional title of the header
 * @param {React.ReactNode} props.children - Body
 * @param {React.ReactNode} props.footer - Optional buttons, right-aligned
 * @param {'sm'|'md'|'lg'|'xl'} props.size - Width
 */
export const Modal = ({ open, onClose, title, children, footer, size = 'md' }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div
        className="fixed inset-0 modal-backdrop animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`${modalStyles.panel} ${SIZES[size] || SIZES.md} my-8`}
      >
        {title ? (
          <div className={modalStyles.header}>
            <h2 className={modalStyles.title}>{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className={modalStyles.close}
              aria-label="Close"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className={`${modalStyles.close} absolute right-3 top-3 z-10`}
            aria-label="Close"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        )}
        <div className="p-5">{children}</div>
        {footer && <div className={modalStyles.footer}>{footer}</div>}
      </div>
    </div>
  );
};
