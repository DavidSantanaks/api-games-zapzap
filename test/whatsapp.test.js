import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { WhatsAppClient } from '../src/whatsapp.js';

async function fixture(t, overrides = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'resenha-whatsapp-'));
  const sockets = [];
  const calls = { sends: [], saves: 0, logouts: 0, ends: 0 };
  const deps = {
    pino: () => ({ level: 'silent' }),
    makeCacheableSignalKeyStore: keys => keys,
    Browsers: { ubuntu: name => ['Ubuntu', name, '1.0'] },
    DisconnectReason: { loggedOut: 401, badSession: 500, connectionReplaced: 440, multideviceMismatch: 411, forbidden: 403, restartRequired: 515 },
    qrcode: { toDataURL: async qr => `data:image/png;base64,${qr}` },
    useMultiFileAuthState: async () => ({
      state: { creds: {}, keys: {} },
      saveCreds: async () => { calls.saves++; },
    }),
    makeWASocket: config => {
      const sock = {
        config,
        ev: new EventEmitter(),
        user: { id: '5511999999999:1@s.whatsapp.net' },
        end: () => { calls.ends++; },
        logout: async () => { calls.logouts++; },
        groupFetchAllParticipating: async () => ({
          b: { id: '123-456@g.us', subject: 'Zoeira' },
          a: { id: '789@g.us', subject: 'Amigos' },
          c: { id: '123@s.whatsapp.net', subject: 'Contato' },
        }),
        sendMessage: async (...args) => {
          calls.sends.push(args);
          return { key: { id: args[2].messageId || 'generated-id' }, message: { conversation: args[1].text } };
        },
      };
      sockets.push(sock);
      return sock;
    },
    ...overrides,
  };
  const client = new WhatsAppClient({ authDir: join(dir, 'session'), dependencies: deps });
  t.after(async () => {
    await client.close();
    await rm(dir, { recursive: true, force: true });
  });
  return { client, sockets, calls, dir };
}

test('start is idempotent and ignores a QR that finishes after connection opens', async t => {
  let resolveQr;
  const { client, sockets } = await fixture(t, {
    qrcode: { toDataURL: () => new Promise(resolve => { resolveQr = resolve; }) },
  });
  await Promise.all([client.start(), client.start()]);
  assert.equal(sockets.length, 1);
  sockets[0].ev.emit('connection.update', { qr: 'private-pairing-value' });
  sockets[0].ev.emit('connection.update', { connection: 'open' });
  resolveQr('data:image/png;base64,qr');
  await Promise.resolve();
  assert.deepEqual(client.status(), { state: 'connected', qrDataUrl: null, phone: '5511999999999', error: null });
  assert.equal(sockets[0].config.syncFullHistory, false);
  assert.equal(sockets[0].ev.listenerCount('messages.upsert'), 0);
});

test('only group destinations can send and the persisted message ID reaches Baileys', async t => {
  const { client, sockets, calls } = await fixture(t);
  await client.start();
  await assert.rejects(client.groups(), /Conecte o WhatsApp/);
  sockets[0].ev.emit('connection.update', { connection: 'open' });
  assert.deepEqual(await client.groups(), [
    { id: '789@g.us', name: 'Amigos' }, { id: '123-456@g.us', name: 'Zoeira' },
  ]);
  await assert.rejects(client.send('5511999999999@s.whatsapp.net', 'Sem envio'), /grupo/);
  assert.equal(calls.sends.length, 0);
  const result = await client.send('789@g.us', 'Jogo: LOL', { messageId: 'MATCH_12345678' });
  assert.deepEqual(result, { messageId: 'MATCH_12345678' });
  assert.deepEqual(calls.sends[0], ['789@g.us', { text: 'Jogo: LOL' }, { messageId: 'MATCH_12345678' }]);
  assert.deepEqual(await sockets[0].config.getMessage({ remoteJid: '789@g.us', id: 'MATCH_12345678' }), { conversation: 'Jogo: LOL' });
});

test('shutdown persists credentials and session; explicit disconnect clears auth', async t => {
  const { client, sockets, calls, dir } = await fixture(t);
  await client.start();
  await writeFile(join(dir, 'session', 'creds.json'), 'saved-session');
  sockets[0].ev.emit('creds.update', {});
  await client.close();
  assert.equal(calls.saves, 1);
  assert.equal(calls.logouts, 0);
  assert.equal(await readFile(join(dir, 'session', 'creds.json'), 'utf8'), 'saved-session');
  assert.equal(sockets[0].ev.listenerCount('connection.update'), 0);
  await client.start();
  await client.disconnect();
  assert.equal(calls.logouts, 1);
  await assert.rejects(readFile(join(dir, 'session', 'creds.json')), { code: 'ENOENT' });
});

