# Contributing

Thanks for considering a contribution to **day by day**.

## Development setup

- Node.js 20 or newer
- npm

```bash
git clone https://github.com/codeasyai/day-by-day.git
cd day-by-day
npm ci
```

## Before opening a pull request

Run the complete local validation suite:

```bash
npm run validate
```

This runs TypeScript validation, unit tests, and a production Vite build.

## Pull request guidelines

- Keep pull requests focused and describe the user-visible behavior change.
- Add or update tests when changing scheduling, reminders, storage, backup, or other shared logic.
- Keep English and Simplified Chinese extension metadata in sync.
- Do not commit `node_modules/`, `dist/`, ZIP packages, local environment files, or personal data exports.
- Explain any new Chrome permission and why it is necessary.
- Preserve the existing storage key and backup format unless a migration is included. The historical `day-and-day` storage/backup identifiers are intentionally retained for backward compatibility with existing user data.

## Commit messages

Use concise messages, preferably following Conventional Commits, for example:

- `feat: add task grouping`
- `fix: handle reminders after browser restart`
- `docs: improve installation guide`
- `test: cover weekly schedule edge cases`
