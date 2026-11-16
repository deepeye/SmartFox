'use client'

import { useTranslation } from 'react-i18next'
import { SearchInput } from '@/app/components/base/search-input'
import Category from '@/app/components/explore/category'

export function HomeTemplatesHeader({
  allCategoriesEn,
  categories,
  currCategory,
  keywords,
  onCategoryChange,
  onKeywordsChange,
}: {
  allCategoriesEn: string
  categories: string[]
  currCategory: string
  keywords: string
  onCategoryChange: (category: string) => void
  onKeywordsChange: (keywords: string) => void
}) {
  const { t } = useTranslation(['explore', 'app'])

  return (
    <div className="sticky top-0 z-10 bg-background-body">
      <div className="flex items-center gap-2 px-8 pt-6">
        <h2
          id="home-templates-title"
          className="min-w-0 flex-1 truncate system-xl-medium text-text-primary"
        >
          {t(($) => $['apps.title'], { ns: 'explore' })}
        </h2>
      </div>

      <div className="flex items-start justify-between gap-2 px-8 pt-3 pb-3">
        <Category
          className="min-w-0"
          list={categories}
          value={currCategory}
          onChange={onCategoryChange}
          allCategoriesEn={allCategoriesEn}
        />
        <SearchInput
          className="w-40 shrink-0"
          aria-label={t(($) => $['newAppFromTemplate.searchAllTemplate'], { ns: 'app' })}
          value={keywords}
          onValueChange={onKeywordsChange}
        />
      </div>
    </div>
  )
}
