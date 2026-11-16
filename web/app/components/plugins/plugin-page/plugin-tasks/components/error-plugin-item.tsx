import type { FC } from 'react'
import type { PluginStatus } from '@/app/components/plugins/types'
import type { PluginLanguage } from '@/i18n/metadata'
import { Button } from '@langgenius/dify-ui/button'
import { useTranslation } from 'react-i18next'
import useWorkspacePluginInstallPermission from '@/app/components/plugins/install-plugin/hooks/use-workspace-plugin-install-permission'
import { PluginSource } from '@/app/components/plugins/types'
import PluginItem from './plugin-item'

type ErrorPluginItemProps = {
  plugin: PluginStatus
  getIconUrl: (icon: string) => string
  language: PluginLanguage
  onClear: () => void
}

const ErrorPluginItem: FC<ErrorPluginItemProps> = ({ plugin, getIconUrl, language, onClear }) => {
  const { t } = useTranslation(['plugin'])
  const source = plugin.source
  const { canInstallPlugin } = useWorkspacePluginInstallPermission()

  const errorMsgKey: 'task.errorMsg.github' | 'task.errorMsg.unknown' =
    source === PluginSource.github ? 'task.errorMsg.github' : 'task.errorMsg.unknown'

  const errorMsg = t(($) => $[errorMsgKey], { ns: 'plugin' })

  const renderAction = () => {
    if (source === PluginSource.github && canInstallPlugin) {
      return (
        <div className="pt-1">
          <Button variant="secondary" size="small">
            {t(($) => $['task.installFromGithub'], { ns: 'plugin' })}
          </Button>
        </div>
      )
    }
    return undefined
  }

  return (
    <>
      <PluginItem
        plugin={plugin}
        getIconUrl={getIconUrl}
        language={language}
        statusIcon={
          <span className="flex size-4 items-center justify-center rounded-full border border-components-panel-bg bg-components-panel-bg">
            <span className="i-ri-error-warning-fill size-4 text-text-destructive" />
          </span>
        }
        statusText={
          <span className="block max-w-full min-w-0 wrap-anywhere wrap-break-word whitespace-pre-wrap">
            {plugin.message || errorMsg}
          </span>
        }
        statusClassName="text-text-destructive"
        action={renderAction()}
        onClear={onClear}
      />
    </>
  )
}

export default ErrorPluginItem
