import { Check, CloudUpload, Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { buildProgramExport, downloadProgramExport } from '@/lib/export-file'
import {
  APP_FIELDS,
  type AppField,
  type ParsedSpreadsheet,
  parseUpload,
  remapTall,
} from '@/lib/import-file'
import { activeProgram } from '@/lib/program'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export function ImportPage() {
  const store = useStore()
  const { importHistory, programs } = store
  const program = activeProgram(programs)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [parsed, setParsed] = useState<ParsedSpreadsheet | null>(null)
  const [mapping, setMapping] = useState<Partial<Record<AppField, string>>>({})
  const [error, setError] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      const result = await parseUpload(file)
      setParsed(result)
      setMapping(result.guessed)
      setStep(result.kind === 'atj' ? 3 : 2)
    } catch {
      setError('Could not read that file. Try .xlsx or .csv.')
    }
  }

  const mappedRows =
    parsed?.kind === 'tall' && parsed.grid.length > 1
      ? remapTall(parsed.headers, parsed.grid.slice(1), mapping)
      : (parsed?.allRows ?? [])
  const preview = mappedRows.slice(0, 12)

  const steps = [
    { n: 1 as const, label: 'Upload' },
    { n: 2 as const, label: 'Map columns' },
    { n: 3 as const, label: 'Preview' },
  ]

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Import"
        subtitle={
          program
            ? `Adds sessions to ${program.name}. Export writes the same tall columns.`
            : 'Bring in your spreadsheet history.'
        }
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!program}
            onClick={() => {
              if (!program) return
              const built = buildProgramExport(store, program.id)
              if (!built || built.rows.length === 0) {
                toast.error('Nothing to export', {
                  description: 'Add a day and at least one lift first.',
                })
                return
              }
              downloadProgramExport(built)
              toast.success('Spreadsheet downloaded', {
                description: `${built.planCount} plan rows, ${built.historyCount} logged sets.`,
              })
            }}
          >
            <Download className="size-3.5" />
            Export
          </Button>
        }
      />

      <ol className="mb-6 flex items-center">
        {steps.map((item, index) => {
          const done = step > item.n
          const current = step === item.n
          return (
            <li key={item.n} className="flex items-center">
              {index > 0 ? (
                <span className="mx-3 hidden h-px w-16 bg-border sm:block" />
              ) : null}
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full text-xs font-semibold',
                  (done || current) && 'bg-primary text-primary-foreground',
                  !done && !current && 'bg-paper-3 text-muted-foreground',
                )}
              >
                {done ? <Check className="size-3.5" /> : item.n}
              </span>
              <span
                className={cn(
                  'ml-2 text-sm',
                  current ? 'font-medium' : 'text-muted-foreground',
                )}
              >
                {item.label}
              </span>
            </li>
          )
        })}
      </ol>

      {step === 1 ? (
        <div className="flex flex-col gap-3">
          <div className="panel p-4">
            <label
              htmlFor="import-file"
              className="flex min-h-[240px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border px-6 py-16 text-center transition-[border-color,background-color] duration-[var(--dur-micro)] ease-[var(--ease-out)] hover:border-rule-2 hover:bg-paper-3"
            >
              <CloudUpload className="size-8 text-primary" />
              <span className="text-sm font-semibold">
                Drop a file or click to browse
              </span>
              <span className="text-xs text-muted-foreground">
                .xlsx / .csv
              </span>
              <span className="max-w-sm text-xs text-muted-foreground">
                Tall log (one row per set) or Average To Jacked Day 1 to 4
                sheets. Export uses the tall columns; undated rows are the plan.
              </span>
              <Input
                id="import-file"
                type="file"
                accept=".xlsx,.xls,.csv,.html"
                className="hidden"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </label>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
      ) : null}

      {step === 2 && parsed ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            File: <span className="font-medium">{parsed.fileName}</span>
          </p>
          {parsed.headers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Match your spreadsheet columns, then preview.
            </p>
          ) : (
            <div className="panel">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">App field</th>
                    <th className="px-3 py-2 font-medium">
                      Spreadsheet column
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {APP_FIELDS.map((field) => (
                    <tr key={field} className="border-t">
                      <td className="px-3 py-2">{field}</td>
                      <td className="px-3 py-2">
                        <Select
                          value={mapping[field]}
                          onValueChange={(value) =>
                            setMapping((m) => ({ ...m, [field]: value }))
                          }
                        >
                          <SelectTrigger className="w-full max-w-xs">
                            <SelectValue placeholder="Skip" />
                          </SelectTrigger>
                          <SelectContent>
                            {parsed.headers.map((header) => (
                              <SelectItem key={header} value={header}>
                                {header}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              disabled={!mapping.Exercise || !mapping.Reps}
              onClick={() => setStep(3)}
            >
              Preview
            </Button>
          </div>
        </div>
      ) : null}

      {step === 3 && parsed ? (
        <div className="flex flex-col gap-3">
          {parsed.warnings.map((warning) => (
            <p key={warning} className="text-sm text-muted-foreground">
              {warning}
            </p>
          ))}
          {preview.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Match your spreadsheet columns, then preview.
            </p>
          ) : (
            <div className="panel overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-muted-foreground">
                  <tr>
                    {APP_FIELDS.map((field) => (
                      <th key={field} className="px-3 py-2 font-medium">
                        {field}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row) => (
                    <tr
                      key={`${row.date}-${row.dayName}-${row.exerciseName}-${row.setNumber}`}
                      className="border-t"
                    >
                      <td className="px-3 py-1.5 tabular-nums">{row.date}</td>
                      <td className="px-3 py-1.5">{row.dayName}</td>
                      <td className="px-3 py-1.5">{row.exerciseName}</td>
                      <td className="px-3 py-1.5 tabular-nums">
                        {row.setNumber}
                      </td>
                      <td className="px-3 py-1.5 tabular-nums">{row.reps}</td>
                      <td className="px-3 py-1.5 tabular-nums">
                        {row.weightKg}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {mappedRows.length} sets ready.
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setStep(parsed.kind === 'atj' ? 1 : 2)}
            >
              Back
            </Button>
            <Button
              disabled={mappedRows.length === 0}
              onClick={() => {
                const result = importHistory(
                  mappedRows,
                  parsed.kind === 'atj' ? parsed.planDays : undefined,
                )
                toast.success(
                  result.sessions > 0 ? 'History imported' : 'Program updated',
                  {
                    description:
                      result.sessions > 0
                        ? `${result.sets} sets across ${result.sessions} sessions.`
                        : 'Plan rows applied. Dated rows become sessions.',
                  },
                )
                setStep(1)
                setParsed(null)
              }}
            >
              Import history
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
