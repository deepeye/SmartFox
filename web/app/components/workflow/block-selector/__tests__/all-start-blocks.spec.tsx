import type { TriggerProviderApiEntity } from '@dify/contracts/api/console/workspaces/types.gen'
import type { ReactElement } from 'react'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocale } from '#i18n'
import { useGetLanguage } from '@/context/i18n'
import { createConsoleQueryWrapper } from '@/test/console/query-data'
import {
  createTriggerEventResponseFixture,
  createTriggerProviderResponseFixture,
  seedTriggerPlugins,
} from '@/test/console/trigger-plugins'
import { createNode } from '../../__tests__/fixtures'
import { renderWorkflowComponent } from '../../__tests__/workflow-test-env'
import { BlockEnum } from '../../types'
import AllStartBlocks from '../all-start-blocks'

vi.mock('@/context/i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/context/i18n')>()),
  useGetLanguage: vi.fn(),
}))

vi.mock('#i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#i18n')>()),
  useLocale: vi.fn(),
}))

const mockUseGetLanguage = vi.mocked(useGetLanguage)
const mockUseLocale = vi.mocked(useLocale)

const createTriggerProvider = (overrides: Partial<TriggerProviderApiEntity> = {}) =>
  createTriggerProviderResponseFixture({
    name: 'provider-one',
    author: 'Provider Author',
    description: { en_US: 'desc', zh_Hans: '描述' },
    icon: 'icon',
    icon_dark: 'icon-dark',
    label: { en_US: 'Provider One', zh_Hans: '提供商一' },
    plugin_id: 'plugin-1',
    plugin_unique_identifier: 'plugin-1@1.0.0',
    events: [
      createTriggerEventResponseFixture({
        name: 'created',
        identity: {
          author: 'Provider Author',
          name: 'created',
          label: { en_US: 'Created', zh_Hans: '创建' },
        },
        description: { en_US: 'Created event', zh_Hans: '创建事件' },
      }),
    ],
    ...overrides,
  })

let triggerProviders: ReturnType<typeof createTriggerProviderResponseFixture>[] = []
let workflowNodes: ReturnType<typeof createNode>[] = []
const render = (ui: ReactElement) => {
  const { queryClient } = createConsoleQueryWrapper()
  seedTriggerPlugins(queryClient, triggerProviders)
  return renderWorkflowComponent(ui, { queryClient, initialStoreState: { nodes: workflowNodes } })
}

describe('AllStartBlocks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseGetLanguage.mockReturnValue('en_US')
    mockUseLocale.mockReturnValue('en-US')
    triggerProviders = [createTriggerProvider()]
    workflowNodes = []
  })

  // The combined start tab should merge built-in blocks and installed trigger plugins.
  describe('Content Rendering', () => {
    it('should render start blocks and trigger plugin actions', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()

      render(
        <AllStartBlocks
          searchText=""
          onSelect={onSelect}
          availableBlocksTypes={[BlockEnum.Start, BlockEnum.TriggerPlugin]}
          allowUserInputSelection
        />,
      )

      await waitFor(() => {
        expect(screen.getByText('workflow.blocks.start')).toBeInTheDocument()
      })

      expect(screen.queryByText('workflow.tabs.allTriggers')).not.toBeInTheDocument()
      expect(screen.getByText('workflow.blocks.mostCommon')).toBeInTheDocument()
      expect(screen.getByText('Provider One')).toBeInTheDocument()
      await user.click(screen.getByText('workflow.blocks.start'))
      expect(onSelect).toHaveBeenCalledWith(BlockEnum.Start)

      await user.click(screen.getByText('Provider One'))
      await user.click(screen.getByText('Created'))

      expect(onSelect).toHaveBeenCalledWith(
        BlockEnum.TriggerPlugin,
        expect.objectContaining({
          provider_id: 'provider-one',
          event_name: 'created',
        }),
      )
    })

    it.each(['popover', 'panel'] as const)(
      'does not render Marketplace links in the %s variant',
      async (variant) => {
        render(
          <AllStartBlocks
            variant={variant}
            searchText=""
            onSelect={vi.fn()}
            availableBlocksTypes={[BlockEnum.Start, BlockEnum.TriggerPlugin]}
            allowUserInputSelection
          />,
        )

        await waitFor(() => {
          expect(screen.getByText('workflow.blocks.start')).toBeInTheDocument()
        })
        expect(screen.getByText('Provider One')).toBeInTheDocument()
        expect(screen.queryByRole('link')).not.toBeInTheDocument()
      },
    )

    it('should show the user input conflict state without allowing another start selection', () => {
      const onSelect = vi.fn()
      workflowNodes = [createNode({ id: 'start', data: { type: BlockEnum.Start } })]

      render(
        <AllStartBlocks
          searchText=""
          onSelect={onSelect}
          availableBlocksTypes={[BlockEnum.Start, BlockEnum.TriggerPlugin]}
          hasUserInputNode
        />,
      )

      expect(
        screen.getByText('workflow.nodes.startPlaceholder.userInputConflictTip'),
      ).toBeInTheDocument()
      expect(screen.queryByText('workflow.tabs.allTriggers')).not.toBeInTheDocument()
      const userInputButton = screen.getByRole('button', { name: 'workflow.blocks.start' })
      expect(userInputButton).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByText('common.operation.added')).toBeInTheDocument()
      const disabledRegion = userInputButton.closest('[inert]')
      expect(disabledRegion).toHaveAttribute('inert')

      fireEvent.click(userInputButton)
      fireEvent.click(screen.getByText('Provider One'))

      expect(onSelect).not.toHaveBeenCalled()
    })

    it('should keep user input visible but disabled when another trigger already exists', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()

      render(
        <AllStartBlocks
          searchText=""
          onSelect={onSelect}
          availableBlocksTypes={[BlockEnum.Start, BlockEnum.TriggerSchedule]}
          hasTriggerNode
        />,
      )

      expect(screen.queryByText('workflow.tabs.allTriggers')).not.toBeInTheDocument()
      const userInputButton = screen.getByRole('button', {
        name: /workflow\.blocks\.start.*workflow\.nodes\.startPlaceholder\.userInputConflictTip/,
      })
      expect(userInputButton).toHaveAttribute('aria-disabled', 'true')

      await user.hover(userInputButton)

      expect(
        await screen.findByText('workflow.nodes.startPlaceholder.userInputConflictTip'),
      ).toBeInTheDocument()

      fireEvent.click(userInputButton)
      expect(onSelect).not.toHaveBeenCalled()

      await user.click(screen.getByText('workflow.blocks.trigger-schedule'))
      expect(onSelect).toHaveBeenCalledWith(BlockEnum.TriggerSchedule)
    })
  })

  // Empty filter states should surface the no-results fallback.
  describe('Filtered Empty State', () => {
    it('should show the no-results state when trigger search has no matches', () => {
      triggerProviders = []

      render(
        <AllStartBlocks
          searchText="missing"
          onSelect={vi.fn()}
          availableBlocksTypes={[BlockEnum.TriggerPlugin]}
        />,
      )

      expect(
        screen.getByText('workflow.nodes.startPlaceholder.noTriggersFound'),
      ).toBeInTheDocument()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })
})
