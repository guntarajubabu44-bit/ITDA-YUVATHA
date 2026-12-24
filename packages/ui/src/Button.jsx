const variants = {
  primary: 'bg-accent text-on-accent hover:bg-accent/90 focus-visible:ring-focus',
  secondary:
    'border border-border bg-surface text-text-primary hover:bg-surface-muted focus-visible:ring-focus',
  danger: 'bg-terracotta-700 text-white hover:bg-terracotta-800 focus-visible:ring-danger',
}

export function Button({ type = 'button', variant = 'primary', className = '', ...props }) {
  return (
    <button
      type={type}
      className={`min-h-touch rounded-xl px-4 py-2 font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant] || variants.primary} ${className}`.trim()}
      {...props}
    />
  )
}
