import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { LineChart, type LineSeries } from '@mui/x-charts/LineChart'
import type { YAxis } from '@mui/x-charts/models'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { addDays, daysBetween, formatIsoDate, todayIso, toIsoDate } from '../dates'
import { listDailyExercise, listDailyMacros, listDailyNetCalories, type DailyExercise, type DailyMacros, type DailyNetCalories } from '../db/dailyCalories'
import type { IsoDate, Profile, PatternChart, PatternLine, PatternRange, WeightEntry } from '../db/db'
import { loadProfile } from '../db/profile'
import LoadProblem from '../components/LoadProblem'
import WeightEstimateCard from '../components/patterns/WeightEstimateCard'
import { useLoad } from '../components/useLoad'
import { defaultSettings } from '../db/settings'
import { listWeightEntries } from '../db/weightEntries'
import { trackedMacros } from '../foods/macros'
import { formatAmount, formatCalories } from '../foods/nutrition'
import { useSettings } from '../settings/SettingsContext'
import { useTour } from '../tour/TourContext'
import TourMessage from '../tour/TourMessage'
import { accentColors, macroColors, primaryColors } from '../theme'
import { estimateExpenditure, predictWeight } from '../patterns/expenditure'
import { formatChange, formatMonthDay, toLocalDate } from '../patterns/format'
import { rollingAverage, type DatedValue } from '../patterns/rollingAverage'
import { tickDates, type TickStep } from '../patterns/ticks'
import { fromKg, weightUnitFor } from '../units'


/** Daily calories and macros swing too much to read, so their lines show a weekly average. */
const AVERAGE_DAYS = 7
/** The calorie axis spans at least this much, so ordinary week-to-week wobble doesn't fill the chart. */
const MIN_CALORIE_SPAN = 1000
/** Likewise for the macro axis, in grams. */
const MIN_MACRO_SPAN = 20
const CHART_HEIGHT = 351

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

/** Axis bounds with some room above and below the lines, spanning at least `minSpan`, rounded out to `step`. */
function axisBounds(values: number[], { minPadding = 0, minSpan = 0, step = 1, floor = -Infinity }) {
  if (values.length === 0) return {}
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low
  const padding = Math.max(span * 0.15, minPadding, (minSpan - span) / 2)
  return { min: Math.max(floor, Math.floor((low - padding) / step) * step), max: Math.ceil((high + padding) / step) * step }
}

/** A daily average as a line over every day from its first to its last, with gaps where its window had nothing logged. */
function dailyLine(points: DatedValue[]): DatedPoint[] {
  const first = points.at(0)
  const last = points.at(-1)
  if (!first || !last) return []
  const byDate = new Map(points.map((point) => [point.date, point.value]))
  const line: DatedPoint[] = []
  for (let date = first.date; date <= last.date; date = addDays(date, 1)) line.push({ date, value: byDate.get(date) ?? null })
  return line
}

interface DatedPoint {
  date: IsoDate
  value: number | null
  /** Worked out rather than recorded (e.g. weight where a range starts between weigh-ins): never marked, and the tooltip says so. */
  estimated?: boolean
}

/** One line the user can show or hide. */
interface PatternSeries {
  id: PatternLine
  /** The toggle's label, which doubles as the legend. */
  label: string
  color: string
  points: DatedPoint[]
  yAxisId: string
  /** Weigh-ins are usually a few days apart, so their line bridges the days between them; averages show gaps. */
  connectNulls: boolean
  /** Whether to mark a point, given the line's values on the chart's shared dates. */
  showMark: (values: (number | null)[], index: number) => boolean
  format: (value: number) => string
}

/** An average line has no marks, except where a stretch with nothing logged on either side would leave a point unseen. */
const markIsolated = (values: (number | null)[], index: number) => values[index - 1] == null && values[index + 1] == null

