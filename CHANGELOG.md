# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The **wire protocol** is tracked separately as `ucp/2`. A protocol change is a
breaking change for all peers and is called out explicitly below.

## Versioning convention

- The single source of truth for the version is `package.json`.
- `package.json`, `package-lock.json`, and the Android `versionName` must match
  for a release; `scripts/build-release.ps1` enforces this.
- Git tags and GitHub releases use `v<version>` (for example `v0.6.0`).
- The historical tags `v2.0.0`–`v2.0.5` and `app` predate this convention (they
  referred to the "version 2" rewrite) and are kept only as history. New releases
  must not use them.

## [Unreleased]

## [0.6.1] - 2026-12-03

### Changed
- **Dedicated default ports**: TCP `47010` and UDP discovery `47011` (was `3000`/`3001`,
  which collided with common dev servers). The wire protocol stays `ucp/2` — this is a
  default change only, not a protocol bump.
- **Hybrid port fallback**: if TCP `47010` is busy, the Hub binds an OS-assigned free port
  and announces the real port via discovery/QR, so reconnect and QR pairing keep working.
  An explicit `--port` remains strict (errors if busy).
- Android `versionCode` 9, `versionName` 0.6.1; desktop `package.json`/`package-lock.json` 0.6.1.

### Notes
- Peers paired before this change should re-pair via QR; the OS firewall will prompt once on
  the new port.

## [0.6.0] - 2026-10-24

### Added
- Android **share sheet**: send text, images or files straight to the Hub from any
  app via "ส่งขึ้น Host", without copying to the clipboard first.
- Android generic clipboard content-URIs can be sent as files (one at a time, up to
  256 MiB), copied into private storage for durable resume.

### Changed
- Android `versionCode` 8, `versionName` 0.6.0.
- Removed the stale `android_demo_apk/` snapshot; a single current source remains.

## [0.5.0] - 2026-10-09

### Added
- **Local + Internet** mode: `uc host --internet` exposes the Hub over TLS/WSS via
  a Cloudflare Quick Tunnel (LAN always stays available). Remote devices join with a
  private URI/QR from `uc qr --internet`, not the group PIN.
- Received **history** (latest 5 entries), automatic file copy on workstations, and
  file **batches** (1–64 files per send).

## [0.4.0]

### Added
- QR / invitation pairing (two-minute, single-use, PIN-free invitations).
- Received history on Android with Open / Share / Save to Downloads.
- Storage budget controls (`uc history budget`) and resumable transfers.

## Earlier

- `ucp/2` replaced the original `ucp/0.1` protocol. This is a breaking change:
  all peers must be updated and re-paired; old state is not migrated automatically.

[Unreleased]: https://github.com/kivkung/universal-clipboard/commits/main
[0.6.1]: https://github.com/kivkung/universal-clipboard/releases/tag/v0.6.1
[0.6.0]: https://github.com/kivkung/universal-clipboard/releases/tag/v0.6.0
[0.5.0]: https://github.com/kivkung/universal-clipboard/releases/tag/v0.5.0
