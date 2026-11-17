import type { ModelProviderPluginSummary } from '../index'
import type { PluginDetail, UpdatePluginPayload } from '@/app/components/plugins/types'
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogConfirmButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@langgenius/dify-ui/alert-dialog'
import { Button } from '@langgenius/dify-ui/button'
import { createDialogHandle, Dialog, DialogContent } from '@langgenius/dify-ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from '@langgenius/dify-ui/tooltip'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '#i18n'
import Badge from '@/app/components/base/badge'
import { GitHubInstallDialog } from '@/app/components/plugins/install-plugin/install-from-github/dialog'
import { OperationMenu } from '@/app/components/plugins/plugin-detail-panel/operation-menu'
import PluginInfoContent from '@/app/components/plugins/plugin-page/plugin-info'
import { usePluginSettingsAccess } from '@/app/components/plugins/plugin-page/use-reference-setting'
import { PluginSource } from '@/app/components/plugins/types'
import {
  beginGitHubPluginIntent,
  checkGitHubPluginUpdate,
} from '@/app/components/plugins/update-plugin/check-github-update'
import { consoleQuery } from '@/service/console'
import { normalizeInstalledPluginDetail } from '@/service/use-plugins'

type Props =
  | Readonly<{
      summary: ModelProviderPluginSummary
      providerLabel: string
      onUpdate?: () => void | Promise<void>
      detail?: never
    }>
  | Readonly<{
      detail: PluginDetail
      onUpdate?: () => void | Promise<void>
      summary?: never
      providerLabel?: never
    }>

const pluginSourceMap: Record<ModelProviderPluginSummary['source'], PluginSource> = {
  github: PluginSource.github,
  marketplace: PluginSource.marketplace,
  package: PluginSource.local,
  remote: PluginSource.debugging,
}

function ProviderCardActions(props: Props) {
  const { t } = useTranslation(['appDebug', 'common', 'plugin', 'appLog'])
  const queryClient = useQueryClient()
  const { canDeletePlugin, canUpdatePlugin } = usePluginSettingsAccess()
  const [githubDialog] = useState(() => createDialogHandle<UpdatePluginPayload>())
  const locale = useLocale()
  const { onUpdate } = props
  const pluginID = props.detail ? props.detail.plugin_id : props.summary.plugin_id
  const source = props.detail ? props.detail.source : pluginSourceMap[props.summary.source]
  const version = props.detail?.version ?? props.summary?.version
  const isFromGitHub = source === PluginSource.github
  const [info, setInfo] = useState<PluginDetail>()
  const [infoOpen, setInfoOpen] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const handlePluginChanged = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: consoleQuery.workspaces.current.modelProviders.summary.get.key(),
      }),
      queryClient.invalidateQueries({
        queryKey: consoleQuery.workspaces.current.plugin.installedIds.get.key(),
      }),
      queryClient.invalidateQueries({
        queryKey: consoleQuery.workspaces.current.plugin.list.installations.ids.post.key(),
      }),
      queryClient.invalidateQueries({
        queryKey: consoleQuery.workspaces.current.modelProviders.get.key(),
      }),
    ])
    await onUpdate?.()
  }

  const loadDetail = async () => {
    if (props.detail) return props.detail
    const response = await queryClient.query(
      consoleQuery.workspaces.current.plugin.list.installations.ids.post.queryOptions({
        input: { body: { plugin_ids: [pluginID] } },
      }),
    )
    return response.plugins[0] ? normalizeInstalledPluginDetail(response.plugins[0]) : undefined
  }

  const handleInfo = async () => {
    try {
      const loaded = await loadDetail()
      if (loaded) {
        setInfo(loaded)
        setInfoOpen(true)
      }
    } catch {}
  }
  const handleUpdate = async () => {
    if (!canUpdatePlugin) return
    const isCurrent = beginGitHubPluginIntent(queryClient)
    try {
      const loaded = await loadDetail()
      if (!loaded || !isCurrent()) return
      if (isFromGitHub) {
        const update = await checkGitHubPluginUpdate(loaded, isCurrent)
        if (update) githubDialog.openWithPayload(update)
      }
    } catch {}
  }
  const remove = useMutation(
    consoleQuery.workspaces.current.plugin.uninstall.post.mutationOptions({
      onSuccess: async (response) => {
        if (!response.success) return
        await handlePluginChanged()
        setShowDeleteConfirm(false)
      },
    }),
  )

  return (
    <>
      {canUpdatePlugin && isFromGitHub && (
        <GitHubInstallDialog handle={githubDialog} onUpdated={handlePluginChanged} />
      )}
      {!!version && <Badge uppercase={false} text={version} />}
      {source === PluginSource.debugging && (
        <Badge
          className="border-state-warning-active bg-state-warning-hover text-text-warning"
          size="xs"
          uppercase={false}
          text={t(($) => $['operation.debugConfig'], { ns: 'appDebug' })}
        />
      )}
      {canUpdatePlugin && isFromGitHub && (
        <Tooltip>
          <TooltipTrigger
            delay={300}
            render={
              <Button
                variant="secondary-accent"
                size="small"
                className="h-5"
                onClick={handleUpdate}
              >
                {t(($) => $['detailPanel.operation.update'], { ns: 'plugin' })}
              </Button>
            }
          />
          <TooltipContent>
            {t(($) => $['detailPanel.operation.updateTooltip'], { ns: 'plugin' })}
          </TooltipContent>
        </Tooltip>
      )}
      <OperationMenu
        source={source}
        onInfo={handleInfo}
        onCheckVersion={handleUpdate}
        onRemove={() => setShowDeleteConfirm(true)}
        repo={props.detail?.meta?.repo}
        align="start"
        destructiveRemove
        showCheckVersion={canUpdatePlugin}
        showRemove={canDeletePlugin}
      />
      <AlertDialog
        open={showDeleteConfirm}
        onOpenChange={(open, details) => {
          if (!open && remove.isPending) details.cancel()
          else setShowDeleteConfirm(open)
        }}
      >
        <AlertDialogContent backdropProps={{ forceRender: true }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t(($) => $['action.delete'], { ns: 'plugin' })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(($) => $['action.deleteContentLeft'], { ns: 'plugin' })}
              <span className="system-md-semibold text-text-secondary">
                {props.providerLabel ?? props.detail?.declaration.label[locale]}
              </span>
              {t(($) => $['action.deleteContentRight'], { ns: 'plugin' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancelButton disabled={remove.isPending}>
              {t(($) => $['operation.cancel'], { ns: 'common' })}
            </AlertDialogCancelButton>
            <AlertDialogConfirmButton
              loading={remove.isPending}
              disabled={!canDeletePlugin}
              onClick={() =>
                remove.mutate({
                  body: {
                    plugin_installation_id: props.detail
                      ? props.detail.id
                      : props.summary.installation_id,
                    preserve_credentials: false,
                  },
                })
              }
            >
              {t(($) => $['operation.confirm'], { ns: 'common' })}
            </AlertDialogConfirmButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="w-120">
          {info && (
            <PluginInfoContent
              repository={info.meta?.repo}
              release={info.version}
              packageName={info.meta?.package}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

export default ProviderCardActions
