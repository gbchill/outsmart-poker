import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useRef } from 'react'
import { HAND_RANKINGS, TIE_RULE, madeCards, oneInFive } from '../curriculum/data/hand-rankings.ts'
import { cn } from '../lib/cn.ts'
import { IconButton } from './Button.tsx'
import { PlayingCard } from './PlayingCard.tsx'

/**
 * A card that isn't part of the hand itself. Faded by a theme token rather
 * than the table's `dim` state, which is tuned for dark felt and nearly
 * disappears on a white sheet.
 */
const KICKER = 'opacity-[var(--c-kicker-opacity)] saturate-[.4]'

/**
 * The hand-rankings ladder: nine hands, strongest first, each with its rule
 * and an example. Cards that aren't part of the hand itself are dimmed.
 *
 * `compact` is the reference sheet in lessons (name, a few words, small
 * cards on one row). `detailed` is the page under Tools: the full sentence,
 * bigger cards and how often five cards make the hand.
 */
export function HandRankingsList({
  density = 'compact',
  className,
}: {
  density?: 'compact' | 'detailed'
  className?: string
}) {
  const detailed = density === 'detailed'
  return (
    <ol className={cn('flex flex-col', className)}>
      {HAND_RANKINGS.map((hand, i) => {
        const made = madeCards(hand.example)
        return (
          <li
            key={hand.category}
            className={cn(
              'flex gap-3 border-t border-line first:border-t-0',
              detailed ? 'flex-col py-4 sm:flex-row sm:items-center sm:gap-5' : 'items-center py-2',
            )}
          >
            <div className="flex min-w-0 flex-1 gap-3">
              <span className="num w-4 shrink-0 pt-px text-[13px] text-ink-3" aria-hidden>
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-[15px] font-semibold leading-tight">{hand.name}</h3>
                  {detailed ? (
                    <span className="num shrink-0 text-[13px] text-ink-3 sm:hidden">
                      {oneInFive(hand.category)}
                    </span>
                  ) : null}
                </div>
                <p
                  className={cn(
                    'mt-0.5 text-ink-2',
                    detailed
                      ? 'text-pretty text-[14px] leading-relaxed'
                      : 'text-[13px] leading-snug',
                  )}
                >
                  {detailed ? hand.detail : hand.rule}
                </p>
              </div>
            </div>
            <div className={cn('flex shrink-0', detailed ? 'gap-1.5 pl-7 sm:pl-0' : 'gap-[3px]')}>
              {hand.example.map((card) => (
                <PlayingCard
                  key={card}
                  card={card}
                  size={detailed ? 'sm' : 'xs'}
                  className={made.includes(card) ? undefined : KICKER}
                />
              ))}
            </div>
            {detailed ? (
              <span className="num hidden w-[92px] shrink-0 text-right text-[13px] text-ink-2 sm:block">
                {oneInFive(hand.category)}
              </span>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * The chart as a reference you can open over a lesson: a bottom sheet on
 * phones, a centred dialog on wider screens. Opening it records nothing.
 */
export function HandRankingsSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // Opened from more than one button, so there is no single trigger for Radix
  // to hand focus back to: remember whichever control opened it.
  const opener = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out]" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-xl border border-line bg-surface shadow-pop outline-none data-[state=open]:animate-[sheet-up_220ms_cubic-bezier(.2,.9,.3,1)] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[90dvh] sm:w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl"
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            opener.current?.focus()
          }}
        >
          <div className="flex items-start justify-between gap-4 px-5 pb-1 pt-4">
            <div>
              <Dialog.Title className="text-[20px] font-semibold tracking-tight">
                Hand rankings
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[13px] text-ink-2">
                Strongest first. Faded cards only break ties.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <IconButton label="Close hand rankings" className="-mr-2">
                <X size={20} />
              </IconButton>
            </Dialog.Close>
          </div>
          <div className="pb-safe min-h-0 overflow-y-auto overscroll-contain px-5">
            <HandRankingsList />
            <p className="border-t border-line py-3 text-[13px] leading-relaxed text-ink-2">
              {TIE_RULE}
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
