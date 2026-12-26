# DS Bot 原生侧栏版

## 0.6.7

- **长会话性能**　打开 Bot 或群聊时，消息行只同步需要的界面标记。多条消息共用同一份转发记录索引，同一轮已完成的操作共用思考和工具记录。正在输出的内容仍实时更新。此优化自动生效，保留 DSH 的历史分页、搜索定位与未读分隔线。

## 0.6.6

- **多层文件夹**　Bots 和群聊可分别整理。悬停文件夹后点「＋」新建子文件夹，点「…」更改上级或名称。移动会话时会显示完整路径。折叠后的数字包含各层未置顶会话。删除文件夹会将其内容移到上一级，同名子文件夹会自动加编号。
- **侧栏高度**　上下拖动群聊和「项目与会话」之间的横线，调整 Bots 与群聊共用的高度。松手后保存在本机。双击横线恢复自动高度，也可聚焦横线后用上下方向键调整，按 Home 恢复。

- **会话**　升级后默认恢复气泡。发送者名称和气泡使用对应颜色。DSH 负责标题栏、会话视图和右侧栏，安装 Better Sidebar 后可以直接使用它。群聊搜索移到对应的群聊行。
- **成员设置**　在 DS Bot → 看板里点击成员资料或「编辑 Bot」，即可在弹窗里选择模型、修改说明和搜索配置能力。全局偏好在 DS Bot → 设置。
- **分身档案**　首次进入看板或主 Bot 会话时，主 Bot 没有说明才会提示。跳过后可以从看板再次进入。可输入偏好、导入 Markdown 正文，或选取会话由本地规则提取近 30 天的明确偏好。确认保存后，主 Bot 会使用整份说明，注意先检查隐私内容。
- **精简**　Native 移除了外部 Bot API、Bot 连接器和消息渠道的启动模块、管理路由及界面。保留本地 Agent、专用密钥和 DSH 内部通信。上游兼容测试仍有这些模块的参考源码，安装包排除了这三组宿主实现。升级不清理已有个人配置。

- **成员看板**　从当前会话、Bot 任务和群聊派发记录判断工作状态。绿色表示工作中，灰色表示空闲，橙色表示待处理。
- **会话**　群聊在每条消息顶部显示头像、姓名与时间。深色模式使用深蓝色的本人消息气泡。
- **长期记忆**　默认显示所有有效的共享、Bot 和群聊记忆。可按归属筛选、搜索或展开全宽编辑。记录中的文件路径只是一段文字。要把画像正文放入记忆，请点「导入 Markdown」，选择归属，预览按标题和段落拆分的卡片，每条不超过 300 字。勾选后保存，原文件保持不变。
- **每周回顾**　默认列表模式。打开「滑卡模式」后，向左拖动舍弃建议，向右拖动保留。当前设备会记住选择。

- **会话列表**　Bots 和群聊分别排序。悬停会话后点击图钉即可置顶，再点一次回到原来的文件夹。其余会话按最近活动在各自列表内排序。长列表支持滚轮和拖动滚动条。
- **任务进度**　绿点表示正在工作，蓝点表示已完成且未读，打开会话后消失。橙点表示等待你的回答。
- **文件夹**　分组标题旁的文件夹按钮用于新建，会话行的文件夹按钮用于移动。删除文件夹会保留聊天。工作区默认隐藏重复入口，可在设置里恢复。
- **阅读**　默认使用宽版，提供标准、宽版和全宽，可调字号和气泡。点击图片可看原图。默认减少动画。
- **工作台**　从插件区进入 DS Bot 看板，管理长期记忆、每周回顾和定时任务。每周回顾由你发起，在本机从所选会话近七天的本人发言中提取候选偏好，可编辑并逐条确认。

### 构建插件

在仓库根目录使用 Linux x64、Node 24、npm 11 和 pnpm 11 执行以下命令。

    cd ds-bot
    npm ci
    npm run build
    cd ..
    node scripts/pack-dsh-offline.mjs dist

在 DSH 中安装生成的本地文件 dist/yangyuchen-ds-bot-native-0.6.7.tgz。避免同时启用包含同一套 Bot 的其他插件。

## 已发布的稳定版

