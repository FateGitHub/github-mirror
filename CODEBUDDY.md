# CODEBUDDY.md

## Current repository state

Chrome 浏览器插件（Manifest V3，兼容 Edge），用于将 GitHub 仓库主页自动重定向到国内可访问的镜像站。

## Common commands

- **加载插件**: 在 Chrome 中打开 `chrome://extensions/`，开启开发者模式，点击"加载已解压的扩展程序"，选择本项目根目录
- **调试 Service Worker**: 在扩展管理页点击 Service Worker 链接打开 DevTools
- **调试 Popup**: 右键点击插件图标 → "检查弹出式窗口"
- **调试 Content Script**: 在镜像站页面按 F12 打开 DevTools，在 Sources > Content Scripts 中查看

无构建步骤，纯 JavaScript ES Module，直接加载即可运行。

## High-level architecture

```
d:/go/src/git-extension/
├── manifest.json                     # MV3 清单文件
├── icons/                            # 插件图标 (16/48/128 PNG)
├── src/
│   ├── background/
│   │   └── service-worker.js         # Service Worker: declarativeNetRequest 规则管理 + 动态 Content Script 注册
│   ├── content/
│   │   └── mirror-button.js          # Content Script: 镜像页"返回 GitHub"悬浮按钮
│   ├── popup/
│   │   ├── popup.html / .js / .css   # Popup 弹出页: 状态显示、开关切换
│   ├── options/
│   │   ├── options.html / .js / .css # Options 设置页: 镜像站选择、自定义镜像、导入导出
│   └── utils/
│       ├── mirrors.js                # 内置镜像站配置列表和默认设置
│       └── converter.js              # URL 转换工具函数（GitHub↔镜像）
```

### 核心数据流

1. 用户访问 `github.com/{owner}/{repo}` → `declarativeNetRequest` 匹配规则 → 自动重定向到选中的镜像站
2. 镜像站页面 → Content Script 注入悬浮按钮 → 点击跳回 GitHub 原站
3. 用户在 Popup/Options 切换镜像或开关 → `chrome.storage.sync` 保存 → Service Worker 监听变化 → 更新重定向规则和 Content Script 注册

### 关键技术点

- **重定向**: 使用 `chrome.declarativeNetRequest.updateDynamicRules()` 动态规则，regex 匹配仓库主页
- **Content Script**: 通过 `chrome.scripting.registerContentScripts()` 动态注册到所有镜像站域名（含自定义）
- **存储**: `chrome.storage.sync` 跨设备同步用户设置
- **样式**: GitHub Dark Theme 风格，Material Design 元素，Inter 字体
