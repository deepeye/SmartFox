'use client'

import type { ReactNode } from 'react'
import type { PluginPageSelection, PluginPageTab } from './context'
import type { FilterState } from './filter-management'
import { parseAsStringEnum, useQueryState } from 'nuqs'
import { useState } from 'react'
import { ContextSelectorProvider } from '@/context/selector-provider'
import { PLUGIN_PAGE_TABS_MAP, usePluginPageTabs } from '../hooks'
import { PluginPageContext } from './context'

const PLUGIN_PAGE_TAB_VALUES: PluginPageTab[] = [PLUGIN_PAGE_TABS_MAP.plugins]

const parseAsPluginPageTab = parseAsStringEnum<PluginPageTab>(PLUGIN_PAGE_TAB_VALUES).withDefault(
  PLUGIN_PAGE_TABS_MAP.plugins,
)

type PluginPageContextProviderProps = {
  children: ReactNode
  initialFilters?: FilterState
}

export const PluginPageContextProvider = ({
  children,
  initialFilters,
}: PluginPageContextProviderProps) => {
  const [filters, setFilters] = useState<FilterState>(
    initialFilters ?? {
      categories: [],
      tags: [],
      searchQuery: '',
    },
  )
  const [selectedItem, setSelectedItem] = useState<PluginPageSelection | undefined>()

  const options = usePluginPageTabs()
  const [activeTab, setActiveTab] = useQueryState('tab', parseAsPluginPageTab)

  return (
    <ContextSelectorProvider
      context={PluginPageContext}
      value={{
        selectedItem,
        setSelectedItem,
        filters,
        setFilters,
        activeTab,
        setActiveTab,
        options,
      }}
    >
      {children}
    </ContextSelectorProvider>
  )
}
