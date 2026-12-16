# DS Bot 原生侧栏版

这是供个人跨设备使用的 DSH 插件定制版，基于 [Fei-Craft/DS-Bot 835ccab](https://github.com/Fei-Craft/DS-Bot/tree/835ccabe83450d7b54b780d928442abbf46f1a7e)。沿用 Apache-2.0 许可，保留 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。仓库从上游源码快照开始，未启用上游的发布工作流。可查看 [原项目说明](README.upstream.md)。

[下载修复版](https://github.com/Yangshford/DS-Bot-Native/releases/tag/v0.4.12-native.2)

## Linux x64 安装与恢复

1. 在 DSH 原生「插件」页面停用旧版 ds-bot。完全退出桌面应用后再替换插件，保留会话和 Bot 数据。
2. 解压附件 DS-Bot-Native-0.4.12-native.2-linux-x64.tar.gz，内含运行依赖。用本地目录安装的用户可将旧插件程序目录改名备份，把新的 ds-bot 文件夹放回原路径。也可在「插件 → 添加插件 → 本地目录」中选择解压所得的 ds-bot 文件夹。同名插件只保留一个生效。
3. 重新启动 DSH。在 DSH 原生「插件」里重新开启需要的插件（例如插件市场），再启用本版 DS Bot。若只有市场侧栏入口缺失，请检查市场自身的侧栏显示设置。

## 修复范围

- 共享 DSH 环境下，DS Bot 启动、切换会话和插件状态变化不再自动改写其他插件的全局开关。继续执行 Bot 自身的扩展安全检查。
- 打开插件市场或自动化任务时，退出 Bot 页面选中状态并取消未完成的会话跳转。
- 旧版已关闭的插件需要在 DSH 手动开启一次，以保留用户主动停用的选择。

已在 Linux x64 隔离环境用 DSH Web 0.3.0-rc.2 和 dshmarket 1.88.2 验证，未在 Agents Anywhere 的 Electron 应用内实测。

## 其他系统和源码安装

在目标平台准备 Node.js 24 和 npm。登录 GitHub 后克隆此仓库，或下载并解压源码。在仓库根目录执行以下命令。前端产物已随源码提交。

```sh
cd ds-bot
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
```

随后在 DSH 中添加上述 `ds-bot` 本地目录。如需二次开发，在仓库根目录运行 `npm ci --prefix link`，进入 `ds-bot` 后执行 `npm ci`、`npm run harness` 和 `npm run build`。

## 验证范围

在隔离的 DSH Web 0.2.2-rc.5 和 0.3.0-rc.2 上使用模拟模型检查了侧栏、切换会话和设置。本次修复的前端和插件管理两组测试通过，包含部分重复用例。全量测试未通过，群聊分段恢复等用例仍有失败。尚未在实际 Windows 桌面环境或其他侧栏插件组合下验证。修改工作区结构的插件可能影响列表位置。
