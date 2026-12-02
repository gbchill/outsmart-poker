import {
  ArrowLeft,
  CircleCheck,
  Download,
  Maximize2,
  Share,
  Smartphone,
  Upload,
  WifiOff,
} from 'lucide-react'
import { AlertDialog } from 'radix-ui'
import { useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Page } from '../../app/AppShell.tsx'
import { Button } from '../../components/Button.tsx'
import { PlayingCard } from '../../components/PlayingCard.tsx'
import { Switch } from '../../components/Switch.tsx'
import { ThemePicker } from '../../components/ThemePreview.tsx'
import { parseCards } from '../../engine/cards.ts'
import { cn } from '../../lib/cn.ts'
import { formatInt } from '../../lib/format.ts'
import { backupFileName, exportBackup, parseBackup, type ImportResult } from '../../state/backup.ts'
import { DAILY_GOALS } from '../../state/goals.ts'
import { useInstall } from '../../state/install.ts'
import { localDate } from '../../state/progress-logic.ts'
import { progressData, useProgress } from '../../state/progress.ts'
import { useSettings } from '../../state/settings.ts'
import { toast } from '../../state/toasts.ts'

const PREVIEW = parseCards('As Kh Qd Jc')

export function SettingsPage() {
  return (
    <Page width="md">
      <Link
        to="/profile"
        className="-ml-2 mb-4 inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-[14px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
      >
        <ArrowLeft size={16} />
        Profile
      </Link>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Settings</h1>
      <div className="mt-6 divide-y divide-line rounded-xl border border-line bg-surface">
        <AppearanceSection />
        <DeckSection />
        <GoalSection />
      </div>
      <InstallCard />
      <h2 className="mb-3 mt-10 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">
        Your data
      </h2>
      <div className="divide-y divide-line rounded-xl border border-line bg-surface">
        <ExportSection />
        <ImportSection />
      </div>
      <h2 className="mb-3 mt-10 text-[13px] font-semibold uppercase tracking-[0.08em] text-red-text">
        Danger zone
      </h2>
      <div className="rounded-xl border border-red/30 bg-surface">
        <ResetSection />
      </div>
      <p className="mt-10 text-center text-[13px] leading-relaxed text-ink-3">
        Your progress is stored only in this browser. No accounts, no cookies: visits are counted
        anonymously with GoatCounter, and nothing that identifies you is collected.
        <br />
        Outsmart is for learning. No real-money gambling.
      </p>
    </Page>
  )
}

/** One setting: label and description on the left (desktop), the control on the right. */
function Row({
  title,
  description,
  htmlFor,
  children,
  stack,
}: {
  title: string
  description: ReactNode
  htmlFor?: string
  children: ReactNode
  /** Put the control under the text at every width (wide controls). */
  stack?: boolean
}) {
  return (
    <section
      className={cn(
        'flex flex-col gap-4 p-5 sm:p-6',
        !stack && 'sm:flex-row sm:items-center sm:justify-between sm:gap-8',
      )}
    >
      <div className="min-w-0 sm:max-w-[340px]">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-[15px] font-semibold">
            {title}
          </label>
        ) : (
          <h3 className="text-[15px] font-semibold">{title}</h3>
        )}
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{description}</p>
      </div>
      <div className={cn(!stack && 'shrink-0')}>{children}</div>
    </section>
  )
}

function AppearanceSection() {
  const theme = useSettings((s) => s.theme)
  const setTheme = useSettings((s) => s.setTheme)
  return (
    <Row title="Appearance" description="Follow your device, or keep Outsmart light or dark." stack>
      <ThemePicker value={theme} onChange={setTheme} />
    </Row>
  )
}

function DeckSection() {
  const fourColor = useSettings((s) => s.fourColorDeck)
  const setFourColor = useSettings((s) => s.setFourColorDeck)
  return (
    <Row
      title="Four-colour deck"
      htmlFor="four-color"
      description="Diamonds blue and clubs green, so a flush never hides in a quick glance."
    >
      <div className="flex items-center gap-5">
        <div className="flex gap-1.5" aria-hidden>
          {PREVIEW.map((c) => (
            <PlayingCard key={c} card={c} size="xs" />
          ))}
        </div>
        <Switch id="four-color" checked={fourColor} onCheckedChange={setFourColor} />
      </div>
    </Row>
  )
}

function GoalSection() {
  const goal = useProgress((s) => s.dailyGoal)
  const setGoal = useProgress((s) => s.setDailyGoal)
  return (
    <Row title="Daily goal" description="XP that fills the ring on the Learn page each day." stack>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Daily goal">
        {DAILY_GOALS.map((g) => {
          const on = goal === g.xp
          return (
            <button
              key={g.xp}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setGoal(g.xp)}
              className={cn(
                'flex flex-col items-start rounded-md border px-3 py-2.5 text-left transition-colors',
                on
                  ? 'border-brand bg-brand-soft shadow-[0_0_0_1px_var(--c-brand)]'
                  : 'border-line hover:border-line-strong hover:bg-raised',
              )}
            >
              <span className="text-[14px] font-semibold">{g.title}</span>
              <span className="num mt-0.5 text-[13px] text-ink-2">{g.xp} XP</span>
            </button>
          )
        })}
      </div>
    </Row>
  )
}

const BENEFITS = [
  { icon: WifiOff, text: 'Works offline' },
  { icon: Smartphone, text: 'Its own icon' },
  { icon: Maximize2, text: 'Opens full screen' },
]

