import type { ReactNode } from 'react'
import type { BlockEnum, ToolWithProvider } from '../types'
import type { ToolDefaultValue, ToolValue } from './types'
import type { OnSelectBlock } from '@/app/components/workflow/types'
import { cn } from '@langgenius/dify-ui/cn'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { buildIntegrationPath } from '@/app/components/integrations/routes'
import { useGetLanguage } from '@/context/i18n'
import Link from '@/next/link'
import { useToolTabs } from './hooks'
import { RAGToolRecommendations } from './rag-tool-recommendations'
import Tools from './tools'
import { ToolType, ViewType } from './types'
import ViewTypeSelect from './view-type-select'

function ToolsEmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <span
        aria-hidden
        className="i-custom-vender-line-general-search-menu size-8 text-text-quaternary"
      />
      <div aria-live="polite" className="system-sm-medium text-text-secondary">
        {title}
      </div>
      {action}
    </div>
  )
}

function ToolCategoryEmptyState({ type }: { type: ToolType }) {
  const { t } = useTranslation(['tools'])
  const title = t(($) => $[`addToolModal.${type}.title`], { ns: 'tools' })
  const tip = t(($) => $[`addToolModal.${type}.tip`], { ns: 'tools' })
  const href = (() => {
    if (type === ToolType.Custom) return buildIntegrationPath('custom-tool')
    if (type === ToolType.Workflow) return buildIntegrationPath('workflow-tool')
    if (type === ToolType.MCP) return buildIntegrationPath('mcp')
    return undefined
  })()

  return (
    <ToolsEmptyState
      title={title}
      action={
        href && tip ? (
          <Link
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-md system-xs-regular text-text-tertiary hover:text-text-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-state-accent-solid focus-visible:outline-solid"
          >
            <span>{tip}</span>
            <span aria-hidden className="ms-0.5 i-ri-arrow-right-up-line size-3" />
          </Link>
        ) : undefined
      }
    />
  )
}

type ToolBrowserProps = {
  className?: string
  toolContentClassName?: string
  searchText: string
  tags: string[]
  buildInTools: ToolWithProvider[]
  customTools: ToolWithProvider[]
  workflowTools: ToolWithProvider[]
  mcpTools: ToolWithProvider[]
  onSelect: (type: BlockEnum, tool: ToolDefaultValue) => void
  canNotSelectMultiple?: boolean
  onSelectMultiple?: (type: BlockEnum, tools: ToolDefaultValue[]) => void
  selectedTools?: ToolValue[]
  onTagsChange?: (tags: string[]) => void
  isInRAGPipeline?: boolean
}

const DEFAULT_TAGS: ToolBrowserProps['tags'] = []

