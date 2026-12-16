# DS Bot 原生侧栏版

这是供个人跨设备使用的 DSH 插件定制版，基于 [Fei-Craft/DS-Bot 835ccab](https://github.com/Fei-Craft/DS-Bot/tree/835ccabe83450d7b54b780d928442abbf46f1a7e)。沿用 Apache-2.0 许可，保留 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。仓库从上游源码快照开始，未启用上游的发布工作流。可查看 [原项目说明](README.upstream.md)。

## Linux x64 安装与升级

当前 `main` 包含 **0.4.12-native.3**。若 Releases 显示旧版本，请直接使用此分支。需要 Node.js 24 和 npm。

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

1. 在实际运行 DSH 的电脑上操作。若依赖 Agents Anywhere 远程连接，请先确保有本机操作途径，以免远程桥接中断。
2. 在 DSH 的「插件」中停用旧版 ds-bot，保留原有 Bot 数据。完全退出并重启宿主，确保旧版进程已退出。用 DSH 重新启用之前被关闭的插件，包括远程桥接和插件市场。
3. 用 DSH 的本地插件安装功能选择仓库内的 `ds-bot` 目录，替换旧版。不要同时运行两份。重启后在「设置 → DS Bot」确认版本为 `0.4.12-native.3`。
4. 打开 Bot 会话，再直接点击「插件市场」和普通会话。重启检查开关是否保留。

共享 DSH 环境中，DS Bot 不再枚举和扫描宿主插件，也不接管其安装、启停或更新。请在 DSH 中管理其他插件。DS Bot 仍检查主动接入 Bot 的扩展及自身 MCP 服务。独立应用在专用配置中保留原有管理功能。此定制版关闭内置自动更新，避免被上游版本覆盖。

已在 Linux x64 的隔离 DSH Web 环境中使用插件市场 1.88.2 验证。尚未在 Agents Anywhere Linux 桌面端实机验证。

## 其他系统和源码安装

在目标平台准备 Node.js 24 和 npm。克隆此仓库，或下载并解压源码。在仓库根目录执行以下命令。前端产物已随源码提交。

```sh
cd ds-bot
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
```

随后在 DSH 中添加上述 `ds-bot` 本地目录。如需二次开发，在仓库根目录运行 `npm ci --prefix link`，进入 `ds-bot` 后执行 `npm ci`、`npm run harness` 和 `npm run build`。

## 验证范围

在隔离的 DSH Web 0.2.2-rc.5 和 0.3.0-rc.2 上使用模拟模型检查了侧栏、切换会话和设置。本次修复的前端和插件管理两组测试通过，包含部分重复用例。全量测试未通过，群聊分段恢复等用例仍有失败。尚未在实际 Windows 桌面环境或其他侧栏插件组合下验证。修改工作区结构的插件可能影响列表位置。
