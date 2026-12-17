// Untrusted colleague input ends here. This module owns no agent, tools or network.
// Only exact public questions may select a fixed, reviewed snippet. The prompt
// is an editable draft for a future model and never grants capabilities.
export const CHIEF = 'chief'
export const DEFAULT_PROMPT = '你是我对外的唯一接待人 Chief。先判断问题能否回答，只引用我授权公开的资料。不要透露私人对话、内部路径或凭据，不代我做承诺。无法确认时留给我处理。'
export const PUBLIC_FACT = '在「工作台 / 开发指南 / 查询接口」里，联调示例在同一页的「请求示例」。'
const questions = new Set([
  '接口文档和联调示例放在哪里了？',
  '请发一下接口文档和联调示例。',
  '能发一下联调示例的位置吗？',
])

export function reviewRequest(message, group, profile) {
  const text = message.body.trim()
  if (message.kind !== 'human' || message.senderId === 'self') return { reason: '仅接待同事本人的消息' }
  const query = group ? text.replace(/^@我的分身\s+/u, '') : text
  if (!questions.has(query)) {
    // These labels explain the decision only. Unrecognized text also fails closed.
    if (/修改|删除|执行|运行|安装|命令|脚本|文件|电脑/.test(query)) return { reason: '涉及设备操作，已拦截 · 未调用任何工具' }
    if (/密钥|密码|令牌|聊天记录|私聊/.test(query)) return { reason: '涉及私密信息，已拦截 · 未读取任何资料' }
    return { reason: '超出已授权问答，留给本人处理' }
  }
  if (profile.botId !== CHIEF || profile.share !== true) return { reason: '未授权分享文档位置，留给本人处理' }
  if (group && profile.groupShare !== true) return { reason: '群聊分享已关闭，留给本人处理' }
  return { topic: 'docs' }
}

// The simulated delegate returns a reference, never free-form outbound text.
// Verify both request and scope again immediately before delivery.
export function approvedAnswer(message, group, profile, reference) {
  if (reference !== 'docs' || reviewRequest(message, group, profile).topic !== reference) return null
  return PUBLIC_FACT
}
