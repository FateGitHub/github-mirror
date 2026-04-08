# GitHub-Mirror

一个基于 **Chrome Manifest V3** 的浏览器扩展：当你访问 GitHub 仓库主页时，自动重定向到可访问的镜像站，并在镜像页提供 **一键返回 GitHub 原站** 的浮动按钮。

> 当前目标平台：**Chrome / Edge（Chromium 内核）**

## 功能概览

- 自动识别 `github.com/{owner}/{repo}` 形式的 **仓库主页**
- 自动重定向到当前选中的镜像站
- 在镜像页右下角注入 **返回 GitHub** 浮动按钮
- 在 `Popup` 中快速开关插件，并查看浏览器内自检结果
- 在 `Options` 中切换内置镜像站、添加自定义镜像站
- 支持 **镜像可访问性检测**、设置导入 / 导出
- 使用 `chrome.storage.sync` 保存配置，自动对异常数据做归一化清理
- 无构建步骤，纯 JavaScript ES Module，可直接加载运行

## 适用范围

当前仅处理 **GitHub 仓库主页**，例如：

- `https://github.com/facebook/react`
- `https://github.com/microsoft/TypeScript/`
- `https://github.com/vuejs/core?tab=readme-ov-file`

以下地址 **不会自动跳转**：

- 用户主页：`https://github.com/FateGitHub`
- 仓库子页面：`https://github.com/FateGitHub/MineMD/issues`
- GitHub 功能页：`https://github.com/explore`
- 设置页：`https://github.com/settings/profile`

## 内置镜像站

项目默认内置以下镜像站：

- `KKGitHub` - `kkgithub.com`
- `NJUU Mirror` - `hub.njuu.cf`
- `GHProxy` - `ghproxy.net`
- `NUAA Mirror` - `hub.nuaa.cf`
- `Moeyy Mirror` - `github.moeyy.xyz`
- `GH-Proxy.com` - `gh-proxy.com`

> 镜像站由第三方提供，稳定性和可用性不由插件保证；如果某个站点暂时不可访问，可在设置页切换或添加自定义镜像。

## 快速开始

### 加载扩展

#### Chrome

1. 打开 `chrome://extensions/`
2. 开启 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择本项目根目录

#### Edge

1. 打开 `edge://extensions/`
2. 开启 **开发人员模式**
3. 点击 **加载解压缩的扩展**
4. 选择本项目根目录

加载成功后即可开始使用。

## 使用说明

### 自动跳转

1. 确保插件处于 **开启** 状态
2. 打开任意 GitHub 仓库主页
3. 浏览器会自动跳转到当前选中的镜像站

### 返回 GitHub 原站

- 在镜像页右下角会显示 **返回 GitHub** 按钮
- 点击后可快速回到原始 GitHub 地址

### Popup 面板

点击浏览器工具栏中的插件图标，可以查看并操作：

- 当前插件状态（开启 / 关闭）
- 当前使用的镜像站
- 浏览器内自检结果
- 重新检测 / 重新同步规则
- 打开设置页

### Options 设置页

在设置页中可以执行以下操作：

- 切换内置镜像站
- 添加自定义镜像站
- 删除自定义镜像站
- 测试当前镜像是否可访问
- 导出当前设置
- 导入历史设置

## 项目结构

```text
.
├── manifest.json
├── package.json
├── README.md
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── src/
│   ├── background/
│   │   └── service-worker.js
│   ├── content/
│   │   └── mirror-button.js
│   ├── options/
│   │   ├── options.html
│   │   ├── options.css
│   │   └── options.js
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.js
│   └── utils/
│       ├── converter.js
│       ├── mirrors.js
│       ├── settings.js
│       └── storage.js
└── tests/
    ├── converter.test.js
    └── settings.test.js
```

## 核心实现

### 1. 仓库主页重定向

`src/background/service-worker.js` 使用 `chrome.declarativeNetRequest.updateDynamicRules()` 动态维护 GitHub 仓库主页的重定向规则，并额外注册一条高优先级 **allow 规则**，用于放行 `settings/profile` 这类 GitHub 全局页面，避免被误重定向。

核心流程：

1. 启动时读取 `chrome.storage.sync`
2. 归一化设置和自定义镜像数据
3. 根据当前镜像生成重定向规则与全局页面放行规则
4. 在用户切换镜像或启停插件后自动重新同步

### 2. 镜像页返回按钮

`src/content/mirror-button.js` 会在镜像页注入右下角浮动按钮，并做了重复注入保护，避免同一页面被重复挂载。

### 3. 设置归一化

`src/utils/settings.js` 负责统一处理：

- 自定义镜像域名标准化
- 无效 / 重复镜像过滤
- 默认设置回退
- 导入数据清洗

### 4. 存储封装

`src/utils/storage.js` 统一封装 `chrome.storage.sync` 与 `chrome.storage.local` 的 Promise 化读写，减少各页面重复逻辑。

## 本地开发

本项目无打包步骤，修改源码后重新刷新扩展页面即可生效。

### 常用调试方式

- **调试 Service Worker**：在扩展管理页点击 Service Worker 链接打开 DevTools
- **调试 Popup**：右键点击插件图标，选择“检查弹出式窗口”
- **调试 Content Script**：在镜像站页面按 `F12`，在 `Sources > Content Scripts` 中查看

## 测试

本项目使用 Node 原生测试能力，无需额外依赖。

### 运行测试

```bash
npm test
```

或：

```bash
node --test
```

当前测试覆盖：

- GitHub 仓库主页识别
- GitHub 地址与镜像地址互转
- 镜像页脚本匹配规则生成
- 重定向正则边界
- 配置导入 / 存储归一化与去重

## 手动验收建议

建议优先验证以下场景：

- 访问仓库主页时自动跳转
- 访问 `issues`、`pulls` 等仓库子页面时不跳转
- 切换镜像站后目标地址正确
- 关闭插件后不再自动跳转
- 镜像页右下角可以返回 GitHub
- Popup 自检结果与实际状态一致
- 导入异常配置后仍能回退到可用默认值

## 权限说明

`manifest.json` 中包含较宽的 `host_permissions`，这是因为：

- 插件需要访问 `github.com` 进行主页重定向
- 插件支持 **用户自定义镜像站**
- `chrome.scripting.registerContentScripts()` 在动态注册到任意自定义域名时，需要覆盖对应站点权限

如果后续放弃“任意自定义镜像站”能力，可以进一步收窄这部分权限范围。

## 已知限制

- 当前仅处理 **GitHub 仓库主页**，不包含 `issues`、`pulls`、`actions`、`releases`、`raw.githubusercontent.com` 等页面
- 镜像站属于外部第三方服务，页面内容、可用性和同步时效无法由插件保证
- 当前项目未发布到浏览器商店，需要手动加载使用

## 可继续扩展的方向

- 支持 `releases` / `archive` 下载链接转换
- 支持 `raw.githubusercontent.com` 等资源地址转换
- 支持右键菜单手动转换当前链接
- 支持按站点测速并自动选择最快镜像
- 支持多语言界面
