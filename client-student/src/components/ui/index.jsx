import { forwardRef, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  X,
} from 'lucide-react'

const cx = (...classes) => classes.filter(Boolean).join(' ')

const buttonStyles = {
  primary: 'bg-forest-600 text-white shadow-sm hover:bg-forest-700 focus-visible:ring-forest-500',
  secondary: 'bg-saffron-100 text-ink hover:bg-saffron-200 focus-visible:ring-saffron-500',
  outline:
    'border border-forest-200 bg-white text-forest-800 hover:border-forest-400 hover:bg-forest-50 focus-visible:ring-forest-500',
  ghost: 'text-forest-800 hover:bg-forest-50 focus-visible:ring-forest-500',
  danger: 'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-500',
}

const buttonSizes = {
  sm: 'min-h-11 px-4 text-sm',
  md: 'min-h-12 px-5 text-sm',
  lg: 'min-h-14 px-6 text-base',
  icon: 'h-11 w-11 p-0',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  ...props
}) {
  const isDisabled = disabled || loading
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55',
        buttonStyles[variant],
        buttonSizes[size],
        className,
      )}
      disabled={isDisabled}
      {...props}
    >
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}

export const Input = forwardRef(function Input(
  { label, hint, error, id, className, ...props },
  ref,
) {
  const generatedId = useRef(`input-${Math.random().toString(36).slice(2, 9)}`)
  const inputId = id || generatedId.current
  const describedBy =
    [hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cx(
          'min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-ink placeholder:text-slate-500 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20 disabled:bg-slate-100',
          error && 'border-red-600 focus:border-red-600 focus:ring-red-600/20',
          className,
        )}
        {...props}
      />
      {hint && (
        <p id={`${inputId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
})

export function PasswordInput({ label, ...props }) {
  const [visible, setVisible] = useState(false)
  const { t } = useTranslation()
  return (
    <div className="relative">
      <Input label={label} type={visible ? 'text' : 'password'} className="pr-14" {...props} />
      <button
        type="button"
        className="absolute right-1 top-[2.1rem] grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        aria-label={visible ? t('ui.hidePassword') : t('ui.showPassword')}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? (
          <EyeOff className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Eye className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

export const Select = forwardRef(function Select(
  { label, options = [], placeholder, hint, error, id, className, ...props },
  ref,
) {
  const generatedId = useRef(`select-${Math.random().toString(36).slice(2, 9)}`)
  const selectId = id || generatedId.current
  const describedBy =
    [hint && `${selectId}-hint`, error && `${selectId}-error`].filter(Boolean).join(' ') ||
    undefined
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cx(
          'min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-ink focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20',
          error && 'border-red-600 focus:border-red-600 focus:ring-red-600/20',
          className,
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${selectId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${selectId}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
})

export function MultiSelect({ label, options = [], value = [], onChange, name, className }) {
  const { t } = useTranslation()
  const toggle = (optionValue) => {
    const updated = value.includes(optionValue)
      ? value.filter((item) => item !== optionValue)
      : [...value, optionValue]
    onChange?.(updated)
  }
  return (
    <fieldset className={cx('space-y-2', className)}>
      {label && <legend className="mb-1 text-sm font-semibold text-ink">{label}</legend>}
      {options.length === 0 ? (
        <p className="text-sm text-muted">{t('ui.noOptions')}</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <label
              key={option.value}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm text-ink hover:border-forest-400"
            >
              <input
                type="checkbox"
                name={name}
                value={option.value}
                checked={value.includes(option.value)}
                onChange={() => toggle(option.value)}
                className="h-5 w-5 rounded border-slate-400 text-forest-600 focus:ring-forest-600"
              />
              {option.label}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  )
}

export const Textarea = forwardRef(function Textarea(
  { label, hint, error, id, className, ...props },
  ref,
) {
  const generatedId = useRef(`textarea-${Math.random().toString(36).slice(2, 9)}`)
  const textareaId = id || generatedId.current
  const describedBy =
    [hint && `${textareaId}-hint`, error && `${textareaId}-error`].filter(Boolean).join(' ') ||
    undefined
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={textareaId} className="block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={textareaId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cx(
          'min-h-28 w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-ink placeholder:text-slate-500 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20',
          error && 'border-red-600 focus:border-red-600 focus:ring-red-600/20',
          className,
        )}
        {...props}
      />
      {hint && (
        <p id={`${textareaId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${textareaId}-error`} className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
})

export function Checkbox({ label, id, className, ...props }) {
  const generatedId = useRef(`checkbox-${Math.random().toString(36).slice(2, 9)}`)
  const checkboxId = id || generatedId.current
  return (
    <label
      htmlFor={checkboxId}
      className={cx('flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink', className)}
    >
      <input
        id={checkboxId}
        type="checkbox"
        className="h-5 w-5 rounded border-slate-400 text-forest-600 focus:ring-forest-600"
        {...props}
      />
      <span>{label}</span>
    </label>
  )
}

export function RadioGroup({ label, options = [], name, value, onChange, className }) {
  return (
    <fieldset className={cx('space-y-2', className)}>
      {label && <legend className="mb-1 text-sm font-semibold text-ink">{label}</legend>}
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm text-ink hover:border-forest-400"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={(event) => onChange?.(event.target.value)}
              className="h-5 w-5 border-slate-400 text-forest-600 focus:ring-forest-600"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function DatePicker({ label, id, className, ...props }) {
  const generatedId = useRef(`date-${Math.random().toString(36).slice(2, 9)}`)
  const dateId = id || generatedId.current
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={dateId} className="block text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <input
        id={dateId}
        type="date"
        className={cx(
          'min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-ink focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20',
          className,
        )}
        {...props}
      />
    </div>
  )
}

function useDialogEscape(open, onClose, ref) {
  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.()
      if (event.key === 'Tab' && ref.current) {
        const focusable = ref.current.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        if (!focusable.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    const previousFocus = document.activeElement
    ref.current
      ?.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ?.focus()
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus?.()
    }
  }, [open, onClose, ref])
}

export function Modal({ open, onClose, title, children, footer }) {
  const { t } = useTranslation()
  const dialogRef = useRef(null)
  useDialogEscape(open, onClose, dialogRef)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="modal-heading" className="text-xl font-bold text-ink">
            {title}
          </h2>
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            onClick={onClose}
            aria-label={t('ui.close')}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4 text-muted">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-3">{footer}</div>}
      </section>
    </div>
  )
}

export function Drawer({ open, onClose, title, children }) {
  const { t } = useTranslation()
  const drawerRef = useRef(null)
  useDialogEscape(open, onClose, drawerRef)
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-heading"
        className="ml-auto flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 id="drawer-heading" className="text-xl font-bold text-ink">
            {title}
          </h2>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
            onClick={onClose}
            aria-label={t('ui.close')}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto py-5 text-muted">{children}</div>
      </aside>
    </div>
  )
}

export function Badge({ variant = 'default', children, className }) {
  const variants = {
    default: 'bg-slate-100 text-slate-700',
    success: 'bg-forest-100 text-forest-800',
    warning: 'bg-saffron-100 text-saffron-700',
    danger: 'bg-red-100 text-red-800',
    outline: 'border border-slate-300 text-slate-700',
  }
  return (
    <span
      className={cx(
        'inline-flex min-h-7 items-center rounded-full px-3 py-1 text-xs font-bold',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Card({ className, children, ...props }) {
  return (
    <div
      className={cx(
        'rounded-2xl border border-slate-100 bg-white p-4 shadow-card sm:p-5',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function Tabs({ tabs, value, onChange, children, className }) {
  const { t } = useTranslation()
  const handleTabKeyDown = (event, index) => {
    if (!tabs.length) return
    let nextIndex = index
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = tabs.length - 1
    else return
    event.preventDefault()
    onChange(tabs[nextIndex].value)
    event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[nextIndex]?.focus()
  }
  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={t('styleguide.components')}
        className="flex gap-2 overflow-x-auto border-b border-slate-200"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.value}
            id={`tab-${tab.value}`}
            type="button"
            role="tab"
            aria-selected={value === tab.value}
            aria-controls={`panel-${tab.value}`}
            tabIndex={value === tab.value ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={cx(
              'min-h-11 shrink-0 border-b-2 px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600',
              value === tab.value
                ? 'border-forest-600 text-forest-800'
                : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        id={`panel-${value}`}
        role="tabpanel"
        aria-labelledby={`tab-${value}`}
        tabIndex={0}
        className="pt-4"
      >
        {children}
      </div>
    </div>
  )
}

export function Skeleton({ className, label }) {
  const { t } = useTranslation()
  return (
    <div
      aria-label={label || t('styleguide.skeleton')}
      role="status"
      className={cx('animate-pulse rounded-xl bg-slate-200', className)}
    />
  )
}

export function Toast({ title, children, variant = 'success', onDismiss }) {
  const { t } = useTranslation()
  const isSuccess = variant === 'success'
  return (
    <div
      role="status"
      className="flex max-w-md items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft"
    >
      <span
        className={cx(
          'mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full',
          isSuccess ? 'bg-forest-100 text-forest-700' : 'bg-saffron-100 text-saffron-700',
        )}
        aria-hidden="true"
      >
        {isSuccess ? <Check className="h-5 w-5" /> : <Info className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-sm text-muted">{children}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          aria-label={t('ui.dismiss')}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

// headingLevel: these states usually sit right under the page <h1>, so they default to <h2>.
// Pass 3 (or lower) when one is nested inside a section that has its own <h2>.
export function EmptyState({ title, children, action, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`
  return (
    <div className="rounded-3xl border border-dashed border-forest-200 bg-forest-50/60 px-6 py-10 text-center">
      <span
        className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-forest-700 shadow-soft"
        aria-hidden="true"
      >
        <Info className="h-5 w-5" />
      </span>
      <Heading className="mt-4 text-lg font-bold text-ink">{title}</Heading>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ title, children, onRetry, headingLevel = 2 }) {
  const { t } = useTranslation()
  const Heading = `h${headingLevel}`
  return (
    <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-6 py-8 text-center">
      <span
        className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-red-700"
        aria-hidden="true"
      >
        <AlertCircle className="h-6 w-6" />
      </span>
      <Heading className="mt-4 text-lg font-bold text-ink">{title}</Heading>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{children}</p>
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          {t('styleguide.retry')}
        </Button>
      )}
    </div>
  )
}

export function Pagination({ currentPage, totalPages, onPageChange }) {
  const { t } = useTranslation()
  if (totalPages <= 1) return null
  return (
    <nav
      aria-label={t('styleguide.navigation')}
      className="flex items-center justify-between gap-3"
    >
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        aria-label={t('styleguide.previous')}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">{t('ui.previous')}</span>
      </Button>
      <p className="text-sm font-medium text-muted">
        {t('styleguide.page')} <span className="text-ink">{currentPage}</span> {t('styleguide.of')}{' '}
        {totalPages}
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        aria-label={t('styleguide.next')}
      >
        <span className="hidden sm:inline">{t('ui.next')}</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  )
}

export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel }) {
  const { t } = useTranslation()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('styleguide.cancel')}
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel || t('styleguide.confirmAction')}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  )
}
