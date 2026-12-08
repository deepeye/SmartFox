import type { ComponentProps, ReactElement } from 'react'
import type { ModelProviderPluginSummary } from '../../index'
import type { consoleClient } from '@/service/console'
import { zPostWorkspacesCurrentPluginListInstallationsIdsResponse } from '@dify/contracts/api/console/workspaces/zod.gen'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PluginCategoryEnum } from '@/app/components/plugins/types'
import { toast } from '@/app/notifications'
import { AppToaster } from '@/app/notifications/app-toaster'
import { consoleQuery } from '@/service/console'
import { seedModelProviderQueries } from '@/test/console/model-provider'
import { createConsoleQueryClient, renderWithConsoleQuery } from '@/test/console/query-data'
import { seedWorkspacePermissionsQuery } from '@/test/console/workspace-permissions'
import { createDeferred } from '@/test/deferred'
import { createPluginEntity } from '@/test/fixtures/plugin'
import { createNuqsTestRenderer } from '@/test/nuqs-testing'
import ProviderCardActions from '../provider-card-actions'

const api = vi.hoisted(() => ({
  detail: vi.fn<typeof consoleClient.workspaces.current.plugin.list.installations.ids.post>(),
  uninstall: vi.fn<typeof consoleClient.workspaces.current.plugin.uninstall.post>(),
  releases: vi.fn<typeof fetch>(),
}))
vi.mock('@/service/console', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/service/console')>()
  const { withConsoleResponses, withConsoleClientResponses } =
    await import('@/test/console/service-responses')
  return {
    ...actual,
    consoleQuery: withConsoleResponses(actual.consoleQuery, {
      'workspaces.current.plugin.list.installations.ids.post': api.detail,
      'workspaces.current.plugin.uninstall.post': api.uninstall,
      'workspaces.current.models.modelTypes.byModelType.get': async () => ({ data: [] }),
      'workspaces.current.modelProviders.summary.get': async () => ({ data: [], plugins: {} }),
      'workspaces.current.plugin.permission.fetch.get': async () => ({
        install_permission: 'everyone',
        debug_permission: 'everyone',
      }),
    }),
    consoleClient: withConsoleClientResponses(actual.consoleClient, {
      'workspaces.current.plugin.uninstall.post': api.uninstall,
      'workspaces.current.plugin.tasks.get': async () => ({ tasks: [] }),
      'workspaces.current.plugin.permission.fetch.get': async () => ({
        install_permission: 'everyone',
        debug_permission: 'everyone',
      }),
      'workspaces.current.plugin.autoUpgrade.fetch.get': async () => ({
        category: 'model',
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

const installed = zPostWorkspacesCurrentPluginListInstallationsIdsResponse.parse({
  plugins: [
    {
      ...createPluginEntity(),
      installation_id: 'plugin-entity-id',
      name: 'plugin-entity',
      declaration: { ...createPluginEntity().declaration, category: PluginCategoryEnum.model },
    },
  ],
}).plugins[0]!
const github = zPostWorkspacesCurrentPluginListInstallationsIdsResponse.parse({
  plugins: [
    {
      ...installed,
      source: 'github',
      meta: { repo: 'owner/repo', version: 'v1.0.0', package: 'plugin.difypkg' },
    },
  ],
}).plugins[0]!
const summary = (
  overrides: Partial<ModelProviderPluginSummary> = {},
): ModelProviderPluginSummary => ({
  installation_id: installed.id,
  plugin_id: installed.plugin_id,
  plugin_unique_identifier: installed.plugin_unique_identifier,
  runtime_type: 'local',
  source: 'marketplace',
  version: '1.0.0',
  ...overrides,
})
const render = createNuqsTestRenderer((ui: ReactElement) => {
  const queryClient = createConsoleQueryClient()
  seedModelProviderQueries(queryClient)
  return renderWithConsoleQuery(ui, {
    queryClient,
    features: {},
    systemFeatures: { enable_marketplace: false, rbac_enabled: true },
    workspacePermissionKeys: ['plugin.install', 'plugin.delete'],
  })
})
function setup(
  props: ComponentProps<typeof ProviderCardActions> = {
    summary: summary(),
    providerLabel: 'Provider Plugin',
  },
) {
  const result = render(
    <>
      <ProviderCardActions {...props} />
      <AppToaster timeout={0} />
    </>,
  )
  return { ...result, user: userEvent.setup() }
}
const openActions = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(
    await screen.findByRole('button', { name: 'plugin.detailPanel.operation.moreActions' }),
  )
}
beforeEach(() => {
  api.detail.mockReset().mockResolvedValue({ plugins: [installed] })
  api.uninstall.mockReset().mockResolvedValue({ success: true })
  api.releases.mockReset().mockImplementation(async (url) => {
    if (url !== 'https://ungh.cc/repos/owner/repo/releases')
      throw new Error(`Unexpected request: ${url}`)
    return Response.json({ releases: [{ tag: 'v1.0.0', assets: [] }] })
  })
  vi.stubGlobal('fetch', api.releases)
})
afterEach(() => {
  vi.unstubAllGlobals()
  act(() => toast.dismiss())
})

it('loads GitHub package details only when the user opens plugin information', async () => {
  api.detail.mockResolvedValue({ plugins: [github] })
  const { user } = setup({
    summary: summary({ source: 'github' }),
    providerLabel: 'Provider Plugin',
  })
  expect(api.detail).not.toHaveBeenCalled()
  await openActions(user)
  await user.click(screen.getByRole('menuitem', { name: 'plugin.detailPanel.operation.info' }))
  const dialog = await screen.findByRole('dialog', { name: 'plugin.pluginInfoModal.title' })
  expect(within(dialog).getByText('https://github.com/owner/repo')).toBeInTheDocument()
  expect(within(dialog).getByText('plugin.difypkg')).toBeInTheDocument()
  expect(api.detail).toHaveBeenCalledExactlyOnceWith({
    body: { plugin_ids: [installed.plugin_id] },
  })
  await user.click(within(dialog).getByRole('button', { name: 'common.operation.close' }))
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
})

it('keeps a failed removal retryable without loading plugin details and refreshes caches after success', async () => {
  const removal = createDeferred<Awaited<ReturnType<typeof api.uninstall>>>()
  api.uninstall.mockReturnValueOnce(removal.promise)
  const onUpdate = vi.fn()
  const { user, queryClient } = setup({
    summary: summary(),
    providerLabel: 'Provider Plugin',
    onUpdate,
  })
  const providersKey = consoleQuery.workspaces.current.modelProviders.get.queryKey()
  const summaryKey = consoleQuery.workspaces.current.modelProviders.summary.get.queryKey()
  const installedKey = consoleQuery.workspaces.current.plugin.installedIds.get.queryKey({
    input: { query: { category: 'model' } },
  })
  const detailKey = consoleQuery.workspaces.current.plugin.list.installations.ids.post.queryKey({
    input: { body: { plugin_ids: [installed.plugin_id] } },
  })
  queryClient.setQueryData(providersKey, { data: [] })
  queryClient.setQueryData(summaryKey, { data: [], plugins: {} })
  queryClient.setQueryData(installedKey, { plugin_ids: [installed.plugin_id] })
  queryClient.setQueryData(detailKey, { plugins: [installed] })
  const relatedKeys = [providersKey, summaryKey, installedKey, detailKey]
  await openActions(user)
  await user.click(screen.getByRole('menuitem', { name: 'plugin.detailPanel.operation.remove' }))
  const dialog = await screen.findByRole('alertdialog')
  const confirm = within(dialog).getByRole('button', { name: 'common.operation.confirm' })
  await user.click(confirm)
  await user.click(confirm)
  expect(api.uninstall).toHaveBeenCalledExactlyOnceWith({
    body: {
      plugin_installation_id: installed.id,
      preserve_credentials: false,
    },
  })
  expect(onUpdate).not.toHaveBeenCalled()
  await user.keyboard('{Escape}')
  expect(dialog).toBeInTheDocument()
  await act(async () => removal.resolve({ success: false }))
  expect(dialog).toBeInTheDocument()
  for (const key of relatedKeys) expect(queryClient.getQueryState(key)?.isInvalidated).toBe(false)
  await user.click(confirm)
  await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
  expect(api.uninstall).toHaveBeenCalledTimes(2)
  for (const key of relatedKeys) expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
  expect(api.detail).not.toHaveBeenCalled()
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
})

it('loads GitHub details before checking releases from the summary menu', async () => {
  api.detail.mockResolvedValue({ plugins: [github] })
  const { user } = setup({
    summary: summary({ source: 'github' }),
    providerLabel: 'Provider Plugin',
  })
  await openActions(user)
  await user.click(
    screen.getByRole('menuitem', { name: 'plugin.detailPanel.operation.checkUpdate' }),
  )
  expect(await screen.findByText('No new version available')).toBeInTheDocument()
  expect(api.releases).toHaveBeenCalledExactlyOnceWith('https://ungh.cc/repos/owner/repo/releases')
})

it('revokes mutation controls but preserves GitHub plugin information', async () => {
  api.detail.mockResolvedValue({ plugins: [github] })
  const { user, queryClient } = setup({
    summary: summary({ source: 'github' }),
    providerLabel: 'Provider Plugin',
  })
  expect(
    screen.getByRole('button', { name: 'plugin.detailPanel.operation.update' }),
  ).toBeInTheDocument()
  await act(async () => seedWorkspacePermissionsQuery(queryClient, []))
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: 'plugin.detailPanel.operation.update' }),
    ).not.toBeInTheDocument(),
  )
  await openActions(user)
  expect(
    screen.queryByRole('menuitem', { name: 'plugin.detailPanel.operation.remove' }),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('menuitem', { name: 'plugin.detailPanel.operation.checkUpdate' }),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('menuitem', { name: 'plugin.detailPanel.operation.info' }))
  expect(
    await screen.findByRole('dialog', { name: 'plugin.pluginInfoModal.title' }),
  ).toBeInTheDocument()
  expect(api.uninstall).not.toHaveBeenCalled()
})

it('hides every marketplace plugin action once mutation controls are revoked', async () => {
  const { queryClient } = setup()
  expect(
    screen.queryByRole('button', { name: 'plugin.detailPanel.operation.update' }),
  ).not.toBeInTheDocument()
  await act(async () => seedWorkspacePermissionsQuery(queryClient, []))
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: 'plugin.detailPanel.operation.moreActions' }),
    ).not.toBeInTheDocument(),
  )
  expect(api.uninstall).not.toHaveBeenCalled()
})

it('blocks confirmation if delete permission is revoked while the dialog is open', async () => {
  const { user, queryClient } = setup()
  await openActions(user)
  await user.click(screen.getByRole('menuitem', { name: 'plugin.detailPanel.operation.remove' }))
  const dialog = await screen.findByRole('alertdialog')
  await act(async () => seedWorkspacePermissionsQuery(queryClient, []))
  const confirm = within(dialog).getByRole('button', { name: 'common.operation.confirm' })
  await waitFor(() => expect(confirm).toBeDisabled())
  await user.click(confirm)
  expect(api.uninstall).not.toHaveBeenCalled()
})
