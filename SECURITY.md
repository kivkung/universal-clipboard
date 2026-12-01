# Security Policy

Universal Clipboard moves clipboard text, images and files between your devices
over a LAN or an optional Internet tunnel. Every payload on the wire is encrypted
with AES-256-GCM under a per-session key. This document explains what the project
protects against, what it does **not** protect against, and how to report a
vulnerability.

## Supported versions

| Version | Supported |
| --- | --- |
| Latest release on `main` | ✅ Yes |
| Older tags under `releases/` | ⚠️ Best effort; upgrade first |

Reproduce the issue on the current `main` before reporting when possible.

## Threat model (honest scope)

This is a self-hosted, small-group tool. It is **not** a zero-trust, multi-tenant
messaging service. What it does and does not guarantee:

**Guaranteed**
- Transport encryption: each frame is AES-256-GCM with a fresh 12-byte IV and a
  16-byte auth tag; tampering, replaying across sessions, or decrypting on the
  wire fails authentication.
- Key derivation: `K = scrypt(PIN-or-invitation-secret, salt, N=16384, r=8, p=1)`,
  then a per-connection session key `S = HMAC(K, "session:" + nonce)`.
- Authentication: a device proves knowledge of `K` with an HMAC over the Hub
  nonce; the Hub proves itself back. The raw PIN is never sent.
- Integrity of received files: the receiver verifies the full SHA-256 and file
  size before publishing, and never overwrites existing files.
- QR/invitation pairing: a two-minute, single-use invitation carries a 32-byte
  secret and does **not** embed the group PIN.

**Not guaranteed / known limitations**
- **The Hub is trusted.** It relays by decrypting and re-encrypting, so a
  compromised or malicious Hub can read clipboard text and files in transit.
  There is currently **no end-to-end encryption** between endpoints.
- **A 6-digit group PIN is guessable offline** from captured proofs. It is
  acceptable on a trusted LAN demo; for Internet use, prefer invitation/QR pairing
  and treat the PIN path as low-strength.
- **No forward secrecy.** The long-lived `K` is persisted per device; a later key
  compromise can decrypt that device's past captured sessions.
- **Revoke blocks a known device ID only.** Anyone who still knows the group PIN
  can join under a new ID.
- **Discovery (UDP) is unauthenticated.** It only reveals a Hub's name/port; real
  trust is established during authenticated pairing.
- The local control server binds to `127.0.0.1` with a per-run bearer token and
  rejects requests carrying an `Origin` header — it is not an Internet service and
  must not be port-forwarded.
- The Internet mode uses a Cloudflare Quick Tunnel. The `cloudflared` binary is
  fetched from the official GitHub release and its SHA-256 is pinned; no remote
  scripts are executed. Quick Tunnel URLs change on restart.

## Reporting a vulnerability

Please report security issues **privately**, not in a public issue:

- Open a [private security advisory](https://github.com/kivkung/universal-clipboard/security/advisories/new), or
- Email the maintainer (address on the GitHub profile).

Include: version/commit, platform, a description, and steps or a PoC. Avoid
posting details publicly until a fix is available. This is a personal,
best-effort project, so there is no formal SLA — but you will get a response and
credit if you want it.
