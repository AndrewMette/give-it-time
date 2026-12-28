import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { LineChart, type LineSeries } from '@mui/x-charts/LineChart'
import type { YAxis } from '@mui/x-charts/models'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { addDays, formatIsoDate, todayIso, toIsoDate } from '../dates'
import { listDailyExercise, listDailyNetCalories, type DailyExercise, type DailyNetCalories } from '../db/dailyCalories'
import type { IsoDate, Profile, TrendLine, TrendRange, WeightEntry } from '../db/db'
import { loadProfile } from '../db/profile'
import WeightEstimateCard from '../components/trends/WeightEstimateCard'
import { defaultSettings } from '../db/settings'
import { listWeightEntries } from '../db/weightEntries'
import { formatCalories } from '../foods/nutrition'
import { useSettings } from '../settings/SettingsContext'
import { accentColors, primaryColors } from '../theme'
import { estimateExpenditure, predictWeight } from '../trends/expenditure'
import { formatChange, formatShortDate, toLocalDate } from '../trends/format'
import { rollingAverage } from '../trends/rollingAverage'
import { tickDates, type TickStep } from '../trends/ticks'
import { fromKg } from '../units'


/** Daily net calories swing too much to read next to weight, so the chart shows a weekly average. */
const AVERAGE_DAYS = 7
/** The calorie axis spans at least this much, so ordinary week-to-week wobble doesn't fill the chart. */
const MIN_CALORIE_SPAN = 1000

// The library's automatic ticks leave long unlabeled stretches on a phone, so each range sets its own spacing.
const ranges: { value: TrendRange; label: string; days: number; tick: TickStep }[] = [
  { value: '1m', label: '1M', days: 30, tick: { days: 7 } },
  { value: '3m', label: '3M', days: 91, tick: { days: 14 } },
  { value: '6m', label: '6M', days: 182, tick: { months: 1 } },
  { value: '1y', label: '1Y', days: 365, tick: { months: 2 } },
]

// e.g. "10/4" (the order follows the device locale, e.g. "4/10" in the UK).
const tickFormat = new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric' })
interface TrendData {
  weights: WeightEntry[]
  /** Complete days only: today is left out, since its net calories are still changing. */
  calories: DailyNetCalories[]
  /** Calories burned by exercise on each complete day with any, including days without food logged. */
  exercise: DailyExercise[]
  /** The `AVERAGE_DAYS`-day average net calories for each day, from all complete days (so windows reach before a range). */
  averages: { date: IsoDate; value: number }[]
  /** Undefined only if setup was skipped (it's asked for at startup). */
  profile: Profile | undefined
}

async function loadTrends(): Promise<TrendData> {
  const [weights, allCalories, allExercise, profile] = await Promise.all([
    listWeightEntries(),
    listDailyNetCalories(),
    listDailyExercise(),
    loadProfile(),
  ])
  const today = todayIso()
  const calories = allCalories.filter((day) => day.date < today)
  const exercise = allExercise.filter((day) => day.date < today)
  const averages = rollingAverage(
    calories.map((day) => ({ date: day.date, value: day.net })),
    AVERAGE_DAYS,
  )
  return { weights, calories, exercise, averages, profile }
}