这是供个人跨设备使用的 DSH 插件定制版，基于 [Fei-Craft/DS-Bot 835ccab](https://github.com/Fei-Craft/DS-Bot/tree/835ccabe83450d7b54b780d928442abbf46f1a7e)。沿用 Apache-2.0 许可，保留 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。仓库从上游源码快照开始，未启用上游的发布工作流。可查看 [原项目说明](README.upstream.md)。

**[下载 DS Bot Native 0.5.7 · Linux x64 离线安装包](https://github.com/Yangshford/DS-Bot-Native/releases/download/v0.5.7/yangyuchen-ds-bot-native-0.5.7.tgz)** · [发布说明](https://github.com/Yangshford/DS-Bot-Native/releases/tag/v0.5.7) · [设置对照和 CPU 测试](docs/native-settings.zh.md)

**0.5.7 工作区兼容性**　支持异步列出工作区。宿主只提供工作区信息或暂时无法列出目录时，跳过会话补登记，保留 Bot 正常启动与原有会话。

**show_view 图片卡片**　工作区内的图片使用相对路径，例如 `20261214_preview.png` 或 `reports/preview.png`。不要传入绝对路径或 `../`。卡片按会话读取并缩放图片，文件恢复后可点「重试」。工具返回提交成功时，客户端可能仍在加载图片。

**图片与会话列表**　展开「独立工作区 → DS Bot」可以直接打开已有聊天，自定义工作目录的会话列在对应目录。单独的图片消息使用 DSH 图库。本地 Markdown 图片加载失败时会显示路径和错误，可复制路径或重试。Linux 下，Bot 回复里引用的 /tmp 图片可通过原始助手消息核对并加载，旧消息也适用。插件在本机 DSH_HOME/bot/reply-previews 缓存临时预览（仅当前用户拥有的 PNG、JPEG、GIF 和 WebP，单张最多 16 MiB，共最多 128 张或 64 MiB）。关闭 DSH 后可清空此目录。原件和缓存都已删除时需重新生成。

**从 Bot 回复打开文件**　定时任务、单聊和群聊回复里的文件路径会显示为带图标的链接。点击后由 DSH 在当前会话的右侧栏打开，鼠标悬停可查看路径。支持反引号内的路径和正文中的绝对路径。路径含空格时建议加反引号。代码块和普通目录保持原样。相对路径以当前会话工作区为准，跨工作区建议使用绝对路径。能否预览取决于 DSH 的文件权限与已安装的预览组件。

侧栏只增加「Bots」和「群聊」两个分组，保留 DSH 工作区和普通会话。Chief 仍是本地主管 Bot。当前推荐只安装 Native。团队通讯与数字分身在 [ChiefChat](https://github.com/Yangshford/ChiefChat) 独立开发，使用本版不需要部署消息服务。

## Linux x64 安装与升级

0.5.6 移除了 0.5.0 至 0.5.5 的同事聊天模拟界面和接待设置。旧模拟数据保留在原客户端的本地存储中，插件不再读取它们，也不会将其导入 ChiefChat。

**从已有版本升级** 请先停用 `@yangyuchen/ds-bot-native`，用下面的步骤安装新文件。如果提示同名插件已安装，保留 Bot 数据，移除旧包后再装。完全退出并重启 DSH，使旧样式退出。无须关闭其他插件。

**从未改名的版本升级** 先停用旧包 `ds-bot`，保留数据并完全重启 DSH。新包名是 `@yangyuchen/ds-bot-native`，仍使用原来的 `~/.dsh/bot` 数据目录。DSH 会将它们视为两个插件，不能同时启用。源码目录名仍为 `ds-bot`。

在运行 DSH 的电脑上保存安装包，安装时填入本地绝对路径，例如 `/home/alice/Downloads/yangyuchen-ds-bot-native-0.5.7.tgz`。无需解压或执行 npm 命令。请保留本地文件，供 DSH 后续重装依赖。

「设置 → DS Bot → 性能」默认开启「在此设备上减少动画和背景模糊」。本版恢复 DSH 原生菜单的背景模糊，省电开关只调整 Bot 的视觉效果。已移除独立的「高级设置」入口，改从这里直接打开 Bot 默认配置与记忆、模型分配、定时任务和集成。服务商与模型密钥请在 DSH「设置 → 模型」管理。

### 从源码安装或升级

使用安装包的用户可跳过本节。从源码安装需要 Node.js 24 和 npm。

首次安装时，在终端执行以下命令。

```sh
git clone https://github.com/Yangshford/DS-Bot-Native.git
cd DS-Bot-Native
npm ci --prefix ds-bot --omit=dev --ignore-scripts --no-audit --no-fund
```

已克隆本仓库的用户可在仓库的 `main` 分支执行以下命令。若该目录正由 DSH 加载，请先完成下方第 1、2 步。

```sh
git pull --ff-only origin main
npm ci --prefix ds-bot --omit=dev --ignore-scripts --no-audit --no-fund
```

### 在 DSH 中启用

1. 在实际运行 DSH 的电脑上操作。若依赖 Agents Anywhere 远程连接，请先确保有本机操作途径，以免远程桥接中断。
2. 在 DSH 的「插件」中停用旧版 ds-bot，保留原有 Bot 数据。完全退出并重启宿主，确保旧版进程已退出。用 DSH 重新启用之前被关闭的插件，包括远程桥接和插件市场。
3. 打开「插件 → 添加插件 → 安装第三方插件」，粘贴 `.tgz` 的绝对路径，点击「安装 → 立即启用」。也可以选择已解压或已安装依赖的 `ds-bot` 目录。若 DSH 提示同名插件已安装，请先保留 Bot 数据并移除旧插件，再安装新包。
4. 在「插件 → @yangyuchen/ds-bot-native → 包含的组件」确认三个组件都在运行，再打开 Bot 会话。重启后到「设置 → DS Bot」核对版本，应显示 `0.5.7`。

共享 DSH 环境中，DS Bot 不再枚举和扫描宿主插件，也不接管其安装、启停或更新。请在 DSH 中管理其他插件。DS Bot 仍检查主动接入 Bot 的扩展及自身 MCP 服务。独立应用在专用配置中保留原有管理功能。此定制版关闭内置自动更新，避免被上游版本覆盖。

0.5.7 在 WSL Ubuntu x64 关闭 GPU 加速后，分别通过 Agents Anywhere DSH NEXT 2.0.29-next Linux 桌面端和官方 DSH Web 0.3.0-rc.3 的离线包安装、侧栏分组、工作区图片显示、切换会话回看和缺图重试测试。测试使用隔离配置和本地模拟模型。

### 旧版兼容性记录与启用排查

| 桌面端或内核 | 实测 DSH 内核 | 安装包验证结果 |
| --- | --- | --- |
| DSH 0.3.0-rc.2 | `0.3.0-rc.2` | 可安装和启用，菜单与设置验证通过 |
| DSH 0.3.0-rc.1 | `0.3.0-rc.1` | 可安装和启用，菜单与设置验证通过 |
| Agents Anywhere [2.0.25-beta.1](https://github.com/anywhere-labs/dsh-desktop/blob/v2.0.25-beta.1/dsh-plugin-desktop-beta/package.json) | `0.2.3-alpha.4` | 可安装和启用，菜单与设置验证通过 |
| Agents Anywhere [2.0.25-beta.2](https://github.com/anywhere-labs/dsh-desktop/blob/v2.0.25-beta.2/dsh-plugin-desktop-beta/package.json) 和 [beta.3](https://github.com/anywhere-labs/dsh-desktop/blob/v2.0.25-beta.3/dsh-plugin-desktop-beta/package.json) | `0.3.0-alpha.1` | 可安装和启用，菜单与设置验证通过 |

上表是 0.4.13 离线包在 Linux x64、Node.js 24.22.3 和隔离 DSH Web 环境中的历史测试结果。桌面端版本按各标签的依赖清单对应。0.5.7 尚未在表中旧内核上复测。

**已安装但显示「异常」** 时，打开「插件 → @yangyuchen/ds-bot-native → 包含的组件」查看第一条异常原因。安装成功后，启用时仍需要加载运行依赖。

- 如果出现 `Cannot find package 'semver'`，先检查「来源信息」中的路径。GitHub 的 `Source code` 压缩包和直接克隆的仓库没有安装依赖。在仓库根目录运行上方的 `npm ci` 命令，完全退出并重启 DSH。也可以改用本页的 `.tgz` 离线安装包。
- 如果安装阶段就失败，请查看「查看安装详情」。排查时请附上第一条错误、操作系统、DSH 完整版本号及安装方式，隐去账号、令牌和个人路径。

### 重新打包

在 Linux 上准备 Node.js 24、npm 11、pnpm 11 和 tar。使用仓库中已构建的前端产物，在仓库根目录执行 `node scripts/pack-dsh-offline.mjs`。脚本在临时目录按锁文件安装运行依赖，再用空缓存执行 pnpm 离线安装检查。检查通过后会在当前目录写入 `.tgz` 并显示 SHA-256。

## 其他系统和源码安装

在目标平台准备 Node.js 24 和 npm。克隆此仓库，或下载并解压源码。在仓库根目录执行以下命令。前端产物已随源码提交。

```sh
cd ds-bot
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
```

随后在 DSH 中添加上述 `ds-bot` 本地目录。如需二次开发，在仓库根目录运行 `npm ci --prefix link`，进入 `ds-bot` 后执行 `npm ci`、`npm run harness` 和 `npm run build`。

## 验证范围

本版通过 234 项插件专项测试和 30 项桌面端相关测试。另在四个 DSH Web 内核上通过原生插件管理器安装离线包，验证菜单样式、性能开关和七个 Bot 详情入口。未在 Agents Anywhere 桌面端或所有第三方插件组合下实测。
