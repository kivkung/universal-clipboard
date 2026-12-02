#!/usr/bin/env node
import path from 'node:path';
import os from 'node:os';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { dataDirectory, deviceId, loadState, saveState } from './state.js';
import { discover } from './client.js';
import { startService, control } from './service.js';
import { clipboardDoctor, readClipboard } from './clipboard.js';
import { inviteUri, parseInvite } from './pairing.js';
import { TCP_PORT } from './config.js';
import QRCode from 'qrcode';
import { internetOrigin } from './internet.js';

const usage = [
'Universal Clipboard LAN',
'  uc setup                       Guided first-time setup',
'  uc start                       Start sync using saved settings',
'  uc host --internet             LAN + Cloudflare HTTPS/WSS session',
'  uc host --local-only           LAN only; stop publishing Internet endpoint',
'  uc join <https-url>            Update a saved paired Host address',
'  uc qr --internet               Private URL invite / CLI command / QR',
'  uc host [--port ' + TCP_PORT + ']      Create a Hub (auto free port if busy), start sync, show QR',
'  uc join <ip> <pin> [--port ' + TCP_PORT + '] Pair and start sync',
'  uc discover                    Find Hubs on this LAN',
'  uc doctor                      Check native clipboard support',
'  uc status                      Show status (never prints PIN)',
'  uc devices                     List connected recipients',
'  uc qr [--address IP]            One-use Android/Desktop invite (2 minutes)',
'  uc join "uvc://join?..."         Join using an invitation',
'  uc send-clipboard [--to ID]     Send copied files explicitly',
'  uc history [list|usage]        Latest five received entries / storage use',
'  uc history copy|open <id>      Copy again or open a received entry',
'  uc history save <id> <dir>     Export permanently without overwrite',
'  uc history release <id>        Release opened entry after closing its files',
'  uc history budget <MiB>        Configure history/partial storage budget',
'  uc auto-files on|off          Automatically send copied regular files',
'  uc push [text] [--to ID]        Send text (clipboard if omitted)',
'  uc send-file <paths...> [--to ID|all]',
'  uc transfers                   Show unfinished outgoing transfers',
'  uc resume                      Resume files from confirmed offsets',
'  uc cancel <transferId>         Remove an inactive unfinished transfer',
'  uc pause / uc unpause          Pause/resume clipboard sync',
'  uc rename <name>               Change device name',
'  uc receive-dir <path>          Choose where received files are saved',
'  uc revoke <deviceId>           Revoke a device (Hub)',
'  --data-dir <path>              Separate profile (testing/portable use)',
'Node.js 22+; keep the start/host/join terminal open.'
].join('\n');
async function showPairingQr(invite) {
  console.log('Scan in the Android app → Scan QR. Valid for 2 minutes / one device.');
  console.log('Host: ' + (invite.url || invite.host + ':' + invite.port));
  console.log('Workstation: uc join "' + inviteUri(invite) + '"');
  console.log(await QRCode.toString(inviteUri(invite), { type: 'terminal', small: true, errorCorrectionLevel: 'M' }));
  console.log('Treat this QR as a private invitation. Run uc qr to generate a new one if expired.');
}
async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { to: { type: 'string' }, address: { type: 'string' }, port: { type: 'string', default: String(TCP_PORT) }, 'data-dir': { type: 'string' }, help: { type: 'boolean' }, internet: { type: 'boolean' }, 'local-only': { type: 'boolean' } } });
  if (values['data-dir']) process.env.UC_DATA_DIR = path.resolve(values['data-dir']);
  let [cmd, ...args] = positionals;
  if (values.help || cmd === 'help') { console.log(usage); return; }
  if (values.internet && values['local-only']) throw new Error('Choose --internet or --local-only');
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Port must be 1-65535');
  const dir = dataDirectory();
  if (!cmd) cmd = process.stdin.isTTY ? 'setup' : 'help';
  if (cmd === 'help') { console.log(usage); return; }
  if (cmd === 'doctor') { const result = await clipboardDoctor(); console.log(JSON.stringify(result, null, 2)); if (!result.ok) process.exitCode = 1; return; }
  if (cmd === 'discover') { console.table(await discover()); return; }
  if (['setup', 'host', 'join'].includes(cmd)) {
    let active = false;
    try { await control('status'); active = true; } catch {}
    if (active) throw new Error('Stop the running service with Ctrl+C before changing its pairing.');
    deviceId(dir);
    const state = loadState(dir);
    state.name ||= os.hostname();
    state.receiveDir ||= path.join(os.homedir(), 'Downloads', 'Universal Clipboard');
    if (cmd === 'setup') {
      if (!process.stdin.isTTY) throw new Error('Use uc host or uc join <ip> <pin> in a non-interactive terminal');
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      try {
        state.name = (await rl.question('Device name [' + state.name + ']: ')).trim() || state.name;
        const role = (await rl.question('Create a group (h) or join one (j)? [h]: ')).trim().toLowerCase() || 'h';
        if (!['h', 'j'].includes(role)) throw new Error('Choose h or j');
        if (role === 'h') { state.role = 'hub'; state.port = port; state.internet = (await rl.question('Connection: local only (l) or local + Internet (i)? [l]: ')).trim().toLowerCase() === 'i'; }
        else {
          const hubs = await discover();
          if (hubs.length) console.table(hubs.map((h, index) => ({ number: index + 1, name: h.name, address: h.address, port: h.port })));
          const answer = (await rl.question('Hub number or IP address: ')).trim();
          const selected = hubs[Number(answer) - 1];
          const pin = (await rl.question('6-digit PIN shown on the Hub: ')).trim();
          if (!/^\d{6}$/.test(pin)) throw new Error('PIN must contain 6 digits');
          state.role = 'client'; state.hub = { host: selected?.address || answer, port: selected?.port || port }; state.pin = pin; delete state.pairing;
        }
      } finally { rl.close(); }
    } else if (cmd === 'host') { state.role = 'hub'; state.port = port; state.internet = !!values.internet; }
    else {
      const [host, second, third] = args;
      if (host?.startsWith('uvc:')) {
        const invite = parseInvite(host); state.role = 'client'; state.hub = invite.url ? { url: invite.url } : { host: invite.host, port: invite.port }; state.pairing = { id: invite.id, secret: invite.secret, hubId: invite.hubId }; delete state.pin;
      } else if (host?.startsWith('https:') || host?.startsWith('wss:')) {
        if (!state.pairing?.secret || !state.pairing?.hubId || state.pairing?.id || second) throw new Error('New Internet devices need a private invitation: uc join "uvc://join?..."');
        state.role = 'client'; state.hub = { url: internetOrigin(host) };
      } else {
      const pin = third || second;
      const actualPort = third ? Number(second) : port;
      if (!host || !/^\d{6}$/.test(pin || '') || !Number.isInteger(actualPort) || actualPort < 1 || actualPort > 65535) throw new Error('Use uc join <ip> <6-digit-pin> [--port <Hub TCP port>]');
      state.role = 'client'; state.hub = { host, port: actualPort }; state.pin = pin; delete state.pairing;
      }
    }
    saveState(state, dir); cmd = 'start';
  }
  if (cmd === 'start' || cmd === 'watch') {
    if (values.internet || values['local-only']) { const settings = loadState(dir); if (settings.role !== 'hub') throw new Error('Internet/local-only flags are Host options'); settings.internet = !!values.internet; saveState(settings, dir); }
    const service = await startService({ dir });
    const stop = async () => { await service.close(); process.exit(0); };
    process.once('SIGINT', stop); process.once('SIGTERM', stop);
    if (service.hub) {
      try { await showPairingQr(await service.command('qr', [values.address, false]));
        await service.internetReady;
        const status = await service.command('status', []);
        if (status.internet?.url) await showPairingQr(await service.command('qr', [undefined, true]));
      }
      catch (error) { console.error('Pairing QR unavailable: ' + error.message + '. Run uc qr --address <Host LAN IP> when ready.'); }
    }
    return;
  }
  if (cmd === 'status') {
    try { console.log(JSON.stringify(await control('status'), null, 2)); }
    catch { const state = loadState(dir); console.log(JSON.stringify({ running: false, role: state.role || 'unconfigured', name: state.name, dataDir: dir }, null, 2)); }
    return;
  }
  let result;
  if (cmd === 'qr') {
    const invite = await control('qr', [values.address, !!values.internet]);
    await showPairingQr(invite);
    return;
  }
  if (cmd === 'push') {
    const text = args.length ? args.join(' ') : (await readClipboard())?.text;
    if (typeof text !== 'string') throw new Error('Clipboard does not contain text');
    result = await control(cmd, [text, values.to]);
  } else if (cmd === 'send-file') {
    if (!args.length) throw new Error('Specify one or more file paths');
    result = await control(cmd, [args.map(x => path.resolve(x)), values.to]);
  } else if (cmd === 'send-clipboard') {
    result = await control(cmd, [values.to]);
  } else if (cmd === 'history') {
    if (args[0] === 'save' && args[2]) args[2] = path.resolve(args[2]);
    result = await control('history', args);
    if (!args.length || args[0] === 'list') {
      console.table(result.map(entry => ({ id: entry.id, type: entry.kind, files: entry.payloads.map(item => item.name).join(', '), bytes: entry.size, received: entry.timestamp, sender: entry.sender?.name || entry.sender?.id || '' })));
      return;
    }
  } else if (['devices', 'transfers', 'resume', 'pause', 'unpause', 'auto-files', 'revoke', 'rename', 'receive-dir', 'cancel'].includes(cmd)) {
    if (['revoke', 'rename', 'receive-dir', 'cancel'].includes(cmd) && !args.length) throw new Error('Missing argument');
    if (cmd === 'receive-dir') args[0] = path.resolve(args[0]);
    result = await control(cmd, args);
  } else throw new Error('Unknown command. Use uc --help');
  console.log(JSON.stringify(result, null, 2));
  const failed = value => value && typeof value === 'object' && (value.error || value.clipboardError || Object.values(value).some(failed));
  if (failed(result)) process.exitCode = 1;
}
main().catch(error => { console.error('Error: ' + error.message); process.exitCode = 1; });
