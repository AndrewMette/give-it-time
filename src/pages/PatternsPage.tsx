import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { LineChart } from '@mui/x-charts/LineChart'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { addDays, formatIsoDate, todayIso, toIsoDate } from '../dates'
import { listDailyExercise, listDailyMacros, listDailyNetCalories, type DailyExercise, type DailyMacros, type DailyNetCalories } from '../db/dailyCalories'
import type { IsoDate, Profile, PatternChart, PatternRange, WeightEntry } from '../db/db'
import { loadProfile } from '../db/profile'
import LoadProblem from '../components/LoadProblem'
import WeightEstimateCard from '../components/patterns/WeightEstimateCard'
import { useLoad } from '../components/useLoad'
import { defaultSettings } from '../db/settings'
import { listWeightEntries } from '../db/weightEntries'
import { trackedMacros } from '../foods/macros'
import { formatAmount, formatCalories } from '../foods/nutrition'
import { useSettings } from '../settings/SettingsContext'
import { accentColors, macroColors, primaryColors } from '../theme'
import { estimateExpenditure, predictWeight } from '../patterns/expenditure'
import { formatChange, formatShortDate, toLocalDate } from '../patterns/format'
import { rollingAverage, type DatedValue } from '../patterns/rollingAverage'
import { tickDates, type TickStep } from '../patterns/ticks'
import { fromKg } from '../units'


/** Daily calories and macros swing too much to read, so their charts show a weekly average. */
const AVERAGE_DAYS = 7
/** The calorie axis spans at least this much, so ordinary week-to-week wobble doesn't fill the chart. */
const MIN_CALORIE_SPAN = 1000
/** Likewise for a macro's axis, in grams. */
const MIN_MACRO_SPAN = 20

// The library's automatic ticks leave long unlabeled stretches on a phone, so each range sets its own spacing.
const ranges: { value: PatternRange; label: string; days: number; tick: TickStep }[] = [
  { value: '1m', label: '1M', days: 30, tick: { days: 7 } },
  { value: '3m', label: '3M', days: 91, tick: { days: 14 } },
  { value: '6m', label: '6M', days: 182, tick: { months: 1 } },
  { value: '1y', label: '1Y', days: 365, tick: { months: 2 } },
]

// e.g. "10/4" (the order follows the device locale, e.g. "4/10" in the UK).
const tickFormat = new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric' })
interface PatternData {
  weights: WeightEntry[]
  /** Complete days only: today is left out, since its net calories are still changing. */
  calories: DailyNetCalories[]
  /** Calories burned by exercise on each complete day with any, including days without food logged. */
  exercise: DailyExercise[]
  /** The `AVERAGE_DAYS`-day average net calories for each day, from all complete days (so windows reach before a range). */
  averages: DatedValue[]
  /** Grams of each macro eaten on each complete day with food logged. */
  macros: DailyMacros[]
  /** Undefined only if setup was skipped (it's asked for at startup). */
  profile: Profile | undefined
}

async function loadPatterns(): Promise<PatternData> {
  const [weights, allCalories, allExercise, allMacros, profile] = await Promise.all([
    listWeightEntries(),
    listDailyNetCalories(),
    listDailyExercise(),
    listDailyMacros(),
    loadProfile(),
  ])
  const today = todayIso()
  const calories = allCalories.filter((day) => day.date < today)
  const exercise = allExercise.filter((day) => day.date < today)
  const averages = rollingAverage(
    calories.map((day) => ({ date: day.date, value: day.net })),
    AVERAGE_DAYS,
  )
  const macros = allMacros.filter((day) => day.date < today)
  return { weights, calories, exercise, averages, macros, profile }
}

/** Axis bounds with some room above and below the line, spanning at least `minSpan`, rounded out to `step`. */
function axisBounds(values: number[], { minPadding = 0, minSpan = 0, step = 1, floor = -Infinity }) {
  if (values.length === 0) return {}
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low
  const padding = Math.max(span * 0.15, minPadding, (minSpan - span) / 2)
  return { min: Math.max(floor, Math.floor((low - padding) / step) * step), max: Math.ceil((high + padding) / step) * step }
}

/** A daily average as a line over every day from its first to its last, with gaps where its window had nothing logged. */
function dailyLine(points: DatedValue[]): { dates: IsoDate[]; values: (number | null)[] } {
  const first = points.at(0)
  const last = points.at(-1)
  if (!first || !last) return { dates: [], values: [] }
  const byDate = new Map(points.map((point) => [point.date, point.value]))
  const dates: IsoDate[] = []
  for (let date = first.date; date <= last.date; date = addDays(date, 1)) dates.push(date)
  return { dates, values: dates.map((date) => byDate.get(date) ?? null) }
}

