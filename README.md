# DS Bot 原生侧栏版

这是供个人跨设备使用的 DSH 插件定制版，基于 [Fei-Craft/DS-Bot 835ccab](https://github.com/Fei-Craft/DS-Bot/tree/835ccabe83450d7b54b780d928442abbf46f1a7e)。沿用 Apache-2.0 许可，保留 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。仓库从上游源码快照开始，未启用上游的发布工作流。可查看 [原项目说明](README.upstream.md)。

## 在另一台 Windows x64 电脑上安装

1. 在浏览器登录有本仓库访问权限的 GitHub 账号，打开 [最新版本](https://github.com/Yangshford/DS-Bot-Native/releases/latest)。
2. 在 Assets 中下载文件名以 `win-x64.zip` 结尾的附件。它包含运行依赖。GitHub 自动生成的 Source code 只提供源码。
3. 将 ZIP 解压到一个长期保留的目录。确认其中的 `ds-bot` 目录直接包含 `package.json`、`client.js`、`cordis.patch.yml` 和 `node_modules`。
4. 在 DSH 中打开「插件 → 添加插件 → 本地目录」，选中解压后的 `ds-bot` 文件夹并启用。若安装过原版，请先备份数据，保留会话和 Bot 数据，移除原版插件后再添加本地版。两个版本的包名相同，请勿同时启用。
5. 在侧栏的「更多」和「工作区」之间查找 Bots 和群聊。点击工作区中的普通会话即可切回。使用行尾齿轮打开右侧设置，前往「设置 → DS Bot」调整列表和消息预览。

安装后请保留本地目录。以后从本仓库的 Releases 更新，避免同名上游包覆盖定制版。插件包只包含程序，未包含任何个人配置、密钥、Bot 数据或聊天记录。不同电脑各自使用本地 DSH 数据。

## 其他系统和源码安装

在目标平台准备 Node.js 24 和 npm。登录 GitHub 后克隆此仓库，或下载并解压源码。在仓库根目录执行以下命令。前端产物已随源码提交。

```sh
cd ds-bot
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
```

随后在 DSH 中添加上述 `ds-bot` 本地目录。如需二次开发，在仓库根目录运行 `npm ci --prefix link`，进入 `ds-bot` 后执行 `npm ci`、`npm run harness` 和 `npm run build`。

## 验证范围

在隔离的 DSH Web 0.2.2-rc.5 和 0.3.0-rc.2 上使用模拟模型检查了侧栏、切换会话和设置。274 项前端相关测试通过。全量测试未通过，群聊分段恢复等用例仍有失败。尚未在实际 Windows 桌面环境或其他侧栏插件组合下验证。修改工作区结构的插件可能影响列表位置。
