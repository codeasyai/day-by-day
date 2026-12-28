# day by day

**Make recurring work easier to remember — and easier to start.**

`day by day` is a lightweight Chrome extension for recurring tasks, timely reminders, quick website access, reusable commands, and notes.

[中文说明](#中文说明) · [Features](#features) · [Installation](#installation) · [Development](#development) · [Releases](#releases)

## Features

- **Recurring tasks:** daily or weekly schedules, multiple reminder times, and weekday-only rules.
- **Stay on track:** Chrome notifications, toolbar badge, reminder window, and a daily completion checklist.
- **Start in one click:** open the websites associated with a task.
- **Quick navigation:** searchable website shortcuts, tags, and optional incognito opening.
- **Reusable snippets:** save terminal commands and notes; click to copy or select a portion.
- **Local backup:** export and import your configuration as JSON.
- **Privacy-minded:** data is stored locally with `chrome.storage`; there is no application server and task data is not uploaded.
- **English and Chinese UI:** Chinese browser locales use Chinese; all other locales use English. The current localization pass covers primary navigation, common actions, and main empty states; a full review of every validation/error string is still recommended before a public store launch.

## Installation

1. Download the latest `day-by-day-*.zip` asset from [GitHub Releases](https://github.com/codeasyai/day-by-day/releases).
2. Unzip it to a local folder.
3. Open `chrome://extensions` in Chrome or a Chromium-based browser.
4. Enable **Developer mode**.
5. Click **Load unpacked** and select the extracted folder containing `manifest.json`.

## Development

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/codeasyai/day-by-day.git
cd day-by-day
npm ci
npm run check
npm test
npm run build
```

The production extension is generated in `dist/`. Load that directory as an unpacked extension.

Available scripts: `npm run dev`, `npm run check`, `npm test`, `npm run build`, and `npm run package`.

## Releases

The workflow at `.github/workflows/release.yml` is triggered by pushing a version tag:

```bash
# Update package.json version and commit first
git tag v1.0.1
git push origin v1.0.1
```

GitHub Actions installs dependencies, runs TypeScript checks and tests, builds the extension, packages the `dist/` directory, and publishes a GitHub Release with generated notes and the ZIP asset. You can also start the workflow manually from the Actions tab.

## Permissions

The extension currently requests `storage`, `alarms`, `notifications`, `sidePanel`, `favicon`, and `tabs`. These support local data storage, scheduled reminders, notifications, the side panel, website favicons, and tab/window navigation. Incognito behavior also requires the user's explicit permission in Chrome's extension settings.

## 中文说明

**把周期性工作记下来，到点提醒你，并让你马上开始。**

`day by day` 是一款轻量级 Chrome 扩展，用于管理周期任务、到点提醒、常用网页、命令收藏和便签。

### 主要功能

- **周期任务：** 支持每天、每周、多提醒时间及仅工作日。
- **及时提醒：** Chrome 系统通知、工具栏角标、提醒窗口和今日完成打卡。
- **一键开工：** 从任务直接打开关联网页。
- **快速导航：** 搜索常用网页、标签过滤及可选无痕打开。
- **命令与便签：** 收藏常用命令和文本，点击即可复制，也支持拖选部分内容。
- **本地备份：** 将配置导出为 JSON，也可导入恢复。
- **隐私：** 数据保存在浏览器本地 `chrome.storage`，没有应用服务器，不会上传任务数据。
- **中英文界面：** 浏览器语言为中文时显示中文，其他语言显示英文。目前已覆盖主要导航、常用操作和主要空状态；正式发布前建议继续检查所有校验与错误提示。

### 安装

1. 前往 [GitHub Releases](https://github.com/codeasyai/day-by-day/releases) 下载最新 ZIP。
2. 解压到本地文件夹。
3. 在 Chrome 地址栏打开 `chrome://extensions`，开启「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。

### 从源码构建

```bash
git clone https://github.com/codeasyai/day-by-day.git
cd day-by-day
npm ci
npm run check
npm test
npm run build
```

构建产物位于 `dist/`。修改 `package.json` 版本号并提交后，推送对应的 `v*` 标签即可触发 GitHub Actions 自动检查、构建、打包并创建 Release。

## License

MIT. See [LICENSE](LICENSE).
