# Changelog

## [1.0.0] - 2026-12-28

### Added
- First-install demo content with localized sample tasks, quick links, a command, and a getting-started note.
- Automated GitHub Release workflow that validates, builds, packages, and attaches the Chrome extension ZIP.

### Changed
- Standardize product identifiers on `day-by-day`, including the browser storage key and notification ID; existing local data is migrated safely from the previous storage key.
- Rename the backup file marker and exported filename prefix to `day-by-day`; previous `day-and-day` export files are intentionally not accepted.
- Complete the English and Simplified Chinese interface coverage and refresh the workspace interaction styles.

### Quality
- Add regression tests for localization, backup validation, first-run demo initialization, and storage-key migration.
- Upgrade build and test tooling and enforce dependency auditing in CI and release builds.

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-12-28

### Added
- Rebranded the browser extension as **day by day**.
- Added English and Simplified Chinese browser UI language selection.
- Refreshed the side panel, settings page, and reminder window styles.
- Added bilingual project documentation and automated GitHub release packaging.
