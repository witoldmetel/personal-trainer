import { useState } from 'react'
import { GitHubMark } from '@/components/github-mark'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

type SampleSet = {
  exercise: string
  target: string
  set: number
  reps: string
  weight: string
  last: string
  filled: boolean
  first: boolean
  span: number
}

const SAMPLE_SETS: SampleSet[] = [
  {
    exercise: 'Bench press',
    target: 'Target 3×5',
    set: 1,
    reps: '5',
    weight: '80',
    last: '80×5',
    filled: true,
    first: true,
    span: 3,
  },
  {
    exercise: 'Bench press',
    target: '',
    set: 2,
    reps: '5',
    weight: '80',
    last: '80×5',
    filled: true,
    first: false,
    span: 0,
  },
  {
    exercise: 'Bench press',
    target: '',
    set: 3,
    reps: '4',
    weight: '80',
    last: '80×5',
    filled: true,
    first: false,
    span: 0,
  },
  {
    exercise: 'Overhead press',
    target: 'Target 3×6',
    set: 1,
    reps: '6',
    weight: '40',
    last: '40×6',
    filled: true,
    first: true,
    span: 2,
  },
  {
    exercise: 'Overhead press',
    target: '',
    set: 2,
    reps: '',
    weight: '',
    last: '40×6',
    filled: false,
    first: false,
    span: 0,
  },
]

const SAMPLE_DAYS = [
  { date: 'Sat, 22 Nov 2026', day: 'Push', sets: '12 sets' },
  { date: 'Thu, 20 Nov 2026', day: 'Pull', sets: '14 sets' },
  { date: 'Tue, 18 Nov 2026', day: 'Legs', sets: '11 sets' },
]

const SAMPLE_BARS = [
  { label: '18 Nov', value: 48 },
  { label: '20 Nov', value: 72 },
  { label: '22 Nov', value: 64 },
  { label: '25 Nov', value: 80 },
  { label: '27 Nov', value: 56 },
]

const QUESTIONS = [
  {
    q: 'Who can sign in?',
    a: 'One GitHub account, allowlisted. This is a single-user log.',
  },
  {
    q: 'What gets stored?',
    a: 'Date, program day, exercise, set number, reps, and weight in kilograms.',
  },
  {
    q: 'How does last time work?',
    a: 'Each row shows the first filled set from the previous time you did that lift.',
  },
  {
    q: 'Can I bring Excel?',
    a: 'Import a tall log or Average To Jacked Day 1 to 4 sheets.',
  },
]

