<div align="center">

# day by day

**A calmer way to stay on top of everyday work.**

Manage recurring tasks, quick links, reusable commands, and notes — right from your browser sidebar.

[简体中文](#简体中文) · [English](#english)

</div>

---

## English

`day by day` is a lightweight Chrome extension that brings everyday work into one focused place. Keep recurring work visible, check off what is done, and jump to the websites and commands you use most.

### Features

- **First-run demo** — new installations start with clearly marked sample tasks, links, a command, and a note. Existing data is preserved and migrated to the current storage key; extension updates never reseed the demo.
- **Recurring tasks** — create daily or weekly tasks with one or more reminder times.
- **Today view** — see what is due, check off individual time slots, and review completed work.
- **Quick links** — organize frequently used websites with tags and search.
- **Saved commands** — keep reusable terminal commands and copy them in one click.
- **Notes** — store snippets and copy their contents when needed.
- **Incognito shortcuts** — open selected links in an incognito window (after enabling incognito access in Chrome).
- **Backup and restore** — export and import your tasks, links, commands, and notes as `day-by-day` JSON backup files.
- **Browser sidebar** — access your workspace without leaving the current tab.

### Language

The interface detects the browser UI language locally at startup:

- Chinese browser languages (`zh-*`) use Simplified Chinese.
- All other languages use English.

The extension does not send language or personal data to a server.

### Install

**From a GitHub Release**

1. Download `day-by-day-chrome.zip` from the latest [Releases](https://github.com/codeasyai/day-by-day/releases).
2. Unzip it into a folder on your computer.
3. Open `chrome://extensions` in Chrome or a Chromium-based browser.
4. Enable **Developer mode**.
5. Select **Load unpacked** and choose the unzipped folder (the folder containing `manifest.json`).

**From source**

```bash
git clone https://github.com/codeasyai/day-by-day.git
cd day-by-day
npm ci
npm run build
```

Then load the generated `dist/` folder using the Chrome steps above.

### Development

Requirements: Node.js 20+ and npm.

```bash
npm ci
npm run dev       # Vite development server
npm run typecheck # TypeScript validation
npm test          # Unit tests
npm run build     # Production extension in dist/
npm run validate  # Typecheck + tests + production build
npm run package   # Build and create day-by-day-chrome.zip
```

### Releasing

Releases are built and published automatically by GitHub Actions when a version tag is pushed.

1. Update `CHANGELOG.md` and `package.json` version (keep `public/manifest.json` in sync for local builds).
2. Commit the change to `main`.
3. Create and push a version tag, for example:

   ```bash
   git tag v0.2.1
   git push origin v0.2.1
   ```

4. The release workflow checks that the tag matches the package version, installs dependencies, runs type checking and tests, builds the extension, packages the contents of `dist/`, and publishes a GitHub Release with `day-by-day-chrome.zip` attached.

See [CHANGELOG.md](CHANGELOG.md) for release history and [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow.

### Permissions

| Permission | Why it is used |
| --- | --- |
| `storage` | Save tasks, links, commands, notes, and completion records locally. |
| `alarms` | Check reminder schedules in the background. |
| `notifications` | Notify you when a task is due. |
| `sidePanel` | Show the workspace in Chrome's side panel. |
| `favicon` | Display website icons in quick links. |
| `tabs` | Open linked websites and focus existing tabs. |

### Privacy

Workspace data is stored in Chrome's local extension storage. The extension does not require an account, does not include analytics, and does not transmit task content to a remote service. Exported backup files are created only when you request an export. Incognito shortcuts require the user to enable **Allow in Incognito** in Chrome's extension settings.

### Project structure

```text
.
├── .github/workflows/  # CI and release automation
├── public/
│   ├── _locales/       # Extension name and description translations
│   ├── icons/
│   └── manifest.json
├── src/
│   ├── background/     # Reminder scheduling and notifications
│   ├── options/        # Settings and data management
│   ├── panel/          # Due-task notification window
│   ├── shared/         # Data model, storage, scheduling, localization, tests
│   └── sidepanel/      # Main workspace and navigation
├── tools/              # Icon and release packaging helpers
├── options.html
├── panel.html
└── sidepanel.html
```

### Contributing

Bug reports and focused pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm run validate` before submitting a change. For changes to permissions or data handling, explain the user impact in the pull request.

### License

This project is licensed under the [MIT License](LICENSE).

---

## 简体中文

`day by day` 是一个轻量的 Chrome 浏览器日常工作台。把周期任务、常用网页、命令和便签集中在侧边栏中，减少在不同工具之间切换的成本。

### 功能

- **首次安装示例**：新安装自动提供带有示例标识的任务、网页、命令和便签；已有数据会安全迁移到新的存储标识；扩展更新不会重新写入示例数据。
- **周期任务**：支持每天、每周任务，可设置多个提醒时间。
- **今日视图**：查看待办事项，按时间点打卡，并查看已完成任务。
- **常用网页**：通过标签和搜索管理常用网址。
- **命令收藏**：保存可重复使用的命令，一键复制。
- **便签**：保存常用文本片段，需要时快速复制。
- **无痕快捷打开**：指定网页可在无痕窗口中打开（需在 Chrome 扩展设置中允许无痕模式）。
- **数据备份与恢复**：将任务、网页、命令和便签导出为 `day-by-day` JSON 文件，也可以从备份导入。
- **浏览器侧边栏**：无需离开当前网页即可使用工作台。

### 语言

插件启动时会在本地检测浏览器界面语言：

- 浏览器语言为中文（`zh-*`）时，默认使用简体中文。
- 其他语言默认使用英文。

语言检测在本地完成，不会向服务器发送语言或个人数据。

### 安装

**通过 GitHub Release 安装**

1. 在 [Releases](https://github.com/codeasyai/day-by-day/releases) 页面下载最新版本的 `day-by-day-chrome.zip`。
2. 将 ZIP 解压到电脑上的一个文件夹。
3. 在 Chrome 地址栏打开 `chrome://extensions`。
4. 开启右上角的**开发者模式**。
5. 点击**加载已解压的扩展程序**，选择解压后的文件夹（其中应包含 `manifest.json`）。

**从源码构建**

```bash
git clone https://github.com/codeasyai/day-by-day.git
cd day-by-day
npm ci
npm run build
```

构建完成后，在 Chrome 扩展管理页加载 `dist/` 文件夹即可。

### 本地开发

环境要求：Node.js 20+、npm。

```bash
npm ci
npm run dev        # Vite 开发服务器
npm run typecheck  # TypeScript 类型检查
npm test           # 单元测试
npm run build      # 构建扩展到 dist/
npm run validate   # 类型检查 + 测试 + 生产构建
npm run package    # 构建并生成 day-by-day-chrome.zip
```

### 发布版本

推送版本标签后，GitHub Actions 会自动执行发布流程。

1. 更新 `CHANGELOG.md` 和 `package.json` 中的版本号（本地构建时也请同步更新 `public/manifest.json`）。
2. 将修改提交到 `main`。
3. 创建并推送版本标签，例如：

   ```bash
   git tag v0.2.1
   git push origin v0.2.1
   ```

4. 发布工作流会检查标签与 package 版本是否一致，安装依赖、执行类型检查和测试、构建插件、打包 `dist/`，最后创建 GitHub Release 并附上 `day-by-day-chrome.zip`。

请参阅 [CHANGELOG.md](CHANGELOG.md) 了解版本变化，并阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 了解开发流程。

### 权限说明

| 权限 | 用途 |
| --- | --- |
| `storage` | 在本地保存任务、网页、命令、便签和打卡记录。 |
| `alarms` | 在后台检查提醒时间。 |
| `notifications` | 任务到期时发送通知。 |
| `sidePanel` | 在 Chrome 侧边栏中展示工作台。 |
| `favicon` | 显示常用网页的网站图标。 |
| `tabs` | 打开关联网页或切换到已打开的标签页。 |

### 隐私说明

工作台数据保存在 Chrome 本地扩展存储中。插件无需注册账号，不包含分析统计功能，也不会将任务内容发送到远程服务。只有在用户主动导出时才会生成备份文件。无痕快捷打开需要在 Chrome 扩展设置中主动开启「允许在无痕模式下使用」。

### 许可证

本项目采用 [MIT License](LICENSE) 开源许可证。
