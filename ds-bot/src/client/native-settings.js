import { t } from './i18n.js'

// Only these pages can open inside DSH. Never expose the standalone settings
// shell via an old link, the command palette or a model picker.
export const nativePages = new Map([
  ['bots', 'Bots'], ['groups', 'Group chats'],
  ['general', 'Bot defaults and memory'], ['bot-models', 'Bot model assignments'],
  ['schedules', 'Bot schedules'],
  ['api', 'Bot API'],
  ['secrets', 'Bot secrets'],
  ['local-agents', 'Local agents'],
])

export function bindNativeSettings(actions, source) {
  const open = actions.openSettings
  actions.openSettings = (page, id) => {
    if (!page || page === 'overview' || page === 'team') return open('bots')
    if (nativePages.has(page)) return open(page, id)
    if (page === 'models' || page === 'deepseek-services') return actions.notice(t('Manage providers and API keys in DSH Settings → Models.'))
    if (page === 'plugins' || page === 'dsh') return actions.notice(t('Manage plugins in DSH.'))
    return actions.notice(t('Use DSH settings for this option.'))
  }
  // The host owns the right rail. Explicit computer/browser views keep their own tabs.
  const openMember = id => {
    const roster = source.getSnapshot()
    const room = roster.roomsById?.[id]
    const member = room ?? roster.byId?.[id]
    // Resolve a session part to its owner. A stale menu must not reopen the drawer.
    if (member?.id) return open(room ? 'groups' : 'bots', member.id)
  }
  if (source) {
    const details = actions.showDetails
    actions.showDetails = (id, tab) => tab && tab !== 'settings' ? details(id, tab) : openMember(id)
    actions.toggleDetails = openMember
    actions.renameBot = openMember
  }
  actions.openModels = () => actions.openSettings('models')
  actions.openPlugins = () => actions.openSettings('plugins')
}
