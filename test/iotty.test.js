import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_BASE,
  buildAuthorizeUrl,
  createIottyClient,
  exchangeCode,
  parseDevice,
  parseStatus,
} from '../src/iotty.js';
import { createContext } from './helpers.js';

test('listDevices keeps the supported devices and sends the auth headers', async () => {
  const { iotty, cloud } = createContext();
  const devices = await iotty.listDevices();
  assert.deepEqual(
    devices.map((d) => d.kind),
    ['lightswitch', 'outlet', 'shutter'],
  );
  assert.equal(devices[0].name, 'Hall (A1)');
  const [call] = cloud.calls;
  assert.equal(call.url, `${API_BASE}/api/getdevices`);
  assert.equal(call.headers.Authorization, 'Bearer tok');
  assert.equal(call.headers['Iotty-Client-Id'], 'cid');
});

test('parseDevice refuses an incomplete or unknown device', () => {
  assert.equal(parseDevice({ device_type: 'com.iotty.shutter' }), null);
  assert.equal(parseDevice(null), null);
});

test('parseStatus reads switches and shutters, and rejects the unreadable', () => {
  assert.deepEqual(parseStatus({ isShutter: false }, { Result: { status: 'on' } }), { on: true });
  const shutter = { isShutter: true };
  assert.deepEqual(parseStatus(shutter, { Result: { status: 'opening', open_percentage: 10 } }), {
    movement: 'opening',
    percentage: 10,
  });
  assert.deepEqual(parseStatus(shutter, { Result: { status: 'stationary' } }), {
    movement: 'stationary',
    percentage: null,
  });
  assert.equal(parseStatus(shutter, { Result: { status: 'weird' } }), null);
  assert.equal(parseStatus(shutter, {}), null);
});

test('a refused request throws with the HTTP status', async () => {
  const { iotty, cloud } = createContext();
  cloud.fail = 401;
  await assert.rejects(iotty.listDevices(), (err) => err.status === 401);
});

test('without a token the client asks to connect', async () => {
  const { iotty } = createContext({ access_token: undefined });
  await assert.rejects(iotty.listDevices(), /Not connected/);
});

test('an expired token is refreshed, saved, and used', async () => {
  const saved = [];
  const requests = [];
  const config = {
    client_id: 'cid',
    client_secret: 's',
    access_token: 'old',
    refresh_token: 'r1',
    expires_at: 0,
  };
  const client = createIottyClient({
    getConfig: () => config,
    saveTokens: async (tokens) => saved.push(tokens),
    fetchFn: async (url, init) => {
      requests.push({ url, init });
      if (url.includes('auth.iotty.com')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ access_token: 'new', expires_in: 100 }),
        };
      }
      return { ok: true, status: 200, json: async () => [] };
    },
  });
  await client.listDevices();
  assert.equal(saved.length, 1);
  assert.equal(saved[0].access_token, 'new');
  assert.equal(saved[0].refresh_token, 'r1', 'the old refresh token is kept');
  assert.match(requests[0].init.body, /grant_type=refresh_token/);
  assert.equal(requests[1].init.headers.Authorization, 'Bearer new');
});

test('buildAuthorizeUrl and exchangeCode follow the OAuth2 code flow', async () => {
  const url = new URL(
    buildAuthorizeUrl({ clientId: 'cid', redirectUri: 'https://g/cb', state: 's1' }),
  );
  assert.equal(url.host, 'auth.iotty.com');
  assert.equal(url.searchParams.get('state'), 's1');
  assert.equal(url.searchParams.get('client_id'), 'cid');
  const tokens = await exchangeCode(
    async (_u, init) => {
      assert.match(init.body, /grant_type=authorization_code/);
      assert.match(init.body, /code=abc/);
      return {
        ok: true,
        status: 200,
        json: async () => ({ access_token: 'a', refresh_token: 'r', expires_in: 60 }),
      };
    },
    { clientId: 'cid', clientSecret: 's', code: 'abc', redirectUri: 'https://g/cb' },
  );
  assert.equal(tokens.access_token, 'a');
  assert.ok(tokens.expires_at > Date.now());
  await assert.rejects(
    exchangeCode(async () => ({ ok: false, status: 400 }), {
      clientId: 'c',
      clientSecret: 's',
      code: 'x',
      redirectUri: 'r',
    }),
    /refused/,
  );
});
