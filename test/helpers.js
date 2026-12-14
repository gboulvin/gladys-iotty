// Shared test doubles: a fake iotty cloud (no network) and a ready fleet.
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createIottyClient } from '../src/iotty.js';
import { createFleet } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';

export const CLOUD_DEVICES = [
  {
    device_id: 'ls1',
    device_type: 'com.iotty.lightswitch',
    device_name: 'Hall',
    serial_number: 'A1',
  },
  { device_id: 'ou1', device_type: 'com.iotty.outlet', device_name: 'Plug', serial_number: 'B2' },
  { device_id: 'sh1', device_type: 'com.iotty.shutter', device_name: 'Blind', serial_number: 'C3' },
  { device_id: 'x1', device_type: 'com.iotty.unknown', device_name: 'Other', serial_number: 'D4' },
];

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

/** A fake cloud: `statuses` is editable, `calls` records every request. */
export function createFakeCloud() {
  const cloud = {
    calls: [],
    statuses: {
      ls1: { status: 'off' },
      ou1: { status: 'on' },
      sh1: { status: 'stationary', open_percentage: 40 },
    },
    fail: null,
    async fetch(url, init = {}) {
      cloud.calls.push({
        url,
        method: init.method ?? 'GET',
        headers: init.headers,
        body: init.body,
      });
      if (cloud.fail) return json({}, cloud.fail);
      if (url.endsWith('/api/getdevices')) return json(CLOUD_DEVICES);
      const status = url.match(/api\/device\/(\w+)\/getstatus$/);
      if (status) return json({ Result: cloud.statuses[status[1]] });
      if (url.includes('/command/')) return json({ Result: 'ok' });
      return json({}, 404);
    },
  };
  return cloud;
}

export function createContext(overrides = {}) {
  const gladys = createFakeGladys();
  const cloud = createFakeCloud();
  const config = normalizeConfig({
    client_id: 'cid',
    client_secret: 'secret',
    access_token: 'tok',
    refresh_token: 'ref',
    expires_at: Date.now() + 3_600_000,
    ...overrides,
  });
  const iotty = createIottyClient({
    getConfig: () => config,
    saveTokens: async () => {},
    fetchFn: cloud.fetch,
  });
  const fleet = createFleet(gladys, iotty);
  return { gladys, cloud, config, iotty, fleet };
}
