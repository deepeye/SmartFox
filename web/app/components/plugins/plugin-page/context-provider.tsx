'use client'

import type { ReactNode } from 'react'
import type { PluginPageSelection, PluginPageTab } from './context'
import type { FilterState } from './filter-management'
import { parseAsStringEnum, useQueryState } from 'nuqs'
import { useRef, useState } from 'react'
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
  const containerRef = useRef<HTMLDivElement | null>(null)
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
    <PluginPageContext.Provider
      value={{
        containerRef,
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
    </PluginPageContext.Provider>
  )
}