function ToolBrowser({
  className,
  toolContentClassName,
  searchText,
  tags = DEFAULT_TAGS,
  onSelect,
  canNotSelectMultiple,
  onSelectMultiple,
  buildInTools,
  workflowTools,
  customTools,
  mcpTools = [],
  selectedTools,
  onTagsChange,
  isInRAGPipeline = false,
}: ToolBrowserProps) {
  const { t } = useTranslation(['plugin', 'tools', 'workflow'])
  const language = useGetLanguage()
  const tabs = useToolTabs()
  const [activeTab, setActiveTab] = useState<ToolType>(ToolType.All)
  const [activeView, setActiveView] = useState<ViewType>(ViewType.flat)
  const trimmedSearchText = searchText.trim()
  const hasSearchText = trimmedSearchText.length > 0
  const hasTags = tags.length > 0
  const hasFilter = hasSearchText || hasTags
  const handleLoadMoreRAGTools = () => {
    if (!onTagsChange || tags.includes('rag')) return
    onTagsChange([...tags, 'rag'])
  }
  const isMatchingKeywords = (text: string, keywords: string) => {
    return text.toLowerCase().includes(keywords.toLowerCase())
  }
  const tools = useMemo(() => {
    let mergedTools: ToolWithProvider[] = []
    if (activeTab === ToolType.All)
      mergedTools = [...buildInTools, ...customTools, ...workflowTools, ...mcpTools]
    if (activeTab === ToolType.BuiltIn) mergedTools = buildInTools
    if (activeTab === ToolType.Custom) mergedTools = customTools
    if (activeTab === ToolType.Workflow) mergedTools = workflowTools
    if (activeTab === ToolType.MCP) mergedTools = mcpTools

    const normalizedSearch = trimmedSearchText.toLowerCase()
    const getLocalizedText = (text?: Record<string, string> | null) => {
      if (!text) return ''

      if (text[language]) return text[language]

      if (text['en-US']) return text['en-US']

      const firstValue = Object.values(text).find(Boolean)
      return firstValue || ''
    }

    if (!hasFilter || !normalizedSearch)
      return mergedTools.filter((toolWithProvider) => toolWithProvider.tools.length > 0)

    return mergedTools.reduce<ToolWithProvider[]>((acc, toolWithProvider) => {
      const providerLabel = getLocalizedText(toolWithProvider.label)
      const providerMatches = [toolWithProvider.name, providerLabel].some((text) =>
        isMatchingKeywords(text || '', normalizedSearch),
      )

      if (providerMatches) {
        if (toolWithProvider.tools.length > 0) acc.push(toolWithProvider)
        return acc
      }

      const matchedTools = toolWithProvider.tools.filter((tool) => {
        const toolLabel = getLocalizedText(tool.label)
        return [tool.name, toolLabel].some((text) =>
          isMatchingKeywords(text || '', normalizedSearch),
        )
      })

      if (matchedTools.length > 0) {
        acc.push({
          ...toolWithProvider,
          tools: matchedTools,
        })
      }

      return acc
    }, [])
  }, [
    activeTab,
    buildInTools,
    customTools,
    workflowTools,
    mcpTools,
    trimmedSearchText,
    hasFilter,
    language,
  ])

  const isSupportGroupView = activeTab === ToolType.All || activeTab === ToolType.BuiltIn

  const isShowRAGRecommendations = isInRAGPipeline && activeTab === ToolType.All && !hasFilter
  const hasToolsListContent = tools.length > 0 || isShowRAGRecommendations
  const shouldShowEmptyState = hasFilter && !hasToolsListContent
  const shouldShowCategoryEmptyState =
    !hasFilter && activeTab !== ToolType.All && !hasToolsListContent

  const handleRAGSelect = useCallback<OnSelectBlock>(
    (type, pluginDefaultValue) => {
      if (!pluginDefaultValue) return
      onSelect(type, pluginDefaultValue as ToolDefaultValue)
    },
    [onSelect],
  )
  const toolsListTitle = useMemo(() => {
    if (activeTab === ToolType.BuiltIn) return t(($) => $.allToolPlugins, { ns: 'tools' })
    if (activeTab === ToolType.Custom) return t(($) => $.allSwaggerAPIAsTool, { ns: 'tools' })
    if (activeTab === ToolType.Workflow) return t(($) => $.allWorkflowAsTool, { ns: 'tools' })
    if (activeTab === ToolType.MCP) return t(($) => $.allMCP, { ns: 'tools' })
    return t(($) => $.allTools, { ns: 'tools' })
  }, [activeTab, t])

  return (
    <div className={cn('max-w-125', className)}>
      <div className="flex items-center justify-between border-b border-divider-subtle px-3">
        <div className="flex h-8 items-center space-x-1">
          {tabs.map((tab) => (
            <button
              type="button"
              className={cn(
                'flex h-6 items-center rounded-md border-0 bg-transparent px-2 hover:bg-state-base-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-state-accent-solid focus-visible:outline-solid',
                'text-xs font-medium text-text-secondary',
                activeTab === tab.key && 'bg-state-base-hover-alt',
              )}
              key={tab.key}
              aria-pressed={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.name}
            </button>
          ))}
        </div>
        {isSupportGroupView && <ViewTypeSelect viewType={activeView} onChange={setActiveView} />}
      </div>
      <div className="flex max-h-116 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className={cn(shouldShowEmptyState && 'hidden')}>
            {isShowRAGRecommendations && onTagsChange && (
              <RAGToolRecommendations
                viewType={isSupportGroupView ? activeView : ViewType.flat}
                onSelect={handleRAGSelect}
                onLoadMore={handleLoadMoreRAGTools}
              />
            )}
            {hasToolsListContent && (
              <>
                <div className="px-3 pt-2 pb-1">
                  <span className="system-xs-medium text-text-primary">{toolsListTitle}</span>
                </div>
                <Tools
                  className={toolContentClassName}
                  tools={tools}
                  onSelect={onSelect}
                  canNotSelectMultiple={canNotSelectMultiple}
                  onSelectMultiple={onSelectMultiple}
                  viewType={isSupportGroupView ? activeView : ViewType.flat}
                  hasSearchText={hasSearchText}
                  selectedTools={selectedTools}
                />
              </>
            )}
            {shouldShowCategoryEmptyState && <ToolCategoryEmptyState type={activeTab} />}
          </div>

          {shouldShowEmptyState && (
            <ToolsEmptyState title={t(($) => $['tabs.noPluginsFound'], { ns: 'workflow' })} />
          )}
        </div>
      </div>
    </div>
  )
}

export default ToolBrowser
