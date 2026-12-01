# Contributing

Thanks for your interest in improving Universal Clipboard. This project is a
terminal-first, self-hosted clipboard/file sync with its own wire protocol
(`ucp/2`), so a little care goes a long way.

## Getting set up

Requires **Node.js 22+**.

```sh
npm ci
npm test          # 39 integration tests (real TCP, resume, tampering, batches)
npm run doctor    # check native clipboard support on this machine
```

Run the Hub and a client in two terminals:

```sh
node src/cli.js host
node src/cli.js join <host-ip> <pin>
```

## Test guidelines

- Keep `npm test` green. Add or update a test in `test/` for any behavior change.
- Clipboard smoke tests touch the real system clipboard — run them intentionally,
  not as part of normal editing:
  ```powershell
  powershell.exe -STA -File scripts/clipboard-smoke.ps1   # Windows
  ```
  ```sh
  xvfb-run -a node scripts/clipboard-smoke.mjs            # Linux
  ```
- The Android app is built without Gradle via `android/build.ps1` (needs JDK 21 and
  the Android SDK). Android changes must keep the `ucp/2` wire contract and the
  vectors in `docs/crypto-vector.json` in sync.

## Protocol changes

`ucp/2` is a documented interoperability contract (`docs/PROTOCOL.md`) shared by the
Node and Android implementations. If you change framing, crypto, message shapes, or
limits, update **all** of: `src/`, the Android `Wire.java`, `docs/PROTOCOL.md`, and
`docs/crypto-vector.json`. A protocol bump is a breaking change for every peer and
needs a coordinated release.

## Branch and pull-request workflow

- Branch off `main` (for example `feat/...`, `fix/...`, `polish/...`).
- Do not push directly to `main`; open a pull request and let CI
  (`Desktop demo checks`, Windows + Linux) pass.
- Keep changes focused; a bug fix does not need surrounding cleanup.

## Versioning and releases

- The version lives in `package.json`. `package.json`, `package-lock.json`, and the
  Android `versionName` must match before a release (`scripts/build-release.ps1`
  enforces it).
- Use [semver](https://semver.org/). Tag releases as `v<version>` (e.g. `v0.6.0`)
  and title the GitHub release the same way. See `CHANGELOG.md` for the historical
  `v2.x`/`app` tag note.
- Build a release from the repo root:
  ```powershell
  npm run build:release
  ```
  Output lands in `releases/<version>/`. Update `CHANGELOG.md` in the same change.

## Reporting issues

For **security** issues, please follow [SECURITY.md](SECURITY.md) and report
privately rather than opening a public issue.

## License

By contributing, you agree that your contributions are licensed under the project's
[MIT License](LICENSE).
