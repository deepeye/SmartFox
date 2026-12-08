import type { RefObject } from 'react'
import type { PluginDetail } from '../types'
import type { EmbeddedMarketplaceCategory } from './category-marketplace'
import type { Collection } from '@/app/components/tools/types'
import { Button } from '@langgenius/dify-ui/button'
import { cn } from '@langgenius/dify-ui/cn'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingPlaceholder } from '@/app/components/base/loading-placeholder'
import IntegrationsToolProviderCard from '@/app/components/integrations/tool-provider-card'
import CategoryEmptyState from './category-empty-state'
import List from './list'

type PluginsPanelResultsProps = {
  autoLoadNextPage: boolean
  canDeletePlugin: boolean
  canUpdatePlugin: boolean
  categoryEmptyState?: EmbeddedMarketplaceCategory
  containerRef: RefObject<HTMLDivElement | null>
  contentFrameClassName: string
  currentBuiltinToolID?: string
  firstBuiltinToolTarget?: string
  firstPluginTarget?: string
  filteredBuiltinTools: Collection[]
  filteredList: Array<PluginDetail & { latest_version: string }>
  hasVisibleBuiltinTools: boolean
  hasVisiblePlugins: boolean
  hasEmbeddedMarketplace: boolean
  isFetching: boolean
  isLastPage: boolean
  loadNextPage: () => void
  onDeletePlugin?: (plugin: PluginDetail, item: HTMLDivElement | null) => void
  onSelectBuiltinTool: (id: string) => void
  scrollAreaLabel?: string
  showCategoryEmptyState: boolean
}

const PluginsPanelResults = ({
  autoLoadNextPage,
  canDeletePlugin,
  canUpdatePlugin,
  categoryEmptyState,
  containerRef,
  contentFrameClassName,
  currentBuiltinToolID,
  firstBuiltinToolTarget,
  firstPluginTarget,
  filteredBuiltinTools,
  filteredList,
  hasVisibleBuiltinTools,
  hasVisiblePlugins,
  hasEmbeddedMarketplace,
  isFetching,
  isLastPage,
  loadNextPage,
  onDeletePlugin,
  onSelectBuiltinTool,
  scrollAreaLabel,
  showCategoryEmptyState,
}: PluginsPanelResultsProps) => {
  const { t } = useTranslation(['common', 'plugin', 'workflow'])
  const loadMoreAnchorRef = useRef<HTMLDivElement>(null)
  const loadNextPageRequestedRef = useRef(false)

  useEffect(() => {
    const anchor = loadMoreAnchorRef.current
    const root = containerRef.current

    if (!isFetching) loadNextPageRequestedRef.current = false

    if (
      !autoLoadNextPage ||
      !anchor ||
      !root ||
      isFetching ||
      isLastPage ||
      !globalThis.IntersectionObserver
    )
      return

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || loadNextPageRequestedRef.current) return

        loadNextPageRequestedRef.current = true
        loadNextPage()
      },
      {
        root,
        rootMargin: '200px',
        threshold: 0.1,
      },
    )

    observer.observe(anchor)
    return () => observer.disconnect()
  }, [autoLoadNextPage, containerRef, isFetching, isLastPage, loadNextPage])

  return (
    <>
      <div role="status" aria-atomic="true" className="sr-only">
        {isFetching
          ? t(($) => $.loading, { ns: 'common' })
          : t(($) => $['marketplace.pluginsResult'], {
              ns: 'plugin',
              num:
                (hasVisiblePlugins ? filteredList.length : 0) +
                (hasVisibleBuiltinTools ? filteredBuiltinTools.length : 0),
            })}
      </div>
      <div
        ref={containerRef}
        tabIndex={-1}
        aria-label={scrollAreaLabel}
        className={cn(
          'flex min-h-0 grow flex-col self-stretch overflow-y-auto overscroll-contain bg-components-panel-bg outline-hidden focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-state-accent-solid focus-visible:outline-solid',
          hasEmbeddedMarketplace && 'pt-1',
          contentFrameClassName,
        )}
        role={scrollAreaLabel ? 'region' : undefined}
      >
        {showCategoryEmptyState && categoryEmptyState && (
          <CategoryEmptyState category={categoryEmptyState} />
        )}
        {(hasVisiblePlugins || hasVisibleBuiltinTools) && (
          <List
            pluginList={filteredList}
            canDeletePlugin={canDeletePlugin}
            canUpdatePlugin={canUpdatePlugin}
            firstPluginTarget={firstPluginTarget}
            onDeletePlugin={onDeletePlugin}
          >
            {filteredBuiltinTools.map((collection, index) => (
              <button
                key={collection.id}
                type="button"
                aria-current={currentBuiltinToolID === collection.id ? 'true' : undefined}
                className="min-w-0 appearance-none border-0 bg-transparent p-0 text-start"
                data-step-by-step-tour-target={
                  filteredList.length === 0 && index === 0 ? firstBuiltinToolTarget : undefined
                }
                onClick={() => onSelectBuiltinTool(collection.id)}
              >
                <IntegrationsToolProviderCard
                  collection={collection}
                  current={currentBuiltinToolID === collection.id}
                  showBuiltInBadge
                />
              </button>
            ))}
          </List>
        )}
        {!isLastPage && (
          <div className="flex w-full justify-center py-4">
            {isFetching ? (
              <LoadingPlaceholder className="size-8" />
            ) : autoLoadNextPage ? null : (
              <Button onClick={loadNextPage}>
                {t(($) => $['common.loadMore'], { ns: 'workflow' })}
              </Button>
            )}
            {autoLoadNextPage && (
              <div ref={loadMoreAnchorRef} className="h-px w-full" aria-hidden />
            )}
          </div>
        )}
      </div>
    </>
  )
}

export default PluginsPanelResults
