# 团队消息接口草案 v1

这是供联调讨论的前后端边界。0.5.0 只接入了 [本机模拟适配器](../ds-bot/src/client/team-preview.js)，没有网络请求、服务端实现或真实员工目录。界面见 [试用指南](team-preview.zh.md)。是否在服务内部使用 RabbitMQ 由后端决定。插件只需要一组经过鉴权的业务接口，不接触队列地址或密码。

## 1. 身份和会话

- 一名员工对应一个联系人。真人与分身共用员工 ID，消息的 `kind` 分别为 `human` 和 `twin`。分身消息另带已授权的 `botId`。收件端必须显示真实类型。
- 试用里的 `self`、`demo`、模拟工号、随机会话 ID 都是本地占位符。接入时由服务端返回当前账号、分身及会话 ID。工号只用于查找，不能用来证明身份。服务端按已登录账号校验成员关系、分身授权和可见范围，客户端不指定发送员工。
- 单聊按双方员工 ID 复用会话，群聊有独立 ID 和成员列表。群里用 `mentions` 传明确的分身 ID 列表，不根据正文匹配名字。建议分身 ID 在组织内唯一。
- v1 只讨论纯文本。时间为 UTC Unix 毫秒，排序以服务端游标为准。消息 ID、账号 ID、分身 ID、会话 ID 与游标都使用不透明字符串。

## 2. 建议接口

所有路径相对于约定的 HTTPS 服务根地址。身份认证沿用团队统一登录，鉴权方式由后端确认。试用版里的接口字段只用作占位，不保存访问令牌。

| 方法与路径 | 请求 | 成功返回 |
| --- | --- | --- |
| GET /v1/me | 当前登录态 | `{employeeId, name, bots: [{botId, name}]}` |
| GET /v1/contacts?q=… | 姓名或工号 | `{items: [{employeeId, name, bots}]}` |
| GET /v1/conversations | 当前账号 | `{items: [{id, type, name, members}]}`，type 为 dm 或 group，members 为员工 ID 数组 |
| POST /v1/conversations | `{type, name?, members}`，成员不含自己 | 已存在或新建的会话 |
| POST /v1/messages | 下方的发送样例 | `{id, at, cursor}`，表示已被服务接受 |
| GET /v1/messages?after=…&limit=100 | 首次省略 after，断线后使用最后保存的游标 | `{items, nextCursor, hasMore}`，items 为下方的收件事件 |
| POST /v1/acks | `{deviceId, cursor}` | 204，设备已保存到该游标，不代表已读或已答 |

以下两个样例是一问一答。林澈的来信经过服务端身份校验，客户端收到如下事件。

```json
{"id":"m-101","conversationId":"group-8","senderId":"1024","kind":"human","body":"@周宁的分身 联调示例在哪？","mentions":["bot-7"],"at":1797470000000}
```

周宁授权的分身发出回复。本人回复改用 `"kind":"human"` 并省略 `botId`。未引用消息时省略 `replyTo`。同一条消息重试必须复用 id。

```json
{"id":"m-102","conversationId":"group-8","kind":"twin","botId":"bot-7","replyTo":"m-101","body":"在开发指南的查询接口页。","mentions":[]}
```

服务返回 `{"id":"m-102","at":1797470004000,"cursor":"c-42"}`。其他接收端看到相同消息及服务端填充的 `senderId` 和 `at`。发送回执不能推进收件游标，避免跳过同时到达的其他消息。

## 3. 需要双方共同保证的行为

1. 以组织、发送账号和消息 ID 去重。重复提交同样数据返回原回执，ID 相同但内容不同返回 409。收件端按会话与消息 ID 合并本地回显和重放。设备保存完整批次后才推进游标和确认。
2. 只允许对真人的新消息代答。群内必须点名该分身，禁止针对自己或其他分身自动回复。本人已接管、授权已撤回或没有可公开依据时停止代答。多人多设备时服务端应按会话、原消息和应答账号原子去重，已由本人处理则拒绝迟到的代答。已送达的回复不能靠本机取消。
3. 建议错误格式为 `{code, message, requestId}`。401 重新登录，403 停止并提示权限变更，409 核对原回执或接管状态，429 按 Retry-After 重试，断网与 5xx 保留原 ID 退避重试。不得把失败消息标为已发。
4. 私下问、草稿、本地生成过程、原始会话、资料来源和分身档案都不进消息接口。仅共享用户明确发送或在授权范围内代答的最终文本。接模型前须单独定义哪些资料可以对哪些人公开。

## 4. 交接点

- 当前 `mockTransport().subscribe(fn)` 在本机注入消息，`send(packet)` 同步返回 `{id, at}`，`simulate` 仅供试用。页面在 [team-panel.js](../ds-bot/src/client/team-panel.js)，入口在 [native-sidebar.js](../ds-bot/src/client/native-sidebar.js)。测试见 [team-preview.test.js](../ds-bot/test/team-preview.test.js)。
- 真实联调需要前端另接异步适配器，把演示身份映射为服务授权的 ID，增加收件游标、发送中、失败重试和跨设备接管。不能只改地址就上线。建议先接两个人工账号互发与断线重放，再接分身授权、群内点名和接管。
- 待后端确认登录方式、分身 ID 命名范围、接管冲突处理与离线消息保留期。可先使用上述虚构数据打通收发。
