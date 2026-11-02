// Logs in to Vault with AppRole, loads secret/backend into the environment,
// then runs the given command. Without VAULT_ADDR it just runs the command,
// so local dev outside Docker keeps working with plain env vars.
//
//   node scripts/with-vault.mjs <command...>
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const { VAULT_ADDR, VAULT_APPROLE_DIR = '/vault/approle' } = process.env;

async function vault(path, init) {
  const res = await fetch(`${VAULT_ADDR}/v1/${path}`, init);
  if (!res.ok) throw new Error(`vault ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

if (VAULT_ADDR) {
  const read = (name) => readFileSync(`${VAULT_APPROLE_DIR}/${name}`, 'utf8').trim();
  const login = await vault('auth/approle/login', {
    method: 'POST',
    body: JSON.stringify({ role_id: read('role_id'), secret_id: read('secret_id') }),
  });
  const secret = await vault('secret/data/backend', {
    headers: { 'X-Vault-Token': login.auth.client_token },
  });
  const empty = [];
  for (const [key, value] of Object.entries(secret.data.data)) {
    if (value !== '') process.env[key] = value;
    else empty.push(key);
  }
  console.log(`Loaded ${Object.keys(secret.data.data).length} secrets from Vault`
    + (empty.length ? ` (empty: ${empty.join(', ')})` : ''));
}

const [cmd, ...args] = process.argv.slice(2);
const child = spawn(cmd, args, { stdio: 'inherit', env: process.env });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code, signal) => process.exit(signal ? 1 : code ?? 0));