function GitHubButton({
  className,
  size = 'default',
  variant = 'default',
  showError = true,
}: {
  className?: string
  size?: 'default' | 'lg'
  variant?: 'default' | 'outline'
  showError?: boolean
}) {
  const { signInWithGitHub, error } = useAuth()
  const [pending, setPending] = useState(false)

  return (
    <div>
      <Button
        type="button"
        variant={variant}
        className={cn(
          'active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55',
          size === 'lg' && 'h-12 min-h-12 px-5 text-base',
          className,
        )}
        disabled={pending}
        onClick={() => {
          setPending(true)
          void signInWithGitHub().finally(() => setPending(false))
        }}
      >
        <GitHubMark />
        {pending ? 'Redirecting…' : 'Continue with GitHub'}
      </Button>
      {showError && error ? (
        <p className="mt-2 min-h-5 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function SampleLedger() {
  return (
    <div className="panel overflow-x-auto">
      <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
        <p className="text-sm font-medium">Push</p>
        <p className="measured text-xs text-cool">Sat, 22 Nov 2026</p>
      </div>
      <table className="ledger">
        <thead>
          <tr className="border-b border-rule">
            <th className="field-label px-4 py-2.5 font-medium">Exercise</th>
            <th className="field-label whitespace-nowrap px-3 py-2.5 font-medium">
              Set
            </th>
            <th className="field-label whitespace-nowrap px-3 py-2.5 font-medium">
              Reps
            </th>
            <th className="field-label whitespace-nowrap px-3 py-2.5 font-medium">
              Weight (kg)
            </th>
            <th className="field-label whitespace-nowrap px-4 py-2.5 font-medium">
              Last time
            </th>
          </tr>
        </thead>
        <tbody>
          {SAMPLE_SETS.map((row) => (
            <tr
              key={`${row.exercise}-${row.set}`}
              className={cn(
                row.first && 'border-t border-rule',
                row.filled && 'bg-ok-soft',
              )}
            >
              {row.first ? (
                <td
                  rowSpan={row.span}
                  className="border-r border-rule bg-paper-2 px-4 py-3 align-top"
                >
                  <div className="font-medium">{row.exercise}</div>
                  <div className="measured mt-0.5 text-xs text-muted-foreground">
                    {row.target}
                  </div>
                </td>
              ) : null}
              <td className="measured px-3 py-2 text-muted-foreground">{row.set}</td>
              <td className="px-2 py-1">
                <input
                  readOnly
                  value={row.reps}
                  aria-label={`Reps for ${row.exercise} set ${row.set}`}
                  className="cell-input"
                />
              </td>
              <td className="px-2 py-1">
                <input
                  readOnly
                  value={row.weight}
                  aria-label={`Weight for ${row.exercise} set ${row.set}`}
                  className="cell-input"
                />
              </td>
              <td className="measured whitespace-nowrap px-4 py-2 text-cool">
                {row.last}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const LAST_TIME_ROWS = [
  { set: 1, now: '5 × 80', last: '5 × 80', filled: true },
  { set: 2, now: '5 × 80', last: '5 × 80', filled: true },
  { set: 3, now: '4 × 80', last: '5 × 80', filled: true },
]

function LastTimePinned() {
  return (
    <div className="panel overflow-hidden">
      <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
        <p className="text-sm font-medium">Bench press</p>
        <p className="measured text-xs text-cool">Push, Sat, 22 Nov 2026</p>
      </div>
      <table className="ledger">
        <thead>
          <tr className="border-b border-rule">
            <th className="field-label whitespace-nowrap px-4 py-2.5 font-medium">
              Set
            </th>
            <th className="field-label whitespace-nowrap px-4 py-2.5 font-medium">
              This session
            </th>
            <th className="field-label whitespace-nowrap px-4 py-2.5 font-medium">
              Last time
            </th>
          </tr>
        </thead>
        <tbody>
          {LAST_TIME_ROWS.map((row) => (
            <tr key={row.set} className={cn(row.filled && 'bg-ok-soft')}>
              <td className="measured px-4 py-3 text-muted-foreground">{row.set}</td>
              <td className="measured px-4 py-3">{row.now}</td>
              <td className="measured whitespace-nowrap px-4 py-3 text-cool">
                {row.last}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SampleVolume() {
  const max = Math.max(...SAMPLE_BARS.map((bar) => bar.value))
  return (
    <div className="panel p-4">
      <p className="text-sm font-medium">Session volume</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Sample bars inside the product. Not a claim.
      </p>
      <ul className="mt-6 flex h-40 items-end gap-2">
        {SAMPLE_BARS.map((bar) => (
          <li key={bar.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <div
              className="w-full max-w-10 rounded-t-[var(--radius-inner)]"
              style={{
                height: `${(bar.value / max) * 100}%`,
                background:
                  'linear-gradient(to bottom, var(--chart-1-hi), var(--chart-1))',
              }}
            />
            <span className="measured text-xs text-muted-foreground">{bar.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function LandingPage() {
  return (
    <div className="landing bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-rule bg-paper-3">
        <div className="container flex h-14 items-center justify-between gap-4">
          <a href="#top" className="text-sm font-medium">
            Personal Trainer
          </a>
          <GitHubButton variant="outline" showError={false} />
        </div>
      </header>

      <main id="top">
        <section className="container landing-hero">
          <div>
            <h1>Log today’s sets in one table</h1>
            <p className="lead mt-4">
              Last time sits next to the weight you type.
            </p>
            <div className="mt-8">
              <GitHubButton size="lg" />
            </div>
          </div>
          <figure
            className="min-w-0"
            data-slot="hero"
            data-kind="product"
            data-alt="Today’s set logger with last-time load"
          >
            <SampleLedger />
            <figcaption className="mt-3 text-sm text-muted-foreground">
              Today’s logger. Sample Push day, not live data.
            </figcaption>
          </figure>
        </section>

        <section className="landing-section">
          <div className="container grid items-start gap-10 min-[60rem]:grid-cols-12 min-[60rem]:gap-x-8">
            <div className="min-[60rem]:col-span-5 min-[60rem]:sticky min-[60rem]:top-24">
              <h2>Last time stays in the row</h2>
              <p className="mt-4 max-w-[36ch] text-muted-foreground">
                Each lift shows the first filled set from the previous session, so
                load can move up without opening History.
              </p>
            </div>
            <figure
              className="min-[60rem]:col-span-7"
              data-slot="last-time"
              data-kind="product"
              data-alt="This session against last time for Bench press"
            >
              <LastTimePinned />
            </figure>
          </div>
        </section>

        <section className="landing-section border-t border-rule">
          <div className="container">
            <h2>Past sessions as a list</h2>
            <p className="lead mt-3">Open a day. Edit a mistyped set.</p>
            <figure
              className="mt-10"
              data-slot="history"
              data-kind="product"
              data-alt="History list of sample sessions"
            >
              <div className="panel divide-y divide-border">
                {SAMPLE_DAYS.map((row) => (
                  <div
                    key={row.date}
                    className="flex min-h-11 items-center gap-4 px-4 py-2.5"
                  >
                    <span className="measured w-44 text-sm font-medium">{row.date}</span>
                    <span className="measured flex-1 text-sm text-muted-foreground">
                      {row.day}, {row.sets}
                    </span>
                  </div>
                ))}
              </div>
            </figure>
          </div>
        </section>

        <section className="landing-section">
          <div className="container grid items-center gap-10 min-[60rem]:grid-cols-12">
            <div className="min-[60rem]:col-span-5 min-[60rem]:col-start-8 min-[60rem]:row-start-1">
              <h2>Volume as a reading</h2>
              <p className="mt-4 max-w-[36ch] text-muted-foreground">
                Volume bars use apricot; the trend line uses periwinkle.
                Filters stay on Charts: range, program day, exercise.
              </p>
            </div>
            <figure
              className="min-[60rem]:col-span-6 min-[60rem]:col-start-1 min-[60rem]:row-start-1"
              data-slot="charts"
              data-kind="product"
              data-alt="Sample session volume bars"
            >
              <SampleVolume />
            </figure>
          </div>
        </section>

        <section className="landing-section border-t border-rule">
          <div className="container grid gap-8 min-[60rem]:grid-cols-12">
            <h2 className="min-[60rem]:col-span-4">What a row holds</h2>
            <dl className="divide-y divide-border border-y border-rule min-[60rem]:col-span-8">
              {(
                [
                  ['Date', 'One calendar day is one session.'],
                  ['Program day', 'The split day, in the order you set.'],
                  ['Exercise', 'Name, target sets and reps, weight or none.'],
                  ['The set', 'Set number, reps, kilograms, last time.'],
                ] as const
              ).map(([term, line]) => (
                <div
                  key={term}
                  className="grid gap-2 py-6 min-[60rem]:grid-cols-12 min-[60rem]:items-baseline"
                >
                  <dt className="font-medium min-[60rem]:col-span-4">
                    {term}
                  </dt>
                  <dd className="text-muted-foreground min-[60rem]:col-span-8">
                    {line}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="landing-section">
          <div className="container grid gap-8 min-[60rem]:grid-cols-12">
            <h2 className="min-[60rem]:col-span-4">Questions</h2>
            <dl className="divide-y divide-border border-y border-rule min-[60rem]:col-span-8">
              {QUESTIONS.map((item) => (
                <div key={item.q} className="py-6">
                  <dt className="font-medium">{item.q}</dt>
                  <dd className="mt-2 text-muted-foreground">{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="landing-band">
          <div className="container flex flex-col items-start gap-6 min-[60rem]:flex-row min-[60rem]:items-end min-[60rem]:justify-between">
            <div>
              <h2>Start today’s session</h2>
              <p className="lead mt-3">Sign in, pick a program day, type.</p>
            </div>
            <GitHubButton size="lg" />
          </div>
        </section>
      </main>

      <footer className="border-t border-rule py-16">
        <div className="container">
          <p className="text-2xl font-medium">Personal Trainer</p>
          <p className="mt-3 max-w-[40ch] text-sm text-muted-foreground">
            A home-gym log that replaced a spreadsheet. Screens above use sample
            rows so the table can be shown without a signed-in session.
          </p>
        </div>
      </footer>
    </div>
  )
}