/** A line that bridges its gaps has no marks, except a lone point, which would otherwise draw nothing. */
const markLone = (values: (number | null)[]) => values.filter((value) => value !== null).length === 1

/** A phrase below a chart, e.g. the change over the range; kept whole if the line wraps. */
function Summary({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <Box component="span" aria-label={label} sx={{ whiteSpace: 'nowrap' }}>
      <strong>{value}</strong>{' '}
      <Typography component="span" color="textSecondary">
        {detail}
      </Typography>
    </Box>
  )
}

/** The phrases, separated by "·", in one line (broken at the separators if it must wrap). */
function Summaries({ children }: { children: ReactNode[] }) {
  const shown = children.filter(Boolean)
  if (shown.length === 0) return null
  return (
    <Typography>
      {shown.map((child, index) => (
        <Box component="span" key={index}>
          {index > 0 && (
            <Typography component="span" color="textSecondary">
              {' · '}
            </Typography>
          )}
          {child}
        </Box>
      ))}
    </Typography>
  )
}

interface PatternChartViewProps {
  title: string
  /** Cycles through the charts with ‹ › beside the title; left out when there's only one. */
  onShowChart?: (offset: number) => void
  /** Every line this chart offers, shown or not. */
  series: PatternSeries[]
  shows: (line: PatternLine) => boolean
  onToggle: (line: PatternLine) => void
  yAxes: (shown: PatternSeries[]) => YAxis[]
  summary: ReactNode
  tick: TickStep
  empty: string
}

/**
 * A chart of lines over shared dates, with a toggle per line that doubles as its legend. A chart's only line
 * can't be hidden, so then its key is just a legend.
 */
function PatternChartView({ title, onShowChart, series, shows, onToggle, yAxes, summary, tick, empty }: PatternChartViewProps) {
  const toggleable = series.length > 1
  const shown = series.filter((line) => shows(line.id))
  // The lines share the x-axis, so each date with a value on any shown line gets a point, and the others are null there.
  const dates = [...new Set(shown.flatMap((line) => line.points.map((point) => point.date)))].sort()
  const axes = yAxes(shown)
  const hasLeftAxis = axes.some((axis) => axis.position !== 'right')
  const hasRightAxis = axes.some((axis) => axis.position === 'right')

  const chartSeries: LineSeries[] = shown.map((line) => {
    const byDate = new Map(line.points.map((point) => [point.date, point]))
    const values = dates.map((date) => byDate.get(date)?.value ?? null)
    const estimated = (index: number) => byDate.get(dates[index])?.estimated === true
    return {
      id: line.id,
      data: values,
      yAxisId: line.yAxisId,
      label: line.label,
      color: line.color,
      curve: 'linear',
      connectNulls: line.connectNulls,
      showMark: ({ index }) => !estimated(index) && line.showMark(values, index),
      valueFormatter: (value, { dataIndex }) =>
        value === null ? null : estimated(dataIndex) ? `${line.format(value)} (estimated)` : line.format(value),
    }
  })

  return (
    <Stack component="section" aria-label={title} spacing={2}>
      {onShowChart ? (
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <IconButton aria-label="Previous chart" onClick={() => onShowChart(-1)}>
            <ChevronLeftIcon />
          </IconButton>
          <Typography variant="h6" component="h2" aria-live="polite" sx={{ flex: 1, textAlign: 'center' }}>
            {title}
          </Typography>
          <IconButton aria-label="Next chart" onClick={() => onShowChart(1)}>
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      ) : (
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
      )}
      <Stack direction="row" role="group" aria-label={toggleable ? `Lines shown on ${title}` : `Key for ${title}`} sx={{ flexWrap: 'wrap', gap: 1 }}>
        {series.map((line) => {
          const on = shows(line.id)
          return (
            <Chip
              key={line.id}
              label={line.label}
              variant={on ? 'filled' : 'outlined'}
              {...(toggleable && { 'aria-pressed': on, onClick: () => onToggle(line.id) })}
              icon={
                <Box
                  component="span"
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    flexShrink: 0,
                    ...(on ? { bgcolor: line.color } : { border: 2, borderColor: line.color }),
                  }}
                />
              }
            />
          )
        })}
      </Stack>
      {shown.length === 0 ? (
        <Typography color="textSecondary">Choose a line above to see the chart.</Typography>
      ) : dates.length === 0 ? (
        <Typography color="textSecondary">{empty}</Typography>
      ) : (
        <>
          <LineChart
            height={CHART_HEIGHT}
            hideLegend
            grid={{ horizontal: true }}
            // Without a y-axis on a side, leave room for half a date label: the edge ticks are centered on the
            // plot's ends, and the library shortens labels that don't fit (e.g. "1…").
            margin={{ left: hasLeftAxis ? 0 : 20, right: hasRightAxis ? 0 : 20 }}
            xAxis={[
              {
                data: dates.map(toLocalDate),
                scaleType: 'time',
                tickInterval: tickDates(dates[0], dates[dates.length - 1], tick).map(toLocalDate),
                // Short dates on the axis; the full date in the tooltip.
                valueFormatter: (date: Date, context) => (context.location === 'tick' ? tickFormat.format(date) : formatIsoDate(toIsoDate(date))),
              },
            ]}
            yAxis={axes}
            series={chartSeries}
          />
          {summary}
        </>
      )}
    </Stack>
  )
}

