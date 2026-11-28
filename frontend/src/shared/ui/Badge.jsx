const TONES = {
  success: {
    badge: 'bg-theme-success-bg border-theme-success-border text-theme-success',
    dot: 'bg-theme-success',
  },
  warning: {
    badge: 'bg-theme-warning-bg border-theme-warning-border text-theme-warning',
    dot: 'bg-theme-warning',
  },
  error: {
    badge: 'bg-theme-error-bg border-theme-error-border text-theme-error',
    dot: 'bg-theme-error',
  },
  info: {
    badge: 'bg-accent-blue/10 border-accent-blue/35 text-accent-blue',
    dot: 'bg-accent-blue',
  },
  neutral: {
    badge: 'bg-surface-hover border-border-hover text-content-secondary',
    dot: 'bg-content-muted',
  },
  brand: {
    badge: 'bg-primary/10 border-primary/40 text-theme-primary',
    dot: 'bg-primary',
  },
  // What the analysis engine does, and nothing else.
  ai: {
    badge: 'bg-theme-ai-bg border-theme-ai-border text-theme-ai',
    dot: 'bg-theme-ai',
  },
};

/**
 * Reusable Badge component for status indicators (chip look)
 * @param {Object} props
 * @param {'success'|'warning'|'error'|'info'|'neutral'|'brand'|'ai'} props.variant - Badge tone
 * @param {'sm'|'md'|'lg'} props.size - Badge size
 * @param {React.ComponentType} props.icon - Optional icon component
 * @param {boolean} props.dot - Show dot indicator
 * @param {React.ReactNode} props.children - Badge content
 */
export const Badge = ({
  variant = 'neutral',
  size = 'md',
  icon: Icon,
  dot = false,
  className = '',
  children,
  ...props
}) => {
  const tone = TONES[variant] || TONES.neutral;

  const sizes = {
    sm: 'px-2 py-0.5 text-[0.7rem]',
    md: 'px-2 py-0.5 text-xs',
    lg: 'px-2.5 py-1 text-sm',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full border whitespace-nowrap ${tone.badge} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${tone.dot}`}></span>}
      {Icon && <Icon className="w-3 h-3" />}
      {children}
    </span>
  );
};
