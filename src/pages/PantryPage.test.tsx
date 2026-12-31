import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { BasicFood, RecipeFood } from '../db/db'
import { listFoods, saveFood } from '../db/foods'
import { defaultSettings, saveSettings } from '../db/settings'
import { breakDb } from '../test/breakDb'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

const banana: BasicFood = {
  id: 'banana',
  kind: 'basic',
  name: 'Banana',
  servingAmount: 1,
  servingUnit: '',
  calories: 105,
  proteinG: 1.3,
  carbsG: 27,
  fatG: 0.4,
  fiberG: 3.1,
}
const milk: BasicFood = {
  id: 'milk',
  kind: 'basic',
  name: '2% milk',
  servingAmount: 1,
  servingUnit: 'cup',
  calories: 122,
  proteinG: 8.1,
  carbsG: 12,
  fatG: 4.8,
  fiberG: 0,
}
const peanutButter: BasicFood = {
  id: 'pb',
  kind: 'basic',
  name: 'Peanut butter',
  servingAmount: 2,
  servingUnit: 'tbsp',
  calories: 190,
  proteinG: 7,
  carbsG: 7,
  fatG: 16,
  fiberG: 2,
}
const flax: BasicFood = {
  id: 'flax',
  kind: 'basic',
  name: 'Ground flax seed',
  servingAmount: 1,
  servingUnit: 'tbsp',
  calories: 37,
  proteinG: 1.3,
  carbsG: 2,
  fatG: 3,
  fiberG: 1.9,
}
const smoothie: RecipeFood = {
  id: 'smoothie',
  kind: 'recipe',
  name: 'Smoothie',
  servings: 1,
  ingredients: [
    { foodId: 'banana', amount: 1, unit: '' },
    { foodId: 'milk', amount: 1.5, unit: 'cup' },
  ],
}

async function seed(...foods: (BasicFood | RecipeFood)[]) {
  for (const food of foods) await saveFood(food)
}

async function foodRow(name: string) {
  const list = await screen.findByRole('list', { name: 'Foods' })
  const row = within(list)
    .getAllByRole('listitem')
    .find((item) => within(item).queryByText(name, { exact: true }))
  if (!row) throw new Error(`No row for ${name}`)
  return row
}

async function fillNutrition(
  user: ReturnType<typeof userEvent.setup>,
  values: { calories: string; protein?: string; carbs?: string; fat?: string; fiber?: string },
) {
  await user.type(screen.getByRole('spinbutton', { name: /Calories per serving/ }), values.calories)
  const macros = { Protein: values.protein, Carbs: values.carbs, Fat: values.fat, Fiber: values.fiber }
  for (const [name, value] of Object.entries(macros)) {
    if (value) await user.type(screen.getByRole('spinbutton', { name }), value)
  }
}

async function chooseIngredient(user: ReturnType<typeof userEvent.setup>, index: number, name: string, amount: string) {
  await user.type(await screen.findByRole('combobox', { name: `Ingredient ${index}` }), name)
  await user.click(await screen.findByRole('option', { name }))
  await user.type(screen.getByRole('spinbutton', { name: `Amount ${index}` }), amount)
}