/** Install Outsmart as an app: the browser prompt where there is one, the steps on iOS. */
function InstallCard() {
  const state = useInstall((s) => s.state)
  const install = useInstall((s) => s.install)
  if (state === 'unsupported') return null
  return (
    <section className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <div>
          <h2 className="text-[15px] font-semibold">
            {state === 'standalone' || state === 'installed' ? 'Installed' : 'Install Outsmart'}
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
            {state === 'standalone'
              ? 'You’re using the app. It opens full screen and works without a connection.'
              : state === 'installed'
                ? 'Open Outsmart from your home screen or dock. Your progress comes with it.'
                : state === 'ios'
                  ? 'Add it to your home screen: tap Share in Safari, then Add to Home Screen.'
                  : 'Add it to your home screen or dock. It opens like any other app.'}
          </p>
        </div>
        {state === 'available' ? (
          <Button
            className="shrink-0"
            onClick={async () => {
              if (await install()) toast({ tone: 'success', title: 'Outsmart installed' })
            }}
          >
            <Download size={16} />
            Install
          </Button>
        ) : state === 'ios' ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-raised text-ink-2">
            <Share size={18} aria-hidden />
          </span>
        ) : (
          <CircleCheck size={22} className="shrink-0 text-brand-text" aria-hidden />
        )}
      </div>
      {state !== 'installed' && state !== 'standalone' ? (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="What you get">
          {BENEFITS.map((b) => (
            <li
              key={b.text}
              className="flex items-center gap-1.5 rounded-full border border-line bg-raised px-2.5 py-1 text-[12px] font-medium text-ink-2"
            >
              <b.icon size={13} aria-hidden />
              {b.text}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

function ExportSection() {
  const exportNow = () => {
    const now = new Date()
    const { theme, fourColorDeck } = useSettings.getState()
    const text = exportBackup(progressData(useProgress.getState()), { theme, fourColorDeck }, now)
    const name = backupFileName(localDate(now))
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast({ tone: 'success', title: 'Progress exported', detail: name })
  }
  return (
    <Row
      title="Export progress"
      description="Download a backup of your XP, streak, skill levels, review queue and settings."
    >
      <Button variant="secondary" onClick={exportNow}>
        <Download size={16} />
        Export
      </Button>
    </Row>
  )
}

function ImportSection() {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Extract<ImportResult, { ok: true }> | null>(null)
  const importData = useProgress((s) => s.importData)
  const importSettings = useSettings((s) => s.importSettings)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    const result = parseBackup(await file.text())
    if (input.current) input.current.value = ''
    if (result.ok) setPending(result)
    else setError(result.error)
  }

  const confirm = () => {
    if (!pending) return
    importData(pending.progress)
    if (pending.settings) importSettings(pending.settings)
    const skills = Object.keys(pending.progress.skills).length
    toast({
      tone: 'success',
      title: 'Progress imported',
      detail: `${formatInt(pending.progress.xp)} XP · ${skills} ${skills === 1 ? 'skill' : 'skills'}`,
    })
    setPending(null)
  }

  return (
    <Row
      title="Import progress"
      description={
        <>
          Load a backup file. It replaces what’s in this browser.
          {error ? (
            <span
              role="alert"
              className="mt-3 block rounded-md border border-amber/40 bg-amber-soft px-3 py-2 text-[13px] text-ink"
            >
              {error}
            </span>
          ) : null}
        </>
      }
    >
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        id="import-file"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <Button variant="secondary" onClick={() => input.current?.click()}>
        <Upload size={16} />
        Import
      </Button>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title="Replace your progress?"
        body={
          pending ? (
            <>
              The file has{' '}
              <span className="num font-semibold text-ink">
                {formatInt(pending.progress.xp)} XP
              </span>
              , {Object.keys(pending.progress.skills).length} skills and a{' '}
              {pending.progress.streak.best}-day best streak
              {pending.exportedAt
                ? `, exported ${new Date(pending.exportedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                : ''}
              . What’s in this browser now will be replaced.
            </>
          ) : null
        }
        action="Replace progress"
        onAction={confirm}
      />
    </Row>
  )
}

function ResetSection() {
  const [open, setOpen] = useState(false)
  const reset = useProgress((s) => s.reset)
  const navigate = useNavigate()
  return (
    <Row
      title="Reset progress"
      description="Delete your XP, streak, skill levels and review queue from this browser."
    >
      <Button
        variant="ghost"
        className="border border-red/40 text-red-text hover:bg-red-soft hover:text-red-text"
        onClick={() => setOpen(true)}
      >
        Reset progress
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Reset all progress?"
        body="Your XP, streak, skill levels and review queue will be deleted from this browser. You can’t undo this. Export a backup first if you might want it back."
        action="Reset progress"
        destructive
        onAction={() => {
          reset()
          toast({ tone: 'info', title: 'Progress reset', detail: 'Starting fresh.' })
          navigate('/welcome')
        }}
      />
    </Row>
  )
}

/** A confirm step: a bottom sheet on phones, a centred dialog on larger screens. */
function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  action,
  onAction,
  destructive,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  body: ReactNode
  action: string
  onAction: () => void
  destructive?: boolean
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] data-[state=open]:animate-[fade-in_150ms_ease-out]" />
        <AlertDialog.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 rounded-t-xl border border-line bg-surface p-6 shadow-pop data-[state=open]:animate-[sheet-up_220ms_cubic-bezier(.2,.9,.3,1)] sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[420px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <AlertDialog.Title className="text-[20px] font-semibold tracking-tight">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] leading-relaxed text-ink-2">
            {body}
          </AlertDialog.Description>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
            <AlertDialog.Action asChild>
              <Button
                size="lg"
                block
                onClick={onAction}
                variant={destructive ? 'danger' : 'primary'}
              >
                {action}
              </Button>
            </AlertDialog.Action>
            <AlertDialog.Cancel asChild>
              <Button size="lg" variant="ghost" block>
                Cancel
              </Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
