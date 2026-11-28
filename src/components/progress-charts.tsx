import {
  barY,
  createChartScene,
  defineChart,
  linearRegressionY,
  lineY,
  renderChartSvg,
} from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleUtc } from '@tanstack/charts/scales/time'
import { useId, useMemo } from 'react'
import { dateIso, formatChartDate } from '@/lib/dates'

const PRIMARY = 'var(--chart-1)'
const TREND = 'var(--chart-2)'
const CHART_SIZE = { width: 720, height: 240 }

type TimeRow = {
  date: Date
  dateIso: string
  value: number
}

type BarRow = {
  label: string
  value: number
}

function formatTickDate(value: Date) {
  return formatChartDate(dateIso(value))
}

function ChartFrame({ svg, ariaLabel }: { svg: string; ariaLabel: string }) {
  const fillId = `chart-fill-${useId().replace(/:/g, '')}`
  const painted = svg
    .replace(
      /<svg([^>]*)>/,
      `<svg$1><defs><linearGradient id="${fillId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--chart-1-hi)" /><stop offset="100%" stop-color="var(--chart-1)" /></linearGradient></defs>`,
    )
    .replaceAll('fill="var(--chart-1)"', `fill="url(#${fillId})"`)
    .replaceAll('fill: var(--chart-1)', `fill: url(#${fillId})`)

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="chart-plot h-60 w-full overflow-hidden [&_svg]:h-full [&_svg]:w-full"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: TanStack Charts emits SVG markup
      dangerouslySetInnerHTML={{ __html: painted }}
    />
  )
}

export function TimeSeriesChart({
  rows,
  ariaLabel,
  yLabel,
  showTrend = false,
}: {
  rows: TimeRow[]
  ariaLabel: string
  yLabel: string
  showTrend?: boolean
}) {
  const svg = useMemo(() => {
    if (rows.length < 2) return null
    const line = lineY(rows, {
      x: 'date',
      y: 'value',
      stroke: PRIMARY,
      strokeWidth: 2.5,
      points: true,
    })
    const trend =
      showTrend && rows.length >= 3
        ? linearRegressionY(rows, {
            x: 'date',
            y: 'value',
            stroke: TREND,
            strokeWidth: 1.5,
            strokeDasharray: '5 4',
            ci: 0,
          })
        : null
    const definition = defineChart({
      marks: trend ? [trend, line] : [line],
      scales: {
        x: {
          scale: scaleUtc,
          nice: true,
          axis: {
            ticks: { count: Math.min(6, rows.length), format: formatTickDate },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: yLabel },
        },
      },
    })
    const scene = createChartScene(definition, CHART_SIZE)
    return renderChartSvg(scene, { ariaLabel })
  }, [rows, showTrend, yLabel, ariaLabel])

  if (!svg) {
    return (
      <p className="flex h-60 items-center justify-center text-sm text-muted-foreground">
        Need at least two logged sessions in this range.
      </p>
    )
  }

  return <ChartFrame svg={svg} ariaLabel={ariaLabel} />
}

export function CategoryBarChart({
  rows,
  ariaLabel,
  yLabel,
}: {
  rows: BarRow[]
  ariaLabel: string
  yLabel: string
}) {
  const svg = useMemo(() => {
    if (rows.length === 0) return null
    const definition = defineChart({
      marks: [
        barY(rows, {
          x: 'label',
          y: 'value',
          fill: PRIMARY,
          radius: 8,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand().padding(0.22),
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: yLabel },
        },
      },
    })
    const scene = createChartScene(definition, CHART_SIZE)
    return renderChartSvg(scene, { ariaLabel })
  }, [rows, yLabel, ariaLabel])

  if (!svg) {
    return (
      <p className="flex h-60 items-center justify-center text-sm text-muted-foreground">
        No volume in this range.
      </p>
    )
  }

  return <ChartFrame svg={svg} ariaLabel={ariaLabel} />
}
