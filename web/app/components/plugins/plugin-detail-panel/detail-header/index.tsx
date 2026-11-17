'use client'

import type { PluginDetail } from '../../types'
import { Button } from '@langgenius/dify-ui/button'
import { cn } from '@langgenius/dify-ui/cn'
import { IconButton } from '@langgenius/dify-ui/icon-button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@langgenius/dify-ui/tooltip'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Badge from '@/app/components/base/badge'
import { GitHubInstallDialog } from '@/app/components/plugins/install-plugin/install-from-github/dialog'
import { AuthCategory, PluginAuth } from '@/app/components/plugins/plugin-auth'
import { OperationMenu } from '@/app/components/plugins/plugin-detail-panel/operation-menu'
import { BUILTIN_TOOLS_ARRAY } from '@/app/components/plugins/readme-panel/constants'
import { useReadmePanelStore } from '@/app/components/plugins/readme-panel/store'
import { selectToolCollections } from '@/app/components/tools/utils/query-select'
import { API_PREFIX } from '@/config'
import { useGetLanguage } from '@/context/i18n'
import { useResolvedTheme } from '@/features/theme/hooks'
import { consoleQuery } from '@/service/console'
import DeprecationNotice from '../../base/deprecation-notice'
import Icon from '../../card/base/card-icon'
import Description from '../../card/base/description'
import OrgInfo from '../../card/base/org-info'
import Title from '../../card/base/title'
import useReferenceSetting from '../../plugin-page/use-reference-setting'
import { PluginCategoryEnum } from '../../types'
import { HeaderModals, PluginSourceBadge } from './components'
import { useDetailHeaderState } from './hooks/use-detail-header-state'
import { usePluginOperations } from './hooks/use-plugin-operations'

type Props = Readonly<{
  canDeletePlugin?: boolean
  canUpdatePlugin?: boolean
  detail: PluginDetail
  isReadmeView?: boolean
  onHide?: () => void
  onUpdate?: (isDelete?: boolean) => void
}>

const getIconSrc = (
  icon: string | undefined,
  iconDark: string | undefined,
  theme: string,
  tenantId: string,
): string => {
  const iconFileName = theme === 'dark' && iconDark ? iconDark : icon
  if (!iconFileName) return ''
  return iconFileName.startsWith('http')
    ? iconFileName
    : `${API_PREFIX}/workspaces/current/plugin/icon?tenant_id=${tenantId}&filename=${iconFileName}`
}

const DetailHeader = ({
  canDeletePlugin = true,
  canUpdatePlugin = true,
  detail,
  isReadmeView = false,
  onHide,
  onUpdate,
}: Props) => {
  const { t } = useTranslation(['common', 'plugin', 'appLog'])
  const openReadmePanel = useReadmePanelStore((s) => s.openReadmePanel)
  const theme = useResolvedTheme()
  const locale = useGetLanguage()
  const detailCategory = detail.declaration?.category ?? PluginCategoryEnum.tool
  useReferenceSetting(detailCategory)

  const { source, tenant_id, version, meta, plugin_id, status, deprecated_reason } = detail

  const { author, category, name, label, description, icon, icon_dark, tool } =
    detail.declaration || detail

  const { modalStates, isFromGitHub } = useDetailHeaderState(detail)

  const { handleUpdate, handleUpdatedFromMarketplace, handleDelete, deleting, githubDialog } =
    usePluginOperations({
      detail,
      modalStates,
      canDeletePlugin,
      canUpdatePlugin,
      onUpdate,
    })

  const isTool = category === PluginCategoryEnum.tool
  const providerBriefInfo = tool?.identity
  const providerKey = `${plugin_id}/${providerBriefInfo?.name}`
  const { data: collectionList = [] } = useQuery(
    consoleQuery.workspaces.current.toolProviders.get.queryOptions({
      input: { query: {} },
      enabled: isTool,
      select: selectToolCollections,
    }),
  )
  const provider = useMemo(() => {
    return collectionList.find((collection) => collection.name === providerKey)
  }, [collectionList, providerKey])

  const iconSrc = getIconSrc(icon, icon_dark, theme, tenant_id)
  const canViewReadme =
    !!detail.plugin_unique_identifier && !BUILTIN_TOOLS_ARRAY.includes(detail.id)
  const handleViewReadme = useCallback(() => {
    openReadmePanel({
      detail,
      presentation: 'drawer',
    })
  }, [detail, openReadmePanel])

  return (
    <div
      className={cn(
        'shrink-0 border-b border-divider-subtle bg-components-panel-bg p-4 pb-3',
        isReadmeView && 'border-b-0 bg-transparent p-0',
      )}
    >
      <GitHubInstallDialog handle={githubDialog} onUpdated={handleUpdatedFromMarketplace} />
      <div className="flex">
        {/* Plugin Icon */}
        <div
          className={cn(
            'overflow-hidden rounded-xl border border-components-panel-border-subtle',
            isReadmeView && 'bg-components-panel-bg',
          )}
        >
          <Icon src={iconSrc} />
        </div>

        {/* Plugin Info */}
        <div className="ms-3 w-0 grow">
          {/* Title Row */}
          <div className="flex h-5 items-center">
            <Title title={label[locale]} />

            {/* Version */}
            {!!version && (
              <Badge
                className="mx-1"
                uppercase={false}
                text={isFromGitHub ? (meta?.version ?? version) : version}
              />
            )}

            {/* Update Button */}
            {canUpdatePlugin && isFromGitHub && (
              <Tooltip>
                <TooltipTrigger
                  delay={300}
                  render={
                    <Button
                      variant="secondary-accent"
                      size="small"
                      className="h-5!"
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
          </div>

          {/* Org Info Row */}
          <div className="mb-1 flex h-4 items-center justify-between">
            <div className="mt-0.5 flex items-center">
              <OrgInfo
                packageNameClassName="w-auto"
                orgName={author}
                packageName={name?.includes('/') ? name.split('/').pop() || '' : name}
              />
              {!!source && <PluginSourceBadge source={source} />}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        {!isReadmeView && (
          <div className="flex gap-1">
            <OperationMenu
              source={source}
              onInfo={modalStates.showPluginInfo}
              onCheckVersion={handleUpdate}
              onRemove={modalStates.showDeleteConfirm}
              onViewReadme={canViewReadme ? handleViewReadme : undefined}
              repo={meta?.repo}
              showCheckVersion={canUpdatePlugin}
              showRemove={canDeletePlugin}
            />
            <IconButton
              aria-label={t(($) => $['operation.close'], { ns: 'common' })}
              onClick={onHide}
            >
              <span aria-hidden className="i-ri-close-line size-4" />
            </IconButton>
          </div>
        )}
      </div>

      {/* Deprecation Notice */}
      {status === 'deleted' && (
        <DeprecationNotice
          status={status}
          deprecatedReason={deprecated_reason}
          alternativePluginId=""
          alternativePluginURL=""
          className="mt-3"
        />
      )}

      {/* Description */}
      {!isReadmeView && (
        <Description
          className="mt-3 mb-2 h-auto"
          text={description[locale]}
          descriptionLineRows={2}
        />
      )}

      {/* Plugin Auth for Tools */}
      {category === PluginCategoryEnum.tool && !isReadmeView && (
        <PluginAuth
          pluginPayload={{
            provider: provider?.name || '',
            category: AuthCategory.tool,
            providerType: provider?.type,
            detail,
          }}
        />
      )}

      {/* Modals */}
      <HeaderModals
        detail={detail}
        modalStates={modalStates}
        onDelete={handleDelete}
        deleting={deleting}
      />
    </div>
  )
}

export default DetailHeader
