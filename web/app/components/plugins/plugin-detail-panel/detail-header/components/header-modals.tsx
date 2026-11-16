'use client'

import type { FC } from 'react'
import type { PluginDetail } from '../../../types'
import type { ModalStates } from '../hooks/use-detail-header-state'
import {
  AlertDialog,
  AlertDialogCancelButton,
  AlertDialogConfirmButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@langgenius/dify-ui/alert-dialog'
import { Dialog, DialogContent } from '@langgenius/dify-ui/dialog'
import { useTranslation } from 'react-i18next'
import PluginInfoContent from '@/app/components/plugins/plugin-page/plugin-info'
import { useGetLanguage } from '@/context/i18n'
import { PluginSource } from '../../../types'

const i18nPrefix = 'action'

type HeaderModalsProps = {
  detail: PluginDetail
  modalStates: ModalStates
  onDelete: () => void
  deleting: boolean
}

const HeaderModals: FC<HeaderModalsProps> = ({ detail, modalStates, onDelete, deleting }) => {
  const { t } = useTranslation(['common', 'plugin'])
  const locale = useGetLanguage()

  const { source, version, meta } = detail
  const { label } = detail.declaration || detail
  const isFromGitHub = source === PluginSource.github

  const { isShowPluginInfo, hidePluginInfo, isShowDeleteConfirm, hideDeleteConfirm } = modalStates

  return (
    <>
      <Dialog
        open={isShowPluginInfo}
        onOpenChange={(open) => {
          if (!open) hidePluginInfo()
        }}
      >
        <DialogContent className="w-120">
          <PluginInfoContent
            repository={isFromGitHub ? meta?.repo : ''}
            release={version}
            packageName={meta?.package || ''}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={isShowDeleteConfirm}
        onOpenChange={(open, details) => {
          if (!open && deleting) details.cancel()
          else if (!open) hideDeleteConfirm()
        }}
      >
        <AlertDialogContent backdropProps={{ forceRender: true }}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(($) => $[`${i18nPrefix}.delete`], { ns: 'plugin' })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(($) => $[`${i18nPrefix}.deleteContentLeft`], { ns: 'plugin' })}
              <span className="system-md-semibold text-text-secondary">{label[locale]}</span>
              {t(($) => $[`${i18nPrefix}.deleteContentRight`], { ns: 'plugin' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancelButton disabled={deleting}>
              {t(($) => $['operation.cancel'], { ns: 'common' })}
            </AlertDialogCancelButton>
            <AlertDialogConfirmButton loading={deleting} onClick={onDelete}>
              {t(($) => $['operation.confirm'], { ns: 'common' })}
            </AlertDialogConfirmButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export default HeaderModals
