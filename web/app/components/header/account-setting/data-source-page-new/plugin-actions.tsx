'use client'

import type { PluginDetail } from '@/app/components/plugins/types'
import { Badge } from '@langgenius/dify-ui/badge'
import { Button } from '@langgenius/dify-ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@langgenius/dify-ui/tooltip'
import { memo, useId } from 'react'
import { useTranslation } from 'react-i18next'
import HeaderModals from '@/app/components/plugins/plugin-detail-panel/detail-header/components/header-modals'
import { useDetailHeaderState } from '@/app/components/plugins/plugin-detail-panel/detail-header/hooks/use-detail-header-state'
import { usePluginOperations } from '@/app/components/plugins/plugin-detail-panel/detail-header/hooks/use-plugin-operations'
import { OperationMenu } from '@/app/components/plugins/plugin-detail-panel/operation-menu'
import { usePluginSettingsAccess } from '@/app/components/plugins/plugin-page/use-reference-setting'
import { useReadmePanelStore } from '@/app/components/plugins/readme-panel/store'
import { useRenderI18nObject } from '@/hooks/use-i18n'

type Props = {
  detail: PluginDetail
  onUpdate?: (isDelete?: boolean) => void
}

const DataSourcePluginActions = ({ detail, onUpdate }: Props) => {
  const { t } = useTranslation(['common', 'plugin', 'appLog'])
  const renderI18nObject = useRenderI18nObject()
  const readmeTriggerId = useId()
  const openReadmePanel = useReadmePanelStore((s) => s.openReadmePanel)
  const { canDeletePlugin, canUpdatePlugin } = usePluginSettingsAccess()
  const { modalStates, isFromGitHub } = useDetailHeaderState(detail)
  const { handleUpdate, handleDelete, deleting } = usePluginOperations({
    detail,
    modalStates,
    canDeletePlugin,
    canUpdatePlugin,
    onUpdate,
  })
  const displayVersion = isFromGitHub ? (detail.meta?.version ?? detail.version) : detail.version
  const pluginLabel = renderI18nObject(detail.declaration.label) || detail.name

  const handleViewReadme = () => {
    openReadmePanel({
      detail,
      triggerId: readmeTriggerId,
    })
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      {!!displayVersion && <Badge size="md">{displayVersion}</Badge>}
      {canUpdatePlugin && isFromGitHub && (
        <Tooltip>
          <TooltipTrigger
            delay={300}
            render={
              <Button
                variant="secondary-accent"
                size="small"
                className="h-5 rounded-md px-1.5 py-0 system-xs-medium"
                onClick={handleUpdate}
                aria-label={`${t(($) => $['detailPanel.operation.update'], { ns: 'plugin' })} ${pluginLabel}`}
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
        triggerAriaLabel={t(($) => $['operation.moreActionsFor'], {
          ns: 'common',
          name: pluginLabel,
        })}
        source={detail.source}
        onInfo={modalStates.showPluginInfo}
        onCheckVersion={handleUpdate}
        onRemove={modalStates.showDeleteConfirm}
        onViewReadme={detail.plugin_unique_identifier ? handleViewReadme : undefined}
        repo={detail.meta?.repo}
        triggerSize="xs"
        showCheckVersion={canUpdatePlugin}
        showRemove={canDeletePlugin}
      />
      <HeaderModals
        detail={detail}
        modalStates={modalStates}
        onDelete={handleDelete}
        deleting={deleting}
      />
    </div>
  )
}

export default memo(DataSourcePluginActions)
