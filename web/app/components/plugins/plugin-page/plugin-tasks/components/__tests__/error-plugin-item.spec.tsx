import type { PluginStatus } from '@/app/components/plugins/types'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PermissionType, PluginSource, TaskStatus } from '@/app/components/plugins/types'
import { renderWithConsoleQuery } from '@/test/console/query-data'
import ErrorPluginItem from '../error-plugin-item'

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('@/app/components/plugins/install-plugin/hooks/use-refresh-plugin-list', () => ({
  default: () => ({ refreshPluginList: refresh }),
}))
vi.mock('@/service/console', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/service/console')>()
  const { withConsoleResponses, withConsoleClientResponses } =
    await import('@/test/console/service-responses')
  return {
    ...actual,
    consoleClient: withConsoleClientResponses(actual.consoleClient, {
      'workspaces.current.plugin.permission.fetch.get': async () => ({
        install_permission: PermissionType.everyone,
        debug_permission: PermissionType.everyone,
      }),
    }),
    consoleQuery: withConsoleResponses(actual.consoleQuery, {
      'workspaces.current.plugin.list.installations.ids.post': async () => ({ plugins: [] }),
      'workspaces.current.plugin.tasks.get': async () => ({ tasks: [] }),
    }),
  }
})

vi.mock(
  '@/app/components/plugins/install-plugin/hooks/use-workspace-plugin-install-permission',
  () => ({
    default: () => ({
      canInstallPlugin: true,
      currentDifyVersion: '1.0.0',
    }),
  }),
)

const mockGetIconUrl = vi.fn((icon: string) => `https://icons/${icon}`)

const createPlugin = (overrides: Partial<PluginStatus> = {}): PluginStatus => ({
  plugin_unique_identifier: 'org/plugin:1.0.0',
  plugin_id: 'org/plugin',
  source: PluginSource.marketplace,
  status: TaskStatus.failed,
  message: '',
  icon: 'icon.png',
  labels: { en_US: 'Test Plugin' },
  taskId: 'task-1',
  ...overrides,
})

describe('ErrorPluginItem', () => {
  const renderError = (overrides: Partial<PluginStatus> = {}) => {
    const onClear = vi.fn()
    renderWithConsoleQuery(
      <ErrorPluginItem
        plugin={createPlugin(overrides)}
        getIconUrl={mockGetIconUrl}
        language="en_US"
        onClear={onClear}
      />,
    )
    return { onClear }
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([
    [PluginSource.marketplace, 'org/plugin', 'unknown', null],
    [PluginSource.github, 'org/plugin', 'github', 'plugin.task.installFromGithub'],
    [
      PluginSource.github,
      'https://github.com/user/repo',
      'github',
      'plugin.task.installFromGithub',
    ],
  ] as const)(
    'derives the error and retry action from %s, not the id %s',
    (source, plugin_id, message, action) => {
      renderError({ source, plugin_id })
      expect(screen.getByText('Test Plugin')).toBeInTheDocument()
      expect(screen.getByText(`plugin.task.errorMsg.${message}`)).toBeInTheDocument()
      if (action) expect(screen.getByRole('button', { name: action })).toBeInTheDocument()
      else
        expect(
          screen.queryByRole('button', { name: /plugin.task.installFrom/ }),
        ).not.toBeInTheDocument()
    },
  )

  it.each([
    [PluginSource.local, 'my-github-plugin'],
    [PluginSource.debugging, 'remote-plugin'],
  ] as const)(
    'shows the unknown error without a retry action for %s, not the id %s',
    (source, plugin_id) => {
      renderError({ source, plugin_id })
      expect(screen.getByText('Test Plugin')).toBeInTheDocument()
      expect(screen.getByText('plugin.task.errorMsg.unknown')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /plugin.task.installFrom/ }),
      ).not.toBeInTheDocument()
    },
  )

  it('shows the server error and lets the user clear the failed task', async () => {
    const user = userEvent.setup()
    const { onClear } = renderError({ message: 'Custom error occurred' })
    expect(screen.getByText('Custom error occurred')).toBeInTheDocument()
    expect(screen.queryByText('plugin.task.errorMsg.unknown')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear Test Plugin' }))
    expect(onClear).toHaveBeenCalledOnce()
  })
})
