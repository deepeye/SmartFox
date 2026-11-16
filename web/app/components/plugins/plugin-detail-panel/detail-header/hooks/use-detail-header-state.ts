'use client'

import type { PluginDetail } from '../../../types'
import { useBoolean } from 'ahooks'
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

  const [isShowPluginInfo, { setTrue: showPluginInfo, setFalse: hidePluginInfo }] =
    useBoolean(false)
  const [isShowDeleteConfirm, { setTrue: showDeleteConfirm, setFalse: hideDeleteConfirm }] =
    useBoolean(false)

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
