import { t } from './i18n.js'

// Only these pages can open inside DSH. Never expose the standalone settings
// shell via an old link, the command palette or a model picker.
export const nativePages = new Map([
  ['bots', 'Bots'], ['groups', 'Group chats'],
  ['general', 'Bot defaults and memory'], ['bot-models', 'Bot model assignments'],
  ['schedules', 'Bot schedules'], ['connectors', 'Bot connectors'],
  ['im', 'Bot messaging'], ['api', 'Bot API'], ['secrets', 'Bot secrets'],
  ['local-agents', 'Local agents'],
])

export function bindNativeSettings(actions) {
  const open = actions.openSettings
  actions.openSettings = (page, id) => {
    if (!page || page === 'overview' || page === 'team') return open('bots')
    if (nativePages.has(page)) return open(page, id)
    if (page === 'models' || page === 'deepseek-services') return actions.notice(t('Manage providers and API keys in DSH Settings → Models.'))
    if (page === 'plugins' || page === 'dsh') return actions.notice(t('Manage plugins in DSH.'))
    return actions.notice(t('Use DSH settings for this option.'))
  }
  actions.openModels = () => actions.openSettings('models')
  actions.openPlugins = () => actions.openSettings('plugins')
}
