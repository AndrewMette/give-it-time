import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Divider from '@mui/material/Divider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link } from 'react-router'
import { formatCalories } from '../../foods/nutrition'
import { LEARNING_DAYS, type ExpenditureEstimate, type WeightPrediction } from '../../patterns/expenditure'
import { formatChange, formatShortDate } from '../../patterns/format'
import { formatWeight, type WeightUnit } from '../../units'

interface WeightEstimateCardProps {
  /** Undefined when the last weigh-in is today, or there's no food logged to go on. */
  prediction: WeightPrediction | undefined
  /** Whether the last weigh-in is today (so there's nothing to predict). */
  weighedInToday: boolean
  expenditure: ExpenditureEstimate
  weightUnit: WeightUnit
}

/** e.g. "4 logged, 1 with only exercise logged (average eating assumed), 2 assumed to match your recent average". */
function describeDays({ loggedDays, exerciseOnlyDays }: WeightPrediction, unloggedDays: number): string {
  return [
    `${loggedDays} logged`,
    exerciseOnlyDays > 0 && `${exerciseOnlyDays} with only exercise logged (average eating assumed)`,
    unloggedDays > 0 && `${unloggedDays} assumed to match your recent average`,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Today's likely weight, projected from the last weigh-in, and the daily calorie use it's based on. */
export default function WeightEstimateCard({ prediction, weighedInToday, expenditure, weightUnit }: WeightEstimateCardProps) {
  const { learned } = expenditure
  const unloggedDays = prediction ? prediction.days - prediction.loggedDays - prediction.exerciseOnlyDays : 0

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2} divider={<Divider />}>
          <div>
            <Typography variant="overline" color="text.secondary" component="h2">
              Likely weight today
            </Typography>
            {prediction ? (
              <>
                <Typography variant="h4" component="p" aria-label="Estimated weight">
                  {formatWeight(prediction.predictedKg, weightUnit)}
                </Typography>
                <Typography color="text.secondary">
                  {formatChange(prediction.predictedKg - prediction.from.weightKg, weightUnit)} since your{' '}
                  {formatWeight(prediction.from.weightKg, weightUnit)} weigh-in on {formatShortDate(prediction.from.date)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {prediction.days} {prediction.days === 1 ? 'day' : 'days'} since then
                  {prediction.loggedDays === prediction.days ? ', all with food logged.' : `: ${describeDays(prediction, unloggedDays)}.`}
                </Typography>
              </>
            ) : (
              <Typography color="text.secondary">
                {weighedInToday ? (
                  'You already weighed in today, so there’s nothing to estimate.'
                ) : (
                  <>
                    Log food on the <Link to="/">Journal</Link> page to estimate your weight since your last weigh-in.
                  </>
                )}
              </Typography>
            )}
          </div>

          <div>
            <Typography variant="overline" color="text.secondary" component="h2">
              Calories you use
            </Typography>
            <Typography variant="h6" component="p">
              <span aria-label="Calories used a day">{formatCalories(expenditure.estimate)}</span>{' '}
              <Typography component="span" color="text.secondary">
                a day, plus any exercise you log
              </Typography>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {learned
                ? `${Math.round(expenditure.learnedShare * 100)}% from the ${learned.loggedDays} days you logged in the last ${LEARNING_DAYS / 7} weeks (${formatCalories(learned.value)}), the rest from the Mifflin-St Jeor formula (${formatCalories(expenditure.formula)}). The more you log, the more it relies on your logs.`
                : 'From the Mifflin-St Jeor formula, using your height, weight, age and sex. After two weeks of logging food, with weigh-ins spread across them, it will learn from your actual results.'}
            </Typography>
          </div>
        </Stack>
      </CardContent>
    </Card>
  )
}