test('logout does not reconnect and close cancels a scheduled restart', async t => {
  const { client, sockets } = await fixture(t);
  await client.start();
  sockets[0].ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 401 } } } });
  assert.equal(client.status().state, 'disconnected');
  assert.equal(client.reconnectTimer, null);
  await client.start();
  sockets[1].ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 515 } } } });
  assert.ok(client.reconnectTimer);
  await client.close();
  assert.equal(client.reconnectTimer, null);
  assert.equal(client.status().state, 'disconnected');
});

test('the current WhatsApp Web version is used, keeping the last known one when the lookup fails', async t => {
  let fail = false;
  const { client, sockets } = await fixture(t, {
    fetchLatestWaWebVersion: async () => { if (fail) throw new Error('offline'); return { version: [2, 3000, 999], isLatest: true }; },
  });
  await client.start();
  assert.deepEqual(sockets[0].config.version, [2, 3000, 999]);
  await client.close();
  fail = true;
  await client.start();
  assert.deepEqual(sockets[1].config.version, [2, 3000, 999]);
});

test('without a version lookup result the library default is kept', async t => {
  const { client, sockets } = await fixture(t, { fetchLatestWaWebVersion: async () => ({ version: [2, 3000, 1], isLatest: false }) });
  await client.start();
  assert.equal('version' in sockets[0].config, false);
});

test('a session ended by WhatsApp is erased so the next connect shows a new QR; other errors keep it', async t => {
  const { client, sockets, dir } = await fixture(t);
  const creds = join(dir, 'session', 'creds.json');
  await client.start();
  await writeFile(creds, 'sessao');
  sockets[0].ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 440 } } } });
  await client.start();
  assert.equal(await readFile(creds, 'utf8'), 'sessao', 'conexão substituída não apaga a sessão');
  sockets[1].ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: { output: { statusCode: 401 } } } });
  assert.match(client.status().error, /novo QR Code/);
  await client.start();
  await assert.rejects(readFile(creds), { code: 'ENOENT' });
  sockets[2].ev.emit('connection.update', { qr: 'novo' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(client.status().state, 'qr');
});

test('a transient 500 stream error reconnects; only repeated 500s without an open stop it, and every drop is recorded', async t => {
  const logs = [];
  const { client, sockets } = await fixture(t);
  client.logger = { warn: (data, message) => logs.push([message, data]), info: message => logs.push([message]) };
  await client.start();
  const drop = (index, code, message = 'Stream Errored (unknown)') => sockets[index].ev.emit('connection.update', {
    connection: 'close', lastDisconnect: { error: { message, output: { statusCode: code } } },
  });
  drop(0, 500);
  assert.equal(client.status().state, 'connecting', 'um 500 isolado reconecta');
  assert.ok(client.reconnectTimer);
  await client.close();
  await client.start();
  sockets[1].ev.emit('connection.update', { connection: 'open' });
  drop(1, 500);
  await client.close();
  await client.start();
  drop(2, 500);
  await client.close();
  await client.start();
  drop(3, 500);
  assert.equal(client.status().state, 'disconnected', 'três 500 seguidos sem conexão aberta param');
  assert.match(client.status().error, /Apague a sessão/);
  assert.deepEqual(client.history().map(event => [event.type, event.code]), [['close', 500], ['open', null], ['close', 500], ['close', 500], ['close', 500]]);
  assert.equal(client.history()[0].reason, 'Stream Errored (unknown)');
  assert.deepEqual(logs[0], ['WhatsApp desconectou', { code: 500, reason: 'Stream Errored (unknown)' }]);
  await client.start();
  drop(4, 440, 'Stream Errored (conflict)');
  assert.match(client.status().error, /Outra conexão assumiu/);
  assert.equal(client.reconnectTimer, null);
});

test('close while initialization is pending cannot create a late socket', async t => {
  let finishAuth;
  const { client, sockets } = await fixture(t, {
    useMultiFileAuthState: () => new Promise(resolve => { finishAuth = resolve; }),
  });
  const starting = client.start();
  // mkdir completes asynchronously; wait until the fake auth loader has started.
  while (!finishAuth) await new Promise(resolve => setImmediate(resolve));
  const stopping = client.close();
  finishAuth({ state: { creds: {}, keys: {} }, saveCreds: async () => {} });
  await Promise.all([starting, stopping]);
  assert.equal(sockets.length, 0);
  assert.equal(client.status().state, 'disconnected');
});
