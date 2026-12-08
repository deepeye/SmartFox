import type { DatasourceProviderAuthResponse } from '@dify/contracts/api/console/auth/types.gen'
import type { ComponentProps } from 'react'
import type { consoleClient } from '@/service/console'
import type { ConsoleQueryTestOptions } from '@/test/console/query-data'
import { zPluginCategoryInstalledPluginResponse } from '@dify/contracts/api/console/workspaces/zod.gen'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import ReadmePanel from '@/app/components/plugins/readme-panel'
import { toast } from '@/app/notifications'
import { AppToaster } from '@/app/notifications/app-toaster'
import { ThemeProvider } from '@/features/theme/provider'
import { consoleQuery } from '@/service/console'
import { seedModelProviderQueries } from '@/test/console/model-provider'
import { createConsoleQueryClient, renderWithConsoleQuery } from '@/test/console/query-data'
import { createDeferred } from '@/test/deferred'
import { createPluginEntity } from '@/test/fixtures/plugin'
import DataSourcePage from '../index'

const api = vi.hoisted(() => ({
  sources: vi.fn<typeof consoleClient.auth.plugin.datasource.list.get>(),
  installed: vi.fn<typeof consoleClient.workspaces.current.plugin.byCategory.list.get>(),
  uninstall: vi.fn<typeof consoleClient.workspaces.current.plugin.uninstall.post>(),
  readme: vi.fn<typeof consoleClient.workspaces.current.plugin.readme.get>(),
}))
vi.mock('@/app/components/base/amplitude/utils', () => ({ trackEvent: vi.fn() }))
vi.mock('@/service/console', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/service/console')>()
  const { withConsoleResponses } = await import('@/test/console/service-responses')
  return {
    ...actual,
    consoleQuery: withConsoleResponses(actual.consoleQuery, {
      'workspaces.current.plugin.uninstall.post': api.uninstall,
      'auth.plugin.datasource.list.get': api.sources,
      'workspaces.current.plugin.readme.get': api.readme,
      'workspaces.current.plugin.byCategory.list.get': api.installed,
      'workspaces.current.plugin.list.latestVersions.post': async () => ({ versions: {} }),
      'workspaces.current.plugin.list.installations.ids.post': async () => ({ plugins: [] }),
      'workspaces.current.plugin.permission.fetch.get': async () => ({
        install_permission: 'everyone',
        debug_permission: 'everyone',
      }),
      'workspaces.current.plugin.autoUpgrade.fetch.get': async () => ({
        category: 'datasource',
        auto_upgrade: {
          strategy_setting: 'disabled',
          upgrade_mode: 'all',
          upgrade_time_of_day: 0,
          include_plugins: [],
          exclude_plugins: [],
        },
      }),
    }),
  }
})

const providers = ['Dify', 'Partner'].map((name, index) => ({
  author: name,
  provider: name.toLowerCase(),
  plugin_id: `plugin-${index + 1}`,
  plugin_unique_identifier: `plugin-${index + 1}:1.0.0@test`,
  icon: 'icon.svg',
  name: `${name} Source`,
  label: { en_US: `${name} Source` },
  description: { en_US: `${name} Description` },
  credential_schema: [],
  oauth_schema: null,
  credentials_list: [],
})) satisfies DatasourceProviderAuthResponse[]
const installedPlugin = zPluginCategoryInstalledPluginResponse.parse({
  ...createPluginEntity(),
  name: 'datasource-plugin',
  installation_id: 'plugin-entity-id',
  plugin_id: 'plugin-1',
  plugin_unique_identifier: providers[0]!.plugin_unique_identifier,
  declaration: {
    ...createPluginEntity().declaration,
    category: 'datasource',
    label: { en_US: 'Dify Source' },
  },
})
beforeEach(() => {
  api.sources.mockReset().mockResolvedValue({ result: providers })
  api.installed.mockReset().mockResolvedValue({ plugins: [], has_more: false, builtin_tools: [] })
  api.uninstall.mockReset().mockResolvedValue({ success: true })
  api.readme.mockReset().mockResolvedValue({ readme: '# Datasource setup guide' })
})
afterEach(() => act(() => toast.dismiss()))

function setup(
  options: ConsoleQueryTestOptions = {},
  props: ComponentProps<typeof DataSourcePage> = {},
) {
  const queryClient = createConsoleQueryClient()
  seedModelProviderQueries(queryClient)
  renderWithConsoleQuery(
    <ThemeProvider defaultPreference="light">
      <NuqsTestingAdapter>
        <DataSourcePage {...props} />
        <ReadmePanel />
        <AppToaster />
      </NuqsTestingAdapter>
    </ThemeProvider>,
    {
      queryClient,
      workspacePermissionKeys: [
        'plugin.plugin_preferences',
        'plugin.install',
        'plugin.delete',
        'credential.use',
      ],
      systemFeatures: { enable_marketplace: false, rbac_enabled: true },
      ...options,
    },
  )
  return { queryClient, user: userEvent.setup() }
}

