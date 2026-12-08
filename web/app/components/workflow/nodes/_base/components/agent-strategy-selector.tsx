import type { AgentProviderResponse } from '@dify/contracts/api/console/workspaces/types.gen'
import type { ReactNode } from 'react'
import type { Strategy } from './agent-strategy'
import { cn } from '@langgenius/dify-ui/cn'
import { Infotip, InfotipContent, InfotipTitle, InfotipTrigger } from '@langgenius/dify-ui/infotip'
import { Popover, PopoverContent, PopoverTrigger } from '@langgenius/dify-ui/popover'
import { useQuery } from '@tanstack/react-query'
import dynamic from 'next/dynamic'
import { memo, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SearchInput } from '@/app/components/base/search-input'
import { TextLink } from '@/app/components/base/text-link'
import useGetIcon from '@/app/components/plugins/install-plugin/base/use-get-icon'
import PluginIdentityIcon from '@/app/components/plugins/marketplace/plugin-identity-icon'
import { useGetLanguage } from '@/context/i18n'
import { renderI18nObject } from '@/i18n/metadata'
import Link from '@/next/link'
import { consoleQuery } from '@/service/console'
import { ViewType } from '../../../block-selector/types'
import ViewTypeSelect from '../../../block-selector/view-type-select'
import { useStrategyInfo } from '../../agent/use-config'
import { InstallPluginButton } from './install-plugin-button'
import { SwitchPluginVersion } from './switch-plugin-version'

const AgentStrategyList = dynamic(
  () => import('./agent-strategy-list').then((module) => module.AgentStrategyList),
  { loading: () => <div className="h-24 animate-pulse rounded-lg bg-background-section" /> },
)

const NotFoundWarn = (props: { title: string; description: ReactNode }) => {
  const { title, description } = props
  const { t } = useTranslation(['workflowAgent'])
  return (
    <Infotip>
      <InfotipTrigger
        aria-label={title}
        iconVariant="warning"
        size="lg"
        className="text-text-destructive"
      />
      <InfotipContent className="w-45">
        <div className="space-y-1">
          <InfotipTitle className="font-semibold text-text-primary">{title}</InfotipTitle>
          <p>{description}</p>
          <p>
            <TextLink render={<Link href="/plugins" />}>
              {t(($) => $['nodes.agent.linkToPlugin'], { ns: 'workflowAgent' })}
            </TextLink>
          </p>
        </div>
      </InfotipContent>
    </Infotip>
  )
}

type AgentStrategyPickerContentProps = {
  providers: AgentProviderResponse[] | undefined
  viewType: ViewType
  onViewTypeChange: (viewType: ViewType) => void
  onSelect: (value: Strategy) => void
}

const AgentStrategyPickerContent = ({
  providers,
  viewType,
  onViewTypeChange,
  onSelect,
}: AgentStrategyPickerContentProps) => {
  const language = useGetLanguage()
  const { t } = useTranslation(['workflowAgent'])
  const [query, setQuery] = useState('')
  const filteredProviders = useMemo(() => {
    return (providers ?? []).filter((provider) =>
      provider.declaration.identity.name.toLowerCase().includes(query.toLowerCase()),
    )
  }, [query, providers])

  return (
    <div className="w-97 overflow-hidden rounded-md border-[0.5px] border-components-panel-border bg-components-panel-bg-blur shadow">
      <header className="flex gap-1 p-2">
        <SearchInput
          placeholder={t(($) => $['nodes.agent.strategy.searchPlaceholder'], {
            ns: 'workflowAgent',
          })}
          value={query}
          onValueChange={setQuery}
          className="w-full"
        />
        <ViewTypeSelect viewType={viewType} onChange={onViewTypeChange} />
      </header>
      <div className="relative flex w-full flex-col overflow-hidden md:max-h-75 xl:max-h-100 2xl:max-h-141">
        <AgentStrategyList
          providers={filteredProviders}
          viewType={viewType}
          onSelect={(provider, strategy) => {
            onSelect({
              agent_strategy_name: strategy.identity.name,
              agent_strategy_provider_name: provider.declaration.identity.name,
              agent_strategy_label: renderI18nObject(strategy.identity.label, language),
              agent_output_schema: strategy.output_schema,
              plugin_unique_identifier: provider.plugin_unique_identifier,
              meta: provider.meta,
            })
          }}
          className="h-full max-h-full max-w-none overflow-y-auto"
        />
      </div>
    </div>
  )
}

type AgentStrategySelectorProps = {
  value?: Strategy
  onChange: (value?: Strategy) => void
}

