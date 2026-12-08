'use client'

import type { PluginDetail } from '../../../types'
import { useCallback, useState } from 'react'
import { PluginSource } from '../../../types'

export type ModalStates = {
  isShowPluginInfo: boolean
  showPluginInfo: () => void
  hidePluginInfo: () => void
  isShowDeleteConfirm: boolean
  showDeleteConfirm: () => void
  hideDeleteConfirm: () => void
}

type UseDetailHeaderStateReturn = {
  modalStates: ModalStates
  isFromGitHub: boolean
}

export const useDetailHeaderState = (detail: PluginDetail): UseDetailHeaderStateReturn => {
  const isFromGitHub = detail.source === PluginSource.github

  const [isShowPluginInfo, setIsShowPluginInfo] = useState(false)
  const showPluginInfo = useCallback(() => setIsShowPluginInfo(true), [])
  const hidePluginInfo = useCallback(() => setIsShowPluginInfo(false), [])

  const [isShowDeleteConfirm, setIsShowDeleteConfirm] = useState(false)
  const showDeleteConfirm = useCallback(() => setIsShowDeleteConfirm(true), [])
  const hideDeleteConfirm = useCallback(() => setIsShowDeleteConfirm(false), [])

  return {
    modalStates: {
      isShowPluginInfo,
      showPluginInfo,
      hidePluginInfo,
      isShowDeleteConfirm,
      showDeleteConfirm,
      hideDeleteConfirm,
    },
    isFromGitHub,
  }
}
