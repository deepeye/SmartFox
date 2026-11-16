'use client'
import type { BlockEnum, OnSelectBlock } from '../types'
import type { TriggerDefaultValue } from './types'
import { cn } from '@langgenius/dify-ui/cn'
import { Separator } from '@langgenius/dify-ui/separator'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BlockEnum as BlockEnumValue } from '../types'
import { ENTRY_NODE_TYPES } from './constants'
import StartBlocks from './start-blocks'
import TriggerPluginList from './trigger-plugin/list'

const DEFAULT_TAGS: string[] = []

const SectionDivider = () => (
  <div className="px-4 py-1" aria-hidden>
    <Separator decorative orientation="horizontal" className="my-0 bg-divider-subtle" />
  </div>
)

type AllStartBlocksProps = {
  className?: string
  searchText: string
  onSelect: (type: BlockEnum, trigger?: TriggerDefaultValue) => void
  availableBlocksTypes?: BlockEnum[]
  tags?: string[]
  allowUserInputSelection?: boolean // Allow user input option even when trigger node already exists (e.g. when no Start node yet or changing node type).
  hasUserInputNode?: boolean
  hasTriggerNode?: boolean
  variant?: 'popover' | 'panel'
}

function AllStartBlocks({
  className,
  searchText,
  onSelect,
  availableBlocksTypes,
  tags = DEFAULT_TAGS,
  allowUserInputSelection = false,
  hasUserInputNode = false,
  hasTriggerNode = false,
  variant = 'popover',
}: AllStartBlocksProps) {
  const { t } = useTranslation(['plugin', 'workflow'])
  const [hasStartBlocksContent, setHasStartBlocksContent] = useState(false)
  const [hasPluginContent, setHasPluginContent] = useState(false)

  const entryNodeTypes = useMemo(() => {
    return availableBlocksTypes?.length ? availableBlocksTypes : [...ENTRY_NODE_TYPES]
  }, [availableBlocksTypes])
  const enableTriggerPlugin = entryNodeTypes.includes(BlockEnumValue.TriggerPlugin)
  const trimmedSearchText = searchText.trim()
  const hasSearchText = trimmedSearchText.length > 0
  const hasFilter = hasSearchText || tags.length > 0

  const isPanelVariant = variant === 'panel'

  const handleStartBlocksContentChange = useCallback((hasContent: boolean) => {
    setHasStartBlocksContent(hasContent)
  }, [])

  const handlePluginContentChange = useCallback((hasContent: boolean) => {
    setHasPluginContent(hasContent)
  }, [])

  const hasInstalledPluginContent = enableTriggerPlugin && hasPluginContent
  const hasAnyContent = hasStartBlocksContent || hasInstalledPluginContent
  const shouldShowEmptyState = hasFilter && !hasAnyContent
  const shouldShowInstalledTriggersDivider =
    isPanelVariant && hasStartBlocksContent && hasInstalledPluginContent

  return (
    <div
      className={cn(
        'max-w-125 min-w-100',
        variant === 'panel' && 'h-full max-w-none min-w-0',
        className,
      )}
    >
      <div className={cn('flex max-h-160 flex-col', variant === 'panel' && 'h-full max-h-none')}>
        <div className="flex-1 overflow-y-auto">
          <div className={cn(shouldShowEmptyState && 'hidden')}>
            {hasUserInputNode && (
              <div className="relative flex items-start gap-0.5 overflow-hidden border-b-[0.5px] border-divider-subtle bg-components-panel-bg-blur px-3 py-2">
                <div
                  className="absolute inset-0 bg-linear-to-r from-util-colors-blue-light-blue-light-500/20 to-transparent opacity-40"
                  aria-hidden
                />
                <span
                  className="relative flex shrink-0 items-center justify-center p-1"
                  aria-hidden
                >
                  <span className="i-ri-information-fill size-4 text-text-accent" />
                </span>
                <div className="relative py-1 system-xs-regular text-text-secondary">
                  {t(($) => $['nodes.startPlaceholder.userInputConflictTip'], { ns: 'workflow' })}
                </div>
              </div>
            )}

            <div
              inert={hasUserInputNode ? true : undefined}
              className={cn(hasUserInputNode && 'pointer-events-none opacity-30')}
            >
              <StartBlocks
                searchText={trimmedSearchText}
                onSelect={onSelect as OnSelectBlock}
                availableBlocksTypes={entryNodeTypes}
                hideUserInput={!allowUserInputSelection && !hasTriggerNode}
                showMostCommonBadge
                showUserInputAdded={hasUserInputNode}
                showUserInputDisabled={hasTriggerNode && !hasUserInputNode}
                disabled={hasUserInputNode}
                onContentStateChange={handleStartBlocksContentChange}
              />

              {shouldShowInstalledTriggersDivider && <SectionDivider />}

              {enableTriggerPlugin && (
                <TriggerPluginList
                  onSelect={onSelect}
                  searchText={trimmedSearchText}
                  onContentStateChange={handlePluginContentChange}
                  tags={tags}
                  disabled={hasUserInputNode}
                />
              )}
            </div>
          </div>

          {shouldShowEmptyState && (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
              <span
                aria-hidden
                className="i-custom-vender-line-general-search-menu size-8 text-text-quaternary"
              />
              <div className="text-sm font-medium text-text-secondary">
                {t(($) => $['nodes.startPlaceholder.noTriggersFound'], { ns: 'workflow' })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default AllStartBlocks
