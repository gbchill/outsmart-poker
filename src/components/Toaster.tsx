import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { Toast } from 'radix-ui'
import { cn } from '../lib/cn.ts'
import { useToasts, type ToastTone } from '../state/toasts.ts'

const ICONS: Record<ToastTone, typeof Info> = {
  success: CircleCheck,
  info: Info,
  warning: TriangleAlert,
}

const ICON_TONE: Record<ToastTone, string> = {
  success: 'text-brand-text',
  info: 'text-ink-2',
  warning: 'text-amber-text',
}

/**
 * Toasts: bottom-right on desktop, bottom-centre above the tab bar on
 * phones. Status icon, title, an optional line of detail and action, and a
 * close button. Announced politely to screen readers.
 */
export function Toaster() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <Toast.Provider swipeDirection="down" label="Notifications">
      {toasts.map((t) => {
        const Icon = ICONS[t.tone]
        return (
          <Toast.Root
            key={t.id}
            duration={t.duration}
            onOpenChange={(open) => {
              if (!open) dismiss(t.id)
            }}
            className={cn(
              'pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-line bg-raised p-4 shadow-pop',
              'data-[state=open]:animate-[sheet-up_220ms_cubic-bezier(.2,.9,.3,1)] data-[state=closed]:animate-[fade-in_120ms_ease-in_reverse]',
              'data-[swipe=move]:translate-y-[var(--radix-toast-swipe-move-y)] data-[swipe=end]:animate-[fade-in_120ms_ease-in_reverse]',
            )}
          >
            <Icon size={20} className={cn('mt-px shrink-0', ICON_TONE[t.tone])} aria-hidden />
            <div className="min-w-0 flex-1">
              <Toast.Title className="text-[14px] font-semibold text-ink">{t.title}</Toast.Title>
              {t.detail ? (
                <Toast.Description className="mt-0.5 break-words text-[13px] text-ink-2">
                  {t.detail}
                </Toast.Description>
              ) : null}
              {t.action ? (
                <Toast.Action altText={t.action.label} asChild>
                  <button
                    type="button"
                    onClick={t.action.onClick}
                    className="mt-2.5 inline-flex h-8 items-center rounded-sm bg-brand px-3 text-[13px] font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
                  >
                    {t.action.label}
                  </button>
                </Toast.Action>
              ) : null}
            </div>
            <Toast.Close
              aria-label="Dismiss"
              className="-m-1 grid size-7 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
            >
              <X size={16} />
            </Toast.Close>
          </Toast.Root>
        )
      })}
      <Toast.Viewport className="pointer-events-none fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-2 outline-none sm:inset-x-auto sm:right-6 sm:w-[380px] lg:bottom-6" />
    </Toast.Provider>
  )
}
