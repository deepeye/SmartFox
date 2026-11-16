import { page } from 'vite-plus/test/browser'
import { render } from 'vitest-browser-react'
import CategoryEmptyState from '../category-empty-state'

beforeEach(async () => {
  await page.viewport(800, 600)
})

it.each([
  { category: 'trigger', key: 'plugin.list.noTriggerFound' },
  { category: 'agent-strategy', key: 'plugin.list.noAgentStrategyFound' },
  { category: 'extension', key: 'plugin.list.noExtensionFound' },
] as const)('renders the $category empty state', async ({ category, key }) => {
  await render(<CategoryEmptyState category={category} />)

  await expect.element(page.getByText(key)).toBeVisible()
  await expect.element(page.getByRole('link')).not.toBeInTheDocument()
})
