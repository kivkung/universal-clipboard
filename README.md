# Universal Clipboard

**A self-hosted, terminal-first clipboard & file sync for your own devices.** Copy text
or an image, or send files, between Windows, Linux and Android over a LAN — or over the
Internet through an optional encrypted tunnel. No account, no cloud vendor, your own Hub.

Every payload on the wire is encrypted with **AES-256-GCM** under a per-session key, and
the whole thing runs on a documented wire protocol (**`ucp/2`**) that the Android app
implements natively — no Node or Termux on the phone.

`Version 0.6.1 · MIT · Protocol ucp/2`

> 🇹🇭 **ภาษาไทย** — คู่มือฉบับเต็มอยู่ที่ [README.th.md](README.th.md)

---

## Why this, and not KDE Connect / LocalSend / AirDrop

- **Terminal-first and scriptable**: `uc push`, `uc send-file`, `uc history` — fits into
  SSH sessions, dotfiles and automation.
- **Self-hosted Hub**: one machine is the relay; you control it. No third-party server.
- **Own protocol + real crypto**: scrypt key derivation, per-session AES-GCM, verified
  file integrity, resumable transfers.
- **Works across OSes and phones** with a single pairing model (LAN PIN or QR invitation).

It is a small-group tool, **not** a zero-trust multi-tenant service. Read
[SECURITY.md](SECURITY.md) for the honest threat model.

## Architecture

```mermaid
flowchart LR
  subgraph LAN["LAN (TCP 47010 · UDP 47011 discovery)"]
    A["Device A<br/>uc client"]
    H["Hub / Host<br/>uc host"]
    B["Device B<br/>uc client"]
    P["Android<br/>native ucp/2"]
  end
  A <-->|"UCP/2 · AES-256-GCM"| H
  B <-->|"UCP/2 · AES-256-GCM"| H
  P <-->|"UCP/2 · AES-256-GCM"| H
  R["Remote device"] -.->|"WSS"| T["Cloudflare<br/>Quick Tunnel"]
  T -.->|"loopback gateway<br/>127.0.0.1"| H
```

The Hub authenticates every device, then relays clipboard/file traffic between them
(decrypt + re-encrypt). The Hub is therefore *trusted* — see the security note below.

## Install

Requires **Node.js 22+**.

From a checkout / release tarball:

```sh
npm install -g .\releases\0.6.1\universal-clipboard-lan-0.6.1.tgz
uc setup
```

Or straight from GitHub (installs whatever is on `main` at that moment, no Git needed):

```sh
npm install -g https://github.com/kivkung/universal-clipboard/archive/refs/heads/main.tar.gz
uc setup
```

The Android peer is a ready APK with full source under [`android/`](android/README.md).

## Quickstart (LAN)

On the Hub machine:

```sh
uc host
# prints its LAN IP, a 6-digit PIN, and a pairing QR
```

On a second machine:

```sh
uc join 192.168.1.10 123456   # the IP and PIN the Host actually shows
```

Then keep the terminal open, copy text or an image on one machine, paste on the other.
Next time, `uc start` reuses saved settings. On Android, tap **Scan QR** and scan the
Host's QR, then **Join Host**.

- Hub listens on **TCP 47010** (falls back to a free port if busy) and **UDP 47011** for discovery (enter the IP manually if UDP is blocked).
- Guest Wi-Fi that isolates clients will not work.

## Internet mode (optional)

```sh
uc host --internet     # LAN + Cloudflare Quick Tunnel
uc qr --internet       # private URL/QR invitation (not the group PIN)
```

Remote devices join over `wss://` using the invitation. The `cloudflared` binary is
downloaded from the official GitHub release and its **SHA-256 is pinned**; no remote
scripts run, and the gateway binds only to `127.0.0.1`. Quick Tunnel URLs change on
restart — re-run `uc qr --internet`.

## Features

- **Two-way text/URL sync** across many devices, with echo suppression.
- **Images from the real clipboard** (screenshot / Copy image) shipped as PNG and placed
  on the receiver's clipboard.
- **File transfer** from any device (including the Hub), 1–64 files per send, with
  progress and SHA-256 verification before it lands.
- **Automatic file copy** — copy files in Explorer/File Manager and they send through the
  Hub (`uc auto-files off` to disable).
- **Resumable transfers** — reconnect mid-send from the confirmed offset; `uc resume`
  after a restart.
- **Received history** — the last 5 entries (text/image/files) with `copy` / `open` /
  `save` / `release`.
- **Device management** — pause, rename, change receive dir, revoke.
- **Multiple terminals** talk to the same running process (a local control server), so a
  second terminal never hijacks the connection.

## Common commands

```sh
uc devices
uc push "hello" --to DEVICE_ID
uc send-file ./report.pdf ./photo.png
uc send-clipboard --to DEVICE_ID
uc history                 # latest 5 received entries
uc history copy <id>
uc transfers
uc resume
uc pause / uc unpause
uc revoke DEVICE_ID        # Hub only
uc doctor                  # check native clipboard support
uc status                  # never prints the PIN
```

## Limits

Text 512 KiB · file 10 GiB · PNG 32 MiB / 16 megapixels · 1–64 files per batch ·
up to 32 unfinished transfers per profile. Chunks wait for an ACK (memory-bounded, not
bandwidth-maximising). Allow roughly 2× the file size in free space during a copy.

## Platform support

| Platform | Status |
| --- | --- |
| Windows x64 | Supported (native clipboard; text/PNG tested for real) |
| Linux x64 (glibc, X11) | Supported; verify on your distro |
| Wayland + XWayland | Works via XWayland; test paste with target apps |
| Pure Wayland (no XWayland) | Not yet supported |
| Linux ARM / musl | Out of scope for this build |
| Android 10+ | APK + source, no Node required |

Cross-machine Windows ↔ Linux and on-device Android verification are still on the
roadmap — see [docs/DEMO.md](docs/DEMO.md).

## Where data lives

- Windows: `%LOCALAPPDATA%/universal-clipboard`
- Linux: `$XDG_STATE_HOME/universal-clipboard` or `~/.local/state/universal-clipboard`

The saved state contains the PIN — keep it private. Use `--data-dir <path>` to isolate a
profile for testing.

## Development

```sh
npm ci
npm test        # 39 integration tests
npm run doctor
npm run build:release
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch/PR flow, protocol-change rules and
the versioning/release convention, and [docs/](docs/README.md) for the full documentation
index.

## Documentation

| Doc | Purpose |
| --- | --- |
| [docs/PROTOCOL.md](docs/PROTOCOL.md) | UCP/2 wire contract (shared by Node + Android) |
| [docs/HISTORY.md](docs/HISTORY.md) | History, automatic files, storage policy |
| [SECURITY.md](SECURITY.md) | Threat model and vulnerability reporting |
| [CHANGELOG.md](CHANGELOG.md) | Version history and release convention |
| [docs/USER-GUIDE-TH.md](docs/USER-GUIDE-TH.md) | Full Thai user guide |
| [android/README.md](android/README.md) | Android build & usage |

## License

[MIT](LICENSE) © 2026 kivkung