/** One of the charts the user cycles through. */
interface ChartView {
  id: PatternChart
  title: string
  dates: IsoDate[]
  values: (number | null)[]
  axis: { min?: number; max?: number }
  /** Shown above the chart, e.g. the change over the range. */
  summary: ReactNode
  color: string
  /** Weigh-ins are usually a few days apart, so their line bridges the days between them; averages show gaps. */
  connectNulls: boolean
  showMark: (index: number) => boolean
  format: (value: number) => string
  empty: string
}

function Summary({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <Typography aria-label={label}>
      <strong>{value}</strong>{' '}
      <Typography component="span" color="text.secondary">
        {detail}
      </Typography>
    </Typography>
  )
}

export default function PatternsPage() {
  const { settings, updateSettings } = useSettings()
  // The range and chart are settings so they're kept when leaving the page and coming back.
  const { weightUnit } = settings
  // An "All" range was once offered; a saved one falls back to the default.
  const savedRange = ranges.find((option) => option.value === settings.patternRange) ?? ranges.find((option) => option.value === defaultSettings.patternRange)!
  const macros = trackedMacros(settings)
  const { mode, systemMode } = useColorScheme()
  // The chart draws with SVG attributes, which can't use the theme's CSS variables, so pass the current scheme's colors.
  const scheme = (mode === 'system' ? systemMode : mode) ?? 'light'
  const { data, error, failed, retry } = useLoad(loadPatterns)

  // A saved macro chart falls back to the first one if that macro is no longer tracked.
  const chartIds: PatternChart[] = ['weight', 'netCalories', ...macros.map((macro) => macro.key)]
  const index = Math.max(chartIds.indexOf(settings.patternChart), 0)
  const chartId = chartIds[index]
  // Wraps around at either end.
  const showChart = (offset: number) => updateSettings({ patternChart: chartIds[(index + offset + chartIds.length) % chartIds.length] })

  // A longer range is only offered once the chart's data reaches back past the next shorter one, since until
  // then it would show the same line. The saved range is kept for charts with more data; this one uses the
  // longest it can.
  const earliest = chartId === 'weight' ? data?.weights.at(0)?.date : chartId === 'netCalories' ? data?.averages.at(0)?.date : data?.macros.at(0)?.date
  const offered = (option: (typeof ranges)[number]) => {
    const shorter = ranges[ranges.indexOf(option) - 1]
    return !shorter || (earliest !== undefined && earliest < addDays(todayIso(), -shorter.days))
  }
  const range = offered(savedRange) ? savedRange : ranges.filter(offered).at(-1)!

  const from = addDays(todayIso(), -range.days)
  const inRange = (date: IsoDate) => date >= from

  const charts: ChartView[] = []
  {
    const visible = (data?.weights ?? []).filter((entry) => inRange(entry.date))
    const values = visible.map((entry) => fromKg(entry.weightKg, weightUnit))
    const first = visible.at(0)
    const last = visible.at(-1)
    charts.push({
      id: 'weight',
      title: `Weight (${weightUnit})`,
      dates: visible.map((entry) => entry.date),
      values,
      axis: axisBounds(values, { minPadding: 1, floor: 0 }),
      summary: first && last && (
        <Summary label="Weight change" value={formatChange(last.weightKg - first.weightKg, weightUnit)} detail={`since ${formatShortDate(first.date)}`} />
      ),
      color: primaryColors[scheme],
      connectNulls: true,
      // Points help with a few weigh-ins but clutter the line with many.
      showMark: () => visible.length <= 31,
      format: (value) => `${value.toFixed(1)} ${weightUnit}`,
      empty: 'No weights recorded in this time range.',
    })
  }
  const visibleCalories = (data?.calories ?? []).filter((day) => inRange(day.date))
  {
    const line = dailyLine((data?.averages ?? []).filter((day) => inRange(day.date)))
    const averageNet = visibleCalories.reduce((sum, day) => sum + day.net, 0) / visibleCalories.length
    charts.push({
      id: 'netCalories',
      title: 'Net calories (7-day avg)',
      ...line,
      axis: axisBounds(line.values.filter((value) => value !== null), { minSpan: MIN_CALORIE_SPAN, step: 100 }),
      summary: visibleCalories.length > 0 && (
        <Summary label="Average net calories" value={String(Math.round(averageNet))} detail="net cal/day on avg" />
      ),
      color: accentColors[scheme],
      connectNulls: false,
      // A week with nothing logged breaks the line, so a lone stretch of a day needs a mark to show.
      showMark: (index) => line.values[index - 1] == null && line.values[index + 1] == null,
      format: formatCalories,
      empty: 'No food logged in this time range.',
    })
  }
  const visibleMacros = (data?.macros ?? []).filter((day) => inRange(day.date))
  for (const macro of macros) {
    const all = (data?.macros ?? []).map((day) => ({ date: day.date, value: day[macro.key] }))
    const line = dailyLine(rollingAverage(all, AVERAGE_DAYS).filter((day) => inRange(day.date)))
    const average = visibleMacros.reduce((sum, day) => sum + day[macro.key], 0) / visibleMacros.length
    charts.push({
      id: macro.key,
      title: `${macro.label} (7-day avg, g)`,
      ...line,
      axis: axisBounds(line.values.filter((value) => value !== null), { minSpan: MIN_MACRO_SPAN, step: 5, floor: 0 }),
      summary: visibleMacros.length > 0 && (
        <Summary label={`Average ${macro.label.toLowerCase()}`} value={`${Math.round(average)} g`} detail={`${macro.label.toLowerCase()}/day on avg`} />
      ),
      color: macroColors[macro.key][scheme],
      connectNulls: false,
      showMark: (index) => line.values[index - 1] == null && line.values[index + 1] == null,
      format: (value) => formatAmount(Math.round(value), 'g'),
      empty: 'No food logged in this time range.',
    })
  }

  const chart = charts[index]

  // Uses every weight and complete day, whatever range the chart shows.
  const today = todayIso()
  const lastWeight = data?.weights.at(-1)
  const expenditure =
    data?.profile && lastWeight ? estimateExpenditure({ profile: data.profile, weights: data.weights, days: data.calories, exercise: data.exercise, today }) : undefined
  const prediction =
    data && expenditure ? predictWeight({ weights: data.weights, days: data.calories, exercise: data.exercise, expenditure: expenditure.estimate, today }) : undefined

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Patterns
      </Typography>

      {failed && <LoadProblem what="your patterns" error={error} onRetry={retry} />}

      {data && data.weights.length < 2 && data.calories.length === 0 ? (
        <Typography color="text.secondary">
          Record at least two weights on the <Link to="/weight">Weight</Link> page, or log food on the{' '}
          <Link to="/">Journal</Link> page, to see your patterns.
        </Typography>
      ) : (
        data && (
          <Stack spacing={2}>
            <Stack direction="row" sx={{ alignItems: 'center' }}>
              <IconButton aria-label="Previous chart" onClick={() => showChart(-1)}>
                <ChevronLeftIcon />
              </IconButton>
              <Typography variant="h6" component="h2" aria-live="polite" sx={{ flex: 1, textAlign: 'center' }}>
                {chart.title}
              </Typography>
              <IconButton aria-label="Next chart" onClick={() => showChart(1)}>
                <ChevronRightIcon />
              </IconButton>
            </Stack>
            <ToggleButtonGroup
              aria-label="Time range"
              exclusive
              fullWidth
              size="small"
              value={range.value}
              onChange={(_, value: PatternRange | null) => value && updateSettings({ patternRange: value })}
            >
              {ranges.map((option) => (
                <ToggleButton key={option.value} value={option.value} disabled={!offered(option)} sx={{ textTransform: 'none' }}>
                  {option.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            {chart.dates.length > 0 ? (
              <>
                {chart.summary}
                <LineChart
                  // Remounts per chart, so switching doesn't animate one line into another.
                  key={chart.id}
                  height={468}
                  hideLegend
                  grid={{ horizontal: true }}
                  // No y-axis on the right, so leave room for half a date label: the edge ticks are centered
                  // on the plot's ends, and the library shortens labels that don't fit (e.g. "1…").
                  margin={{ left: 0, right: 20 }}
                  xAxis={[
                    {
                      data: chart.dates.map(toLocalDate),
                      scaleType: 'time',
                      tickInterval: tickDates(chart.dates[0], chart.dates[chart.dates.length - 1], range.tick).map(toLocalDate),
                      // Short dates on the axis; the full date in the tooltip.
                      valueFormatter: (date: Date, context) =>
                        context.location === 'tick' ? tickFormat.format(date) : formatIsoDate(toIsoDate(date)),
                    },
                  ]}
                  yAxis={[{ ...chart.axis, width: 48 }]}
                  series={[
                    {
                      data: chart.values,
                      label: chart.title,
                      color: chart.color,
                      curve: 'linear',
                      connectNulls: chart.connectNulls,
                      showMark: ({ index }) => chart.showMark(index),
                      valueFormatter: (value) => (value === null ? null : chart.format(value)),
                    },
                  ]}
                />
              </>
            ) : (
              <Typography color="text.secondary">{chart.empty}</Typography>
            )}
          </Stack>
        )
      )}

      {expenditure && (
        <WeightEstimateCard
          prediction={prediction}
          weighedInToday={lastWeight?.date === today}
          expenditure={expenditure}
          weightUnit={weightUnit}
        />
      )}
    </Stack>
  )
}
