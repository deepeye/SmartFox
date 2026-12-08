import type { ComponentProps, ReactElement } from 'react'
import type { consoleClient } from '@/service/console'
import {
  zPluginDecodeResponse,
  zPluginEntity,
} from '@dify/contracts/api/console/workspaces/zod.gen'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PluginSource } from '@/app/components/plugins/types'
import { toast } from '@/app/notifications'
import { AppToaster } from '@/app/notifications/app-toaster'
import { consoleQuery } from '@/service/console'
import { normalizeInstalledPluginDetail } from '@/service/use-plugins'
import { seedModelProviderQueries } from '@/test/console/model-provider'
import { createConsoleQueryClient, renderWithConsoleQuery } from '@/test/console/query-data'
import { createDeferred } from '@/test/deferred'
import { createPluginEntity } from '@/test/fixtures/plugin'
import { createNuqsTestRenderer } from '@/test/nuqs-testing'
import DetailHeader from '../index'

const api = vi.hoisted(() => ({
  releases: vi.fn<typeof fetch>(),
  uninstall: vi.fn<typeof consoleClient.workspaces.current.plugin.uninstall.post>(),
  upload: vi.fn<typeof consoleClient.workspaces.current.plugin.upload.github.post>(),
  upgrade: vi.fn<typeof consoleClient.workspaces.current.plugin.upgrade.github.post>(),
  models: vi.fn<typeof consoleClient.workspaces.current.models.modelTypes.byModelType.get>(),
}))
vi.mock('@/service/console', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/service/console')>()
  const { withConsoleResponses, withConsoleClientResponses } =
    await import('@/test/console/service-responses')
  return {
    ...actual,
    consoleQuery: withConsoleResponses(actual.consoleQuery, {
      'workspaces.current.plugin.uninstall.post': api.uninstall,
      'workspaces.current.models.modelTypes.byModelType.get': api.models,
      'workspaces.current.modelProviders.summary.get': async () => ({ data: [], plugins: {} }),
      'workspaces.current.plugin.list.installations.ids.post': async () => ({ plugins: [] }),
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
    consoleClient: withConsoleClientResponses(actual.consoleClient, {
      'workspaces.current.plugin.upload.github.post': api.upload,
      'workspaces.current.plugin.upgrade.github.post': api.upgrade,
      'workspaces.current.plugin.tasks.get': async () => ({ tasks: [] }),
    }),
  }
})

const installed = zPluginEntity.parse({
  ...createPluginEntity(),
  installation_id: 'plugin-entity-id',
  name: 'plugin-entity',
})
const manifest = { ...installed.declaration, category: 'model', version: '2.0.0', tags: [] }
const detail = normalizeInstalledPluginDetail(
  zPluginEntity.parse({
    ...installed,
    source: 'github',
    declaration: { ...installed.declaration, category: 'model' },
    meta: { repo: 'owner/repo', version: 'v1.0.0', package: 'plugin.difypkg' },
  }),
)
const uploadedPackage = zPluginDecodeResponse.parse({
  unique_identifier: 'langgenius/plugin-entity:2.0.0@test',
  manifest,
})
const releases = [
  {
    tag: 'v2.0.0',
    assets: [
      { downloadUrl: 'https://github.com/owner/repo/releases/download/v2.0.0/plugin.difypkg' },
    ],
  },
]
let queryClient: ReturnType<typeof createConsoleQueryClient>
const render = createNuqsTestRenderer((ui: ReactElement) => {
  queryClient = createConsoleQueryClient()
  seedModelProviderQueries(queryClient)
  return renderWithConsoleQuery(ui, { queryClient, features: {} })
})
function setup(props: Partial<ComponentProps<typeof DetailHeader>> = {}) {
  const onUpdate = vi.fn<() => void | Promise<void>>()
  render(
    <>
      <DetailHeader detail={detail} onUpdate={onUpdate} {...props} />
      <AppToaster timeout={0} />
    </>,
  )
  return { user: userEvent.setup(), onUpdate }
}
beforeEach(() => {
  api.releases.mockReset().mockImplementation(async (url) => {
    if (url !== 'https://ungh.cc/repos/owner/repo/releases')
      throw new Error(`Unexpected request: ${url instanceof Request ? url.url : url}`)
    return Response.json({ releases })
  })
  vi.stubGlobal('fetch', api.releases)
  api.uninstall.mockReset().mockResolvedValue({ success: true })
  api.upload.mockReset().mockResolvedValue(uploadedPackage)
  api.upgrade.mockReset().mockResolvedValue({ all_installed: true, task_id: '' })
  api.models.mockReset().mockResolvedValue({ data: [] })
})
afterEach(() => {
  vi.unstubAllGlobals()
  act(() => toast.dismiss())
})

it('updates the selected GitHub package, refreshes model catalogs, and keeps the modal pending until its consumer finishes', async () => {
  const refresh = createDeferred<void>()
  const onUpdate = vi.fn(() => refresh.promise)
  const { user } = setup({ onUpdate })
  await user.click(screen.getByRole('button', { name: 'plugin.detailPanel.operation.update' }))
  const dialog = await screen.findByRole('dialog', {
    name: 'plugin.installFromGitHub.updatePlugin',
  })
  await user.click(
    within(dialog).getByRole('combobox', { name: 'plugin.installFromGitHub.selectVersion' }),
  )
  await user.click(await screen.findByRole('option', { name: 'v2.0.0' }))
  await user.click(
    within(dialog).getByRole('combobox', { name: 'plugin.installFromGitHub.selectPackage' }),
  )
  await user.click(await screen.findByRole('option', { name: 'plugin.difypkg' }))
  await user.click(within(dialog).getByRole('button', { name: 'plugin.installModal.next' }))
  await user.click(
    await within(dialog).findByRole('button', { name: 'plugin.installModal.install' }),
  )
  await waitFor(() => expect(onUpdate).toHaveBeenCalledOnce())
  expect(api.releases).toHaveBeenCalledExactlyOnceWith('https://ungh.cc/repos/owner/repo/releases')
  expect(api.upload).toHaveBeenCalledWith({
    body: { repo: 'owner/repo', version: 'v2.0.0', package: 'plugin.difypkg' },
  })
  expect(api.upgrade).toHaveBeenCalledWith({
    body: {
      repo: 'owner/repo',
      version: 'v2.0.0',
      package: 'plugin.difypkg',
      original_plugin_unique_identifier: detail.plugin_unique_identifier,
      new_plugin_unique_identifier: uploadedPackage.unique_identifier,
    },
  })
  expect(
    within(dialog).getByRole('button', { name: 'plugin.installModal.installing' }),
  ).toHaveAttribute('aria-disabled', 'true')
  expect(dialog).toBeInTheDocument()
  // No model picker is on screen, so the model catalog is marked stale instead of refetched.
  await waitFor(() =>
    expect(
      queryClient.getQueryState(
        consoleQuery.workspaces.current.models.modelTypes.byModelType.get.queryKey({
          input: { params: { model_type: 'llm' } },
        }),
      )?.isInvalidated,
    ).toBe(true),
  )
  await act(async () => refresh.resolve())
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
  expect(
    screen.getByRole('button', { name: 'plugin.detailPanel.operation.update' }),
  ).toBeInTheDocument()
})

it.each([{ availableReleases: [] }, { availableReleases: [{ tag: 'v1.0.0', assets: [] }] }])(
  'keeps the installed plugin usable when GitHub has no newer release: %j',
  async ({ availableReleases }) => {
    api.releases.mockResolvedValueOnce(Response.json({ releases: availableReleases }))
    const { user, onUpdate } = setup()
    await user.click(screen.getByRole('button', { name: 'plugin.detailPanel.operation.update' }))
    if (availableReleases.length) await screen.findByText('No new version available')
    expect(
      screen.queryByRole('dialog', { name: 'plugin.installFromGitHub.updatePlugin' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'plugin.detailPanel.operation.update' }),
    ).toBeEnabled()
    expect(api.upload).not.toHaveBeenCalled()
    expect(api.upgrade).not.toHaveBeenCalled()
    expect(onUpdate).not.toHaveBeenCalled()
  },
)

it.each([PluginSource.marketplace, PluginSource.local])(
  'does not offer update actions for the %s source',
  async (source) => {
    const { user } = setup({ detail: { ...detail, source } })

    expect(
      screen.queryByRole('button', { name: 'plugin.detailPanel.operation.update' }),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'plugin.detailPanel.operation.moreActions' }),
    )
    expect(
      screen.queryByRole('menuitem', { name: 'plugin.detailPanel.operation.checkUpdate' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: 'plugin.detailPanel.operation.viewDetail' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('menuitem', { name: 'plugin.detailPanel.operation.remove' }),
    ).toBeInTheDocument()
  },
)

it('opens GitHub repository and package information from the real action menu', async () => {
  const { user } = setup()
  await user.click(screen.getByRole('button', { name: 'plugin.detailPanel.operation.moreActions' }))
  await user.click(
    await screen.findByRole('menuitem', { name: 'plugin.detailPanel.operation.info' }),
  )
  const dialog = await screen.findByRole('dialog', { name: 'plugin.pluginInfoModal.title' })
  expect(within(dialog).getByText('https://github.com/owner/repo')).toBeInTheDocument()
  expect(within(dialog).getByText('1.0.0')).toBeInTheDocument()
  expect(within(dialog).getByText('plugin.difypkg')).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'common.operation.close' }))
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
  expect(
    screen.getByRole('button', { name: 'plugin.detailPanel.operation.moreActions' }),
  ).toBeEnabled()
})

it('restores the removal confirmation after a failed request and permits retry', async () => {
  const removal = createDeferred<Awaited<ReturnType<typeof api.uninstall>>>()
  api.uninstall.mockReturnValueOnce(removal.promise)
  const { user, onUpdate } = setup()
  await user.click(screen.getByRole('button', { name: 'plugin.detailPanel.operation.moreActions' }))
  await user.click(
    await screen.findByRole('menuitem', { name: 'plugin.detailPanel.operation.remove' }),
  )
  const dialog = await screen.findByRole('alertdialog', { name: 'plugin.action.delete' })
  const confirm = within(dialog).getByRole('button', { name: 'common.operation.confirm' })
  await user.click(confirm)
  await user.keyboard('{Escape}')
  expect(dialog).toBeInTheDocument()
  await act(async () => removal.reject(new Error('Removal failed')))
  await waitFor(() => expect(confirm).not.toHaveAttribute('aria-disabled'))
  expect(onUpdate).not.toHaveBeenCalled()
  await user.click(confirm)
  await waitFor(() => expect(onUpdate).toHaveBeenCalledExactlyOnceWith(true))
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
  expect(api.uninstall).toHaveBeenCalledTimes(2)
})
