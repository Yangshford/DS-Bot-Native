export const setupKey = id => 'ds-bot.chief.setup.v1:' + id
export function needsSetup(bot) {
  if (!bot?.id || bot.instructions?.trim()) return false
  try { return localStorage.getItem(setupKey(bot.id)) !== 'later' } catch { return true }
}