describe('PantryPage', () => {
  it('shows an empty state', async () => {
    renderAppAt('/pantry')
    expect(await screen.findByText(/No foods yet/)).toBeInTheDocument()
  })

  it('adds a food with a unit', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/pantry')

    await user.click(await screen.findByRole('link', { name: 'Add food' }))
    await user.type(await screen.findByRole('textbox', { name: /Name/ }), '2% milk')
    await user.type(screen.getByRole('combobox', { name: 'Unit' }), 'cup')
    await fillNutrition(user, { calories: '122', protein: '8.1', carbs: '12', fat: '4.8', fiber: '0' })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/pantry'))
    expect(await foodRow('2% milk')).toHaveTextContent('1 cup · 122 cal8.1 g protein · 12 g carbs · 4.8 g fat · 0 g fiber')
    const [saved] = await listFoods()
    expect(saved).toMatchObject({
      kind: 'basic',
      name: '2% milk',
      servingAmount: 1,
      servingUnit: 'cup',
      calories: 122,
      proteinG: 8.1,
      carbsG: 12,
      fatG: 4.8,
      fiberG: 0,
    })
  })

  it('adds a food that is its own unit', async () => {
    const user = userEvent.setup()
    renderAppAt('/pantry/new')

    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Banana')
    await fillNutrition(user, { calories: '105', protein: '1.3', carbs: '27', fat: '0.4', fiber: '3.1' })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await foodRow('Banana')).toHaveTextContent('1 each · 105 cal1.3 g protein · 27 g carbs · 0.4 g fat · 3.1 g fiber')
  })

  it('requires a name and calories before saving', async () => {
    const user = userEvent.setup()
    renderAppAt('/pantry/new')
    const save = await screen.findByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()

    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Water')
    expect(save).toBeDisabled()
    await user.type(screen.getByRole('spinbutton', { name: /Calories per serving/ }), '0')
    expect(save).toBeEnabled()
  })

  it('saves macros left blank as 0', async () => {
    const user = userEvent.setup()
    renderAppAt('/pantry/new')

    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Black coffee')
    await fillNutrition(user, { calories: '2', protein: '0.3' })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await foodRow('Black coffee')).toHaveTextContent('0.3 g protein · 0 g carbs · 0 g fat · 0 g fiber')
    const [saved] = await listFoods()
    expect(saved).toMatchObject({ calories: 2, proteinG: 0.3, carbsG: 0, fatG: 0, fiberG: 0 })
  })

  it('shows only tracked macros, and keeps the values of hidden ones when editing', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, untrackedMacros: ['carbsG', 'fiberG'] })
    await seed(milk)
    renderAppAt('/pantry')

    expect(await foodRow('2% milk')).toHaveTextContent('1 cup · 122 cal8.1 g protein · 4.8 g fat')
    expect(await foodRow('2% milk')).not.toHaveTextContent('carbs')

    await user.click(screen.getByRole('link', { name: /^2% milk/ }))
    expect(await screen.findByRole('spinbutton', { name: 'Protein' })).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: 'Carbs' })).not.toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: 'Fiber' })).not.toBeInTheDocument()

    const fat = screen.getByRole('spinbutton', { name: 'Fat' })
    await user.clear(fat)
    await user.type(fat, '5')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => expect((await listFoods())[0]).toEqual({ ...milk, fatG: 5 }))
  })

  it('shows only calories when no macros are tracked', async () => {
    await saveSettings({ ...defaultSettings, untrackedMacros: ['proteinG', 'carbsG', 'fatG', 'fiberG'] })
    await seed(milk)
    renderAppAt('/pantry')

    expect(await foodRow('2% milk')).toHaveTextContent(/^2% milk1 cup · 122 cal$/)
  })

  it('edits an existing food, which updates recipes that use it', async () => {
    const user = userEvent.setup()
    await seed(banana, milk, smoothie)
    renderAppAt('/pantry')

    await user.click(await screen.findByRole('link', { name: /^Banana/ }))
    const calories = await screen.findByRole('spinbutton', { name: /Calories per serving/ })
    await user.clear(calories)
    await user.type(calories, '110')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await foodRow('Banana')).toHaveTextContent('1 each · 110 cal')
    expect(await foodRow('Smoothie')).toHaveTextContent('Recipe · 293 cal')
  })

  describe('changing a unit that recipes use', () => {
    const toast: RecipeFood = { id: 'toast', kind: 'recipe', name: 'PB toast', servings: 1, ingredients: [{ foodId: 'pb', amount: 2, unit: 'tbsp' }] }

    async function changeServing(user: ReturnType<typeof userEvent.setup>, amount: string, unit: string) {
      const size = await screen.findByRole('spinbutton', { name: /Serving size/ })
      await user.clear(size)
      await user.type(size, amount)
      const unitBox = screen.getByRole('combobox', { name: 'Unit' })
      await user.clear(unitBox)
      await user.type(unitBox, unit)
    }

    it('converts recipes’ amounts when the new unit converts, keeping the unit they were written in', async () => {
      const user = userEvent.setup()
      await seed(peanutButter, toast)
      renderAppAt('/pantry/pb')

      await changeServing(user, '6', 'tsp')
      expect(screen.queryByRole('heading', { name: 'Recipes to adjust' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Save' }))

      // 2 tbsp is still one serving.
      expect(await foodRow('PB toast')).toHaveTextContent('Recipe · 190 cal')
      expect((await listFoods()).find((food) => food.id === 'toast')).toEqual(toast)
    })

    it('asks for new amounts before saving when the new unit doesn’t convert', async () => {
      const user = userEvent.setup()
      await seed(peanutButter, toast)
      renderAppAt('/pantry/pb')

      await changeServing(user, '32', 'g')
      const section = screen.getByRole('region', { name: 'Recipes to adjust' })
      const amount = within(section).getByRole('spinbutton', { name: 'PB toast' })
      expect(within(section).getByText('Was 2 tbsp')).toBeInTheDocument()
      const save = screen.getByRole('button', { name: 'Save' })
      expect(save).toBeDisabled()

      await user.type(amount, '32')
      await user.click(save)

      expect(await foodRow('PB toast')).toHaveTextContent('Recipe · 190 cal')
      const saved = await listFoods()
      expect(saved.find((food) => food.id === 'pb')).toMatchObject({ servingAmount: 32, servingUnit: 'g' })
      expect(saved.find((food) => food.id === 'toast')).toEqual({ ...toast, ingredients: [{ foodId: 'pb', amount: 32, unit: 'g' }] })
    })

    it('asks again after switching to another unit that doesn’t convert', async () => {
      const user = userEvent.setup()
      await seed(peanutButter, toast)
      renderAppAt('/pantry/pb')

      await changeServing(user, '32', 'g')
      await user.type(screen.getByRole('spinbutton', { name: 'PB toast' }), '32')
      await changeServing(user, '1', 'scoop')

      expect(screen.getByRole('spinbutton', { name: 'PB toast' })).toHaveValue(null)
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('asks how many servings recipes use when a recipe they use changes its number of servings', async () => {
      const user = userEvent.setup()
      const breakfast: RecipeFood = {
        id: 'breakfast',
        kind: 'recipe',
        name: 'Breakfast',
        servings: 1,
        ingredients: [{ foodId: 'smoothie', amount: 1, unit: 'servings' }],
      }
      await seed(banana, milk, smoothie, breakfast)
      renderAppAt('/pantry/smoothie')

      const servings = await screen.findByRole('spinbutton', { name: /^Servings/ })
      await user.clear(servings)
      await user.type(servings, '2')
      const section = screen.getByRole('region', { name: 'Recipes to adjust' })
      expect(section).toHaveTextContent('This recipe will make 2 servings instead of 1')
      expect(within(section).getByText('Was 1 of 1 servings')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

      await user.type(within(section).getByRole('spinbutton', { name: 'Breakfast' }), '2')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await foodRow('Breakfast')).toHaveTextContent('Recipe · 288 cal')
      expect((await listFoods()).find((food) => food.id === 'breakfast')).toEqual({
        ...breakfast,
        ingredients: [{ foodId: 'smoothie', amount: 2, unit: 'servings' }],
      })
    })
  })

  it('builds a recipe from other foods and totals its nutrition', async () => {
    const user = userEvent.setup()
    await seed(banana, milk, peanutButter, flax)
    const { router } = renderAppAt('/pantry')

    await user.click(await screen.findByRole('link', { name: 'Add recipe' }))
    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Smoothie')
    await chooseIngredient(user, 1, 'Banana', '1')
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }))
    await chooseIngredient(user, 2, '2% milk', '1.5')
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }))
    await chooseIngredient(user, 3, 'Peanut butter', '4')
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }))
    await chooseIngredient(user, 4, 'Ground flax seed', '1')

    expect(screen.getByText('Total: 705 cal · 28.8 g protein · 61 g carbs · 42.6 g fat · 9 g fiber')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/pantry'))
    expect(await foodRow('Smoothie')).toHaveTextContent('Recipe · 705 cal28.8 g protein · 61 g carbs · 42.6 g fat · 9 g fiber')
    const saved = (await listFoods()).find((food) => food.name === 'Smoothie')
    expect(saved).toMatchObject({
      kind: 'recipe',
      servings: 1,
      ingredients: [
        { foodId: 'banana', amount: 1, unit: '' },
        { foodId: 'milk', amount: 1.5, unit: 'cup' },
        { foodId: 'pb', amount: 4, unit: 'tbsp' },
        { foodId: 'flax', amount: 1, unit: 'tbsp' },
      ],
    })
  })

  it('shows per-serving nutrition for a recipe that makes several servings', async () => {
    const user = userEvent.setup()
    await seed(banana)
    renderAppAt('/pantry/new-recipe')

    await user.type(await screen.findByRole('textbox', { name: /Name/ }), 'Banana bread')
    const servings = screen.getByRole('spinbutton', { name: /Servings/ })
    await user.clear(servings)
    await user.type(servings, '4')
    await chooseIngredient(user, 1, 'Banana', '4')

    expect(screen.getByText('Total: 420 cal · 5.2 g protein · 108 g carbs · 1.6 g fat · 12.4 g fiber')).toBeInTheDocument()
    expect(screen.getByText('Per serving: 105 cal · 1.3 g protein · 27 g carbs · 0.4 g fat · 3.1 g fiber')).toBeInTheDocument()
  })

  it('totals only tracked macros in a recipe', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, untrackedMacros: ['proteinG', 'fatG'] })
    await seed(banana)
    renderAppAt('/pantry/new-recipe')

    await chooseIngredient(user, 1, 'Banana', '2')

    expect(await screen.findByText('Total: 210 cal · 54 g carbs · 6.2 g fiber')).toBeInTheDocument()
  })

  it("doesn't offer a recipe as its own ingredient", async () => {
    const user = userEvent.setup()
    await seed(banana, milk, smoothie)
    renderAppAt('/pantry/smoothie')

    await user.click(await screen.findByRole('button', { name: 'Add ingredient' }))
    await user.click(screen.getByRole('combobox', { name: 'Ingredient 3' }))

    const options = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(options).toEqual(['2% milk', 'Banana'])
  })

  it('asks for foods before building a recipe', async () => {
    renderAppAt('/pantry/new-recipe')
    expect(await screen.findByText(/Add some foods first/)).toBeInTheDocument()
  })

  it('filters the list by name', async () => {
    const user = userEvent.setup()
    await seed(banana, milk, peanutButter)
    renderAppAt('/pantry')

    await user.type(await screen.findByRole('searchbox', { name: 'Search foods' }), 'BUTTER')

    const rows = within(screen.getByRole('list', { name: 'Foods' })).getAllByRole('listitem')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent('Peanut butter')
  })

  it('deletes a food and restores it with Undo', async () => {
    const user = userEvent.setup()
    await seed(banana, milk)
    renderAppAt('/pantry')

    await user.click(await screen.findByRole('button', { name: 'Delete Banana' }))
    expect(await screen.findByText('Deleted Banana')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: /^Banana/ })).not.toBeInTheDocument())
    expect((await listFoods()).map((f) => f.id)).toEqual(['milk'])

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(await screen.findByRole('link', { name: /^Banana/ })).toBeInTheDocument()
    expect((await listFoods()).map((f) => f.id)).toEqual(['milk', 'banana'])
  })

  it("won't delete a food that a recipe uses", async () => {
    const user = userEvent.setup()
    await seed(banana, milk, smoothie)
    renderAppAt('/pantry')

    await user.click(await screen.findByRole('button', { name: 'Delete Banana' }))

    expect(await screen.findByText("Can't delete Banana. It's used in Smoothie.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
    expect(await listFoods()).toHaveLength(3)
  })

  it('says when a food can’t be deleted, and keeps it', async () => {
    const user = userEvent.setup()
    await seed(banana, milk)
    renderAppAt('/pantry')
    const remove = await screen.findByRole('button', { name: 'Delete Banana' })
    await breakDb()

    await user.click(remove)

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn’t delete Banana\./)
    expect(screen.getByRole('link', { name: /^Banana/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('shows a problem instead of an empty list when foods can’t be loaded', async () => {
    const user = userEvent.setup()
    renderAppAt('/')
    await screen.findByText('Nothing logged yet today.')
    await breakDb()

    await user.click(screen.getByRole('link', { name: 'Pantry' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your foods.')
  })
})