export const AgentStrategySelector = memo((props: AgentStrategySelectorProps) => {
  const { value, onChange } = props
  const [open, setOpen] = useState(false)
  const [viewType, setViewType] = useState<ViewType>(ViewType.flat)
  const { data: providers } = useQuery(
    consoleQuery.workspaces.current.agentProviders.get.queryOptions(),
  )
  const { getIconUrl } = useGetIcon()
  const { strategyStatus } = useStrategyInfo(
    value?.agent_strategy_provider_name,
    value?.agent_strategy_name,
  )

  const showPluginNotInstalledWarn =
    strategyStatus?.plugin?.source === 'external' && !strategyStatus.plugin.installed && !!value

  const showUnsupportedStrategy =
    strategyStatus?.plugin.source === 'external' && !strategyStatus?.isExistInPlugin && !!value

  const showSwitchVersion =
    !strategyStatus?.isExistInPlugin &&
    strategyStatus?.plugin.source === 'marketplace' &&
    strategyStatus.plugin.installed &&
    !!value

  const showInstallButton =
    !strategyStatus?.isExistInPlugin &&
    strategyStatus?.plugin.source === 'marketplace' &&
    !strategyStatus.plugin.installed &&
    !!value

  const selectedProvider = providers?.find(
    (provider) => provider.declaration.identity.name === value?.agent_strategy_provider_name,
  )
  const identity = selectedProvider?.declaration.identity
  const { t } = useTranslation(['workflowAgent'])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <div className="flex h-8 w-full items-center gap-0.5 rounded-lg bg-components-input-bg-normal p-1 select-none hover:bg-state-base-hover-alt">
            {value && (
              <div className="flex size-6 items-center justify-center">
                <PluginIdentityIcon
                  size={20}
                  src={identity?.icon ? getIconUrl(identity.icon) : undefined}
                  darkSrc={identity?.icon_dark ? getIconUrl(identity.icon_dark) : undefined}
                  category="agent-strategy"
                />
              </div>
            )}
            <p
              className={cn(
                value
                  ? 'text-components-input-text-filled'
                  : 'text-components-input-text-placeholder',
                'px-1 text-xs',
              )}
            >
              {value?.agent_strategy_label ||
                t(($) => $['nodes.agent.strategy.selectTip'], { ns: 'workflowAgent' })}
            </p>
            <div className="ms-auto flex items-center gap-1">
              {showInstallButton && value?.plugin_unique_identifier && (
                <InstallPluginButton
                  onClick={(e) => e.stopPropagation()}
                  size="small"
                  uniqueIdentifier={value.plugin_unique_identifier}
                />
              )}
              {showPluginNotInstalledWarn ? (
                <NotFoundWarn
                  title={t(($) => $['nodes.agent.pluginNotInstalled'], { ns: 'workflowAgent' })}
                  description={t(($) => $['nodes.agent.pluginNotInstalledDesc'], {
                    ns: 'workflowAgent',
                  })}
                />
              ) : showUnsupportedStrategy ? (
                <NotFoundWarn
                  title={t(($) => $['nodes.agent.unsupportedStrategy'], { ns: 'workflowAgent' })}
                  description={t(($) => $['nodes.agent.strategyNotFoundDesc'], {
                    ns: 'workflowAgent',
                  })}
                />
              ) : (
                <span
                  className="i-ri-arrow-down-s-line size-4 text-text-tertiary"
                  aria-hidden="true"
                />
              )}
              {showSwitchVersion && value?.plugin_unique_identifier && (
                <SwitchPluginVersion
                  uniqueIdentifier={value.plugin_unique_identifier}
                  tooltip={
                    <div className="w-45 space-y-1 text-xs">
                      <h3 className="font-semibold text-text-primary">
                        {t(($) => $['nodes.agent.unsupportedStrategy'], { ns: 'workflowAgent' })}
                      </h3>
                      <p className="text-text-tertiary">
                        {t(($) => $['nodes.agent.strategyNotFoundDescAndSwitchVersion'], {
                          ns: 'workflowAgent',
                        })}
                      </p>
                    </div>
                  }
                />
              )}
            </div>
          </div>
        }
      />
      <PopoverContent
        sideOffset={0}
        className="border-none bg-transparent p-0 shadow-none backdrop-blur-none"
      >
        <AgentStrategyPickerContent
          providers={providers}
          viewType={viewType}
          onViewTypeChange={setViewType}
          onSelect={(nextValue) => {
            onChange(nextValue)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
})

AgentStrategySelector.displayName = 'AgentStrategySelector'