async function renderEmptyDataSourcePage(enableMarketplace: boolean) {
  api.sources.mockResolvedValue({ result: [] })
  const { user } = setup(
    { systemFeatures: { enable_marketplace: enableMarketplace } },
    { stickyToolbar: true },
  )
  expect(await screen.findByText('common.dataSourcePage.installFirst')).toBeInTheDocument()
  expect(screen.getByRole('searchbox')).toBeInTheDocument()
  return user
}

async function expectAutoUpdateDialogOpens(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /plugin.autoUpdate.autoUpdate/ }))
  expect(
    await screen.findByRole('dialog', { name: 'plugin.autoUpdate.autoUpdateSettings' }),
  ).toBeInTheDocument()
}

it('shows empty-state guidance without marketplace recommendations when disabled', async () => {
  const user = await renderEmptyDataSourcePage(false)
  expect(
    screen.queryByRole('button', { name: 'modelProvider.modelProvider.installDataSource' }),
  ).not.toBeInTheDocument()
  await expectAutoUpdateDialogOpens(user)
})

it('replaces the initial loading state with actual datasource cards', async () => {
  const response = createDeferred<Awaited<ReturnType<typeof api.sources>>>()
  api.sources.mockReturnValueOnce(response.promise)
  setup()
  expect(screen.getByRole('status', { name: 'common.loading' })).toBeInTheDocument()
  expect(screen.queryByText('common.dataSourcePage.installFirst')).not.toBeInTheDocument()
  await act(async () => response.resolve({ result: providers }))
  expect(await screen.findByRole('heading', { name: 'Dify Source' })).toBeInTheDocument()
  expect(screen.queryByRole('status', { name: 'common.loading' })).not.toBeInTheDocument()
})

it('filters installed sources, announces result counts, and restores them when search clears', async () => {
  const { user } = setup()
  await screen.findByRole('heading', { name: 'Dify Source' })
  const search = screen.getByRole('searchbox')
  await user.type(search, 'partner')
  expect(screen.queryByRole('heading', { name: 'Dify Source' })).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Partner Source' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(
    'plugin.category.datasources: plugin.marketplace.pluginsResult:{"num":1}',
  )
  await user.clear(search)
  await user.type(search, 'missing')
  expect(screen.getByRole('status')).toHaveTextContent(
    'plugin.category.datasources: plugin.marketplace.pluginsResult:{"num":0}',
  )
  await user.clear(search)
  expect(screen.getByRole('heading', { name: 'Dify Source' })).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('refreshes installed sources and the pipeline catalog after removing a plugin from its real menu', async () => {
  api.installed.mockResolvedValue({
    plugins: [installedPlugin],
    has_more: false,
    builtin_tools: [],
  })
  const { user, queryClient } = setup()
  await user.click(
    await screen.findByRole('button', {
      name: 'common.operation.moreActionsFor:{"name":"Dify Source"}',
    }),
  )
  await user.click(
    await screen.findByRole('menuitem', { name: 'plugin.detailPanel.operation.remove' }),
  )
  const dialog = await screen.findByRole('alertdialog', { name: 'plugin.action.delete' })
  const catalogKey = consoleQuery.rag.pipelines.datasourcePlugins.get.queryKey()
  queryClient.setQueryData(catalogKey, [])
  api.uninstall.mockImplementationOnce(async () => {
    api.sources.mockResolvedValue({ result: [providers[1]!] })
    api.installed.mockResolvedValue({ plugins: [], has_more: false, builtin_tools: [] })
    return { success: true }
  })
  await user.click(within(dialog).getByRole('button', { name: 'common.operation.confirm' }))
  await waitFor(() =>
    expect(api.uninstall).toHaveBeenCalledExactlyOnceWith({
      body: { plugin_installation_id: installedPlugin.id, preserve_credentials: false },
    }),
  )
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: 'Dify Source' })).not.toBeInTheDocument(),
  )
  expect(screen.getByRole('heading', { name: 'Partner Source' })).toBeInTheDocument()
  expect(queryClient.getQueryState(catalogKey)?.isInvalidated).toBe(true)
  expect(api.installed).toHaveBeenLastCalledWith({
    params: { category: 'datasource' },
    query: { page: 1, page_size: 100 },
  })
})

it('identifies the installed version and opens that plugin documentation from the card menu', async () => {
  api.installed.mockResolvedValue({
    plugins: [installedPlugin],
    has_more: false,
    builtin_tools: [],
  })
  const { user } = setup()
  expect((await screen.findAllByText('1.0.0')).length).toBeGreaterThan(0)
  await user.click(
    screen.getByRole('button', { name: 'common.operation.moreActionsFor:{"name":"Dify Source"}' }),
  )
  await user.click(
    await screen.findByRole('menuitem', { name: 'plugin.detailPanel.operation.viewReadme' }),
  )
  expect(await screen.findByRole('heading', { name: 'Datasource setup guide' })).toBeInTheDocument()
  expect(api.readme).toHaveBeenCalledWith({
    query: {
      plugin_unique_identifier: installedPlugin.plugin_unique_identifier,
      language: 'en_US',
    },
  })
  await user.click(screen.getByRole('button', { name: 'common.operation.close' }))
  await waitFor(() =>
    expect(
      screen.queryByRole('heading', { name: 'Datasource setup guide' }),
    ).not.toBeInTheDocument(),
  )
})