export default function TrendsPage() {
  const { settings, updateSettings } = useSettings()
  // The range is a setting so it's kept when leaving the page and coming back.
  const { weightUnit, hiddenTrendLines } = settings
  // An "All" range was once offered; a saved one falls back to the default.
  const range = ranges.find((option) => option.value === settings.trendRange) ?? ranges.find((option) => option.value === defaultSettings.trendRange)!
  const shows = (line: TrendLine) => !hiddenTrendLines.includes(line)
  const showWeight = shows('weight')
  const showCalories = shows('netCalories')
  const { mode, systemMode } = useColorScheme()
  // The chart draws with SVG attributes, which can't use the theme's CSS variables, so pass the current scheme's colors.
  const scheme = (mode === 'system' ? systemMode : mode) ?? 'light'
  const [data, setData] = useState<TrendData | null>(null)

  useEffect(() => {
    let cancelled = false
    loadTrends().then((loaded) => {
      if (!cancelled) setData(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const from = addDays(todayIso(), -range.days)
  const inRange = (date: IsoDate) => date >= from
  const visible = (data?.weights ?? []).filter((entry) => inRange(entry.date))
  const visibleCalories = (data?.calories ?? []).filter((day) => inRange(day.date))
  const visibleAverages = (data?.averages ?? []).filter((day) => inRange(day.date))
  const values = visible.map((entry) => fromKg(entry.weightKg, weightUnit))
  const first = visible.at(0)
  const last = visible.at(-1)
  // Pad the weight axis so the line doesn't hug the top and bottom edges.
  const padding = Math.max((Math.max(...values) - Math.min(...values)) * 0.15, 1)
  const averageValues = visibleAverages.map((day) => day.value)
  const calorieRange = Math.max(...averageValues) - Math.min(...averageValues)
  const caloriePadding = Math.max(calorieRange * 0.15, (MIN_CALORIE_SPAN - calorieRange) / 2)
  const averageNet = visibleCalories.reduce((sum, day) => sum + day.net, 0) / visibleCalories.length

  // The lines share the x-axis, so each date with a shown value gets a point, and the other series is null there.
  const dates = [
    ...new Set([
      ...(showWeight ? visible.map((entry) => entry.date) : []),
      ...(showCalories ? visibleAverages.map((day) => day.date) : []),
    ]),
  ].sort()
  const weightByDate = new Map(visible.map((entry) => [entry.date, fromKg(entry.weightKg, weightUnit)]))
  const averageByDate = new Map(visibleAverages.map((day) => [day.date, day.value]))
  const weightData = dates.map((date) => weightByDate.get(date) ?? null)
  const averageData = dates.map((date) => averageByDate.get(date) ?? null)
  // A week with nothing logged breaks the calorie line, so a lone stretch of a day needs a mark to show.
  const isolated = (index: number) => averageData[index - 1] == null && averageData[index + 1] == null

  const weightSummary = showWeight && first !== undefined && last !== undefined
  const calorieSummary = showCalories && visibleCalories.length > 0

  const lines: { id: TrendLine; label: string; color: string }[] = [
    { id: 'weight', label: `Weight (${weightUnit})`, color: primaryColors[scheme] },
    { id: 'netCalories', label: 'Net calories (7-day avg)', color: accentColors[scheme] },
  ]

  const yAxes: YAxis[] = []
  const series: LineSeries[] = []
  if (showWeight) {
    yAxes.push({
      id: 'weight',
      position: 'left',
      ...(values.length > 0 && {
        min: Math.floor(Math.min(...values) - padding),
        max: Math.ceil(Math.max(...values) + padding),
      }),
      width: 44,
    })
    series.push({
      data: weightData,
      yAxisId: 'weight',
      label: `Weight (${weightUnit})`,
      color: primaryColors[scheme],
      curve: 'linear',
      // Weigh-ins are usually a few days apart, so bridge the days between them.
      connectNulls: true,
      // Points help with a few weigh-ins but clutter the line with many.
      showMark: visible.length <= 31,
      valueFormatter: (value) => (value === null ? null : `${value.toFixed(1)} ${weightUnit}`),
    })
  }
  if (showCalories) {
    yAxes.push({
      id: 'calories',
      position: 'right',
      ...(averageValues.length > 0 && {
        min: Math.floor((Math.min(...averageValues) - caloriePadding) / 100) * 100,
        max: Math.ceil((Math.max(...averageValues) + caloriePadding) / 100) * 100,
      }),
      width: 48,
    })
    series.push({
      data: averageData,
      yAxisId: 'calories',
      label: 'Net calories, 7-day average',
      color: accentColors[scheme],
      curve: 'linear',
      showMark: ({ index }) => isolated(index),
      valueFormatter: (value) => (value === null ? null : formatCalories(value)),
    })
  }

  // Uses every weight and complete day, whatever range the chart shows.
  const today = todayIso()
  const lastWeight = data?.weights.at(-1)
  const expenditure =
    data?.profile && lastWeight ? estimateExpenditure({ profile: data.profile, weights: data.weights, days: data.calories, exercise: data.exercise, today }) : undefined
  const prediction =
    data && expenditure ? predictWeight({ weights: data.weights, days: data.calories, exercise: data.exercise, expenditure: expenditure.estimate, today }) : undefined

  function toggleLine(line: TrendLine) {
    updateSettings({
      hiddenTrendLines: shows(line) ? [...hiddenTrendLines, line] : hiddenTrendLines.filter((hidden) => hidden !== line),
    })
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Trends
      </Typography>

      {data && data.weights.length < 2 && data.calories.length === 0 ? (
        <Typography color="text.secondary">
          Record at least two weights on the <Link to="/weight">Weight</Link> page, or log food on the{' '}
          <Link to="/">Calories</Link> page, to see a trend.
        </Typography>
      ) : (
        data && (
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Weight and net calories
            </Typography>
            <ToggleButtonGroup
              aria-label="Time range"
              exclusive
              fullWidth
              size="small"
              value={range.value}
              onChange={(_, value: TrendRange | null) => value && updateSettings({ trendRange: value })}
            >
              {ranges.map((option) => (
                <ToggleButton key={option.value} value={option.value} sx={{ textTransform: 'none' }}>
                  {option.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>

            {/* Doubles as the chart's legend. */}
            <Stack direction="row" spacing={1} role="group" aria-label="Lines shown" sx={{ flexWrap: 'wrap' }}>
              {lines.map((line) => {
                const shown = shows(line.id)
                return (
                  <Chip
                    key={line.id}
                    label={line.label}
                    variant={shown ? 'filled' : 'outlined'}
                    aria-pressed={shown}
                    onClick={() => toggleLine(line.id)}
                    icon={
                      <Box
                        component="span"
                        sx={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          flexShrink: 0,
                          ...(shown ? { bgcolor: line.color } : { border: 2, borderColor: line.color }),
                        }}
                      />
                    }
                  />
                )
              })}
            </Stack>

            {!showWeight && !showCalories ? (
              <Typography color="text.secondary">Choose a line above to see the chart.</Typography>
            ) : dates.length > 0 ? (
              <>
                {/* One line on most phones; if it must wrap, each phrase stays whole and it breaks at the "·". */}
                {(weightSummary || calorieSummary) && (
                  <Typography>
                    {weightSummary && first && last && (
                      <Box component="span" aria-label="Weight change" sx={{ whiteSpace: 'nowrap' }}>
                        <strong>{formatChange(last.weightKg - first.weightKg, weightUnit)}</strong>{' '}
                        <Typography component="span" color="text.secondary">
                          since {formatShortDate(first.date)}
                        </Typography>
                      </Box>
                    )}
                    {weightSummary && calorieSummary && (
                      <Typography component="span" color="text.secondary">
                        {' · '}
                      </Typography>
                    )}
                    {calorieSummary && (
                      <Box component="span" aria-label="Average net calories" sx={{ whiteSpace: 'nowrap' }}>
                        <strong>{Math.round(averageNet)}</strong>{' '}
                        <Typography component="span" color="text.secondary">
                          net cal/day on avg
                        </Typography>
                      </Box>
                    )}
                  </Typography>
                )}
                <LineChart
                  height={468}
                  hideLegend
                  grid={{ horizontal: true }}
                  // Without a y-axis on a side, leave room for half a date label: the edge ticks are centered
                  // on the plot's ends, and the library shortens labels that don't fit (e.g. "1…").
                  margin={{ left: showWeight ? 0 : 20, right: showCalories ? 0 : 20 }}
                  xAxis={[
                    {
                      data: dates.map(toLocalDate),
                      scaleType: 'time',
                      tickInterval: tickDates(dates[0], dates[dates.length - 1], range.tick).map(toLocalDate),
                      // Short dates on the axis; the full date in the tooltip.
                      valueFormatter: (date: Date, context) =>
                        context.location === 'tick' ? tickFormat.format(date) : formatIsoDate(toIsoDate(date)),
                    },
                  ]}
                  yAxis={yAxes}
                  series={series}
                />
              </>
            ) : (
              <Typography color="text.secondary">Nothing recorded in this time range.</Typography>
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