export default function PatternsPage() {
  const { settings, updateSettings } = useSettings()
  const tour = useTour()
  // The range, chart and hidden lines are settings so they're kept when leaving the page and coming back.
  const { hiddenPatternLines } = settings
  const weightUnit = weightUnitFor(settings.unitSystem)
  // An "All" range was once offered; a saved one falls back to the default.
  const savedRange = ranges.find((option) => option.value === settings.patternRange) ?? ranges.find((option) => option.value === defaultSettings.patternRange)!
  const macros = trackedMacros(settings)
  // A chart's only line can't be hidden, so a lone tracked macro shows even if it was hidden alongside others.
  const shows = (line: PatternLine) => (macros.length === 1 && line === macros[0].key) || !hiddenPatternLines.includes(line)
  const { mode, systemMode } = useColorScheme()
  // The chart draws with SVG attributes, which can't use the theme's CSS variables, so pass the current scheme's colors.
  const scheme = (mode === 'system' ? systemMode : mode) ?? 'light'
  const { data, error, failed, retry } = useLoad(loadPatterns)

  // The macro chart is only offered while a macro is tracked; a saved one falls back to the first chart.
  const chartIds: PatternChart[] = macros.length > 0 ? ['weightAndCalories', 'macros'] : ['weightAndCalories']
  const index = Math.max(chartIds.indexOf(settings.patternChart), 0)
  const chartId = chartIds[index]
  // Wraps around at either end.
  const showChart = (offset: number) => updateSettings({ patternChart: chartIds[(index + offset + chartIds.length) % chartIds.length] })

  // A longer range is only offered once the chart's shown lines reach back past the next shorter one, since until
  // then it would show the same chart. The saved range is kept for charts with more data; this one uses the
  // longest it can.
  const firstDates: Partial<Record<PatternLine, IsoDate>> = {
    weight: data?.weights.at(0)?.date,
    netCalories: data?.averages.at(0)?.date,
    ...Object.fromEntries(macros.map((macro) => [macro.key, data?.macros.at(0)?.date])),
  }
  const offeredLines: PatternLine[] = chartId === 'macros' ? macros.map((macro) => macro.key) : ['weight', 'netCalories']
  const shownLines = offeredLines.filter(shows)
  const earliest = (shownLines.length > 0 ? shownLines : offeredLines)
    .map((line) => firstDates[line])
    .filter((date) => date !== undefined)
    .sort()
    .at(0)
  const offered = (option: (typeof ranges)[number]) => {
    const shorter = ranges[ranges.indexOf(option) - 1]
    return !shorter || (earliest !== undefined && earliest < addDays(todayIso(), -shorter.days))
  }
  const range = offered(savedRange) ? savedRange : ranges.filter(offered).at(-1)!

  const from = addDays(todayIso(), -range.days)
  const inRange = (date: IsoDate) => date >= from

  function toggleLine(line: PatternLine) {
    updateSettings({ hiddenPatternLines: shows(line) ? [...hiddenPatternLines, line] : hiddenPatternLines.filter((hidden) => hidden !== line) })
  }

  const visibleWeights = (data?.weights ?? []).filter((entry) => inRange(entry.date))
  const firstWeight = visibleWeights.at(0)
  const lastWeight = visibleWeights.at(-1)
  const visibleCalories = (data?.calories ?? []).filter((day) => inRange(day.date))
  const averageNet = visibleCalories.reduce((sum, day) => sum + day.net, 0) / visibleCalories.length
  const visibleMacros = (data?.macros ?? []).filter((day) => inRange(day.date))

  const weightPoints: DatedPoint[] = visibleWeights.map((entry) => ({ date: entry.date, value: fromKg(entry.weightKg, weightUnit) }))
  // When the range starts between two weigh-ins, the line starts at the range's edge, from a weight estimated
  // between them, rather than partway in at the first weigh-in.
  const weightBefore = (data?.weights ?? []).findLast((entry) => !inRange(entry.date))
  if (weightBefore && firstWeight && firstWeight.date !== from) {
    const share = daysBetween(weightBefore.date, from) / daysBetween(weightBefore.date, firstWeight.date)
    const weightKg = weightBefore.weightKg + (firstWeight.weightKg - weightBefore.weightKg) * share
    weightPoints.unshift({ date: from, value: fromKg(weightKg, weightUnit), estimated: true })
  }
  const weightSeries: PatternSeries = {
    id: 'weight',
    label: `Weight (${weightUnit})`,
    color: primaryColors[scheme],
    points: weightPoints,
    yAxisId: 'weight',
    connectNulls: true,
    // No mark per weigh-in, which crowds the line with frequent weigh-ins or a long range; the tooltip gives each value.
    showMark: markLone,
    format: (value) => `${value.toFixed(1)} ${weightUnit}`,
  }
  const calorieSeries: PatternSeries = {
    id: 'netCalories',
    label: 'Net calories (7-day avg)',
    color: accentColors[scheme],
    points: dailyLine((data?.averages ?? []).filter((day) => inRange(day.date))),
    yAxisId: 'calories',
    connectNulls: false,
    showMark: markIsolated,
    format: formatCalories,
  }
  const macroSeries: PatternSeries[] = macros.map((macro) => {
    const all = (data?.macros ?? []).map((day) => ({ date: day.date, value: day[macro.key] }))
    return {
      id: macro.key,
      label: macro.label,
      color: macroColors[macro.key][scheme],
      points: dailyLine(rollingAverage(all, AVERAGE_DAYS).filter((day) => inRange(day.date))),
      yAxisId: 'grams',
      connectNulls: false,
      showMark: markIsolated,
      format: (value) => formatAmount(Math.round(value), 'g'),
    }
  })
  const valuesOf = (lines: PatternSeries[]) => lines.flatMap((line) => line.points.map((point) => point.value)).filter((value) => value !== null)

  // Uses every weight and complete day, whatever range the chart shows.
  const today = todayIso()
  const latestWeight = data?.weights.at(-1)
  const expenditure =
    data?.profile && latestWeight ? estimateExpenditure({ profile: data.profile, weights: data.weights, days: data.calories, exercise: data.exercise, today }) : undefined
  const prediction =
    data && expenditure ? predictWeight({ weights: data.weights, days: data.calories, exercise: data.exercise, expenditure: expenditure.estimate, today }) : undefined

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Patterns
      </Typography>
      {tour.step === 'patterns' && (
        <TourMessage last>
          Here you&rsquo;ll see graphs of your weight and net calories (averaged over 7 days). If you track any macros, you
          can see graphs of those too. If you haven&rsquo;t weighed in today, you&rsquo;ll also get an estimate of your
          weight today, based on your net calories. The more data you enter, the more accurate the estimates should
          become, but keep in mind that no estimate is perfect. To finish the tour, tap Finish tour or any button
          below.
        </TourMessage>
      )}

      {failed && <LoadProblem what="your patterns" error={error} onRetry={retry} />}

      {data && data.weights.length < 2 && data.calories.length === 0 ? (
        <Typography color="textSecondary">
          Record at least two weights on the <Link to="/weight">Weight</Link> page, or log food on the{' '}
          <Link to="/">Journal</Link> page, to see your patterns.
        </Typography>
      ) : (
        data && (
          <Stack spacing={3}>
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

            {chartId === 'weightAndCalories' ? (
              <PatternChartView
                // Remounts per chart, so switching doesn't animate one chart's lines into the other's.
                key={chartId}
                title="Weight and net calories"
                onShowChart={chartIds.length > 1 ? showChart : undefined}
                series={[weightSeries, calorieSeries]}
                shows={shows}
                onToggle={toggleLine}
                // Weight on the left, calories on the right, each scaled to its own line.
                yAxes={(shown) =>
                  shown.map((line) =>
                    line.id === 'weight'
                      ? { id: 'weight', position: 'left', ...axisBounds(valuesOf([line]), { minPadding: 1, floor: 0 }), width: 44 }
                      : { id: 'calories', position: 'right', ...axisBounds(valuesOf([line]), { minSpan: MIN_CALORIE_SPAN, step: 100 }), width: 48 },
                  )
                }
                summary={
                  <Summaries>
                    {[
                      shows('weight') && firstWeight && lastWeight && (
                        <Summary
                          label="Weight change"
                          value={formatChange(lastWeight.weightKg - firstWeight.weightKg, weightUnit)}
                          detail={`since ${formatMonthDay(firstWeight.date)}`}
                        />
                      ),
                      shows('netCalories') && visibleCalories.length > 0 && (
                        <Summary label="Average net calories" value={String(Math.round(averageNet))} detail="net cal/day" />
                      ),
                    ]}
                  </Summaries>
                }
                tick={range.tick}
                empty="Nothing recorded in this time range."
              />
            ) : (
              <PatternChartView
                key={chartId}
                title="Macros (7-day avg, g)"
                onShowChart={showChart}
                series={macroSeries}
                shows={shows}
                onToggle={toggleLine}
                // Every macro is in grams, so they share one axis and can be compared directly.
                yAxes={(shown) => [
                  { id: 'grams', position: 'left', ...axisBounds(valuesOf(shown), { minSpan: MIN_MACRO_SPAN, step: 5, floor: 0 }), width: 44 },
                ]}
                summary={
                  <Summaries>
                    {macros
                      .filter((macro) => shows(macro.key) && visibleMacros.length > 0)
                      .map((macro) => (
                        <Summary
                          key={macro.key}
                          label={`Average ${macro.label.toLowerCase()}`}
                          value={formatAmount(Math.round(visibleMacros.reduce((sum, day) => sum + day[macro.key], 0) / visibleMacros.length), 'g')}
                          detail={`${macro.label.toLowerCase()}/day`}
                        />
                      ))}
                  </Summaries>
                }
                tick={range.tick}
                empty="No food logged in this time range."
              />
            )}
          </Stack>
        )
      )}

      {expenditure && (
        <WeightEstimateCard
          prediction={prediction}
          weighedInToday={latestWeight?.date === today}
          expenditure={expenditure}
          weightUnit={weightUnit}
        />
      )}
    </Stack>
  )
}
