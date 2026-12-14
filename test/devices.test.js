import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { createContext } from './helpers.js';

async function discovered(ctx) {
  return buildDiscoveredDevices(ctx.gladys, await ctx.iotty.listDevices());
}

test('one discovered device per supported iotty device, with stable external ids', async () => {
  const ctx = createContext();
  const devices = await discovered(ctx);
  assert.equal(devices.length, 3);
  assert.deepEqual(
    devices.map((d) => d.external_id),
    [
      ctx.gladys.externalIds('lightswitch', 'ls1').device,
      ctx.gladys.externalIds('outlet', 'ou1').device,
      ctx.gladys.externalIds('shutter', 'sh1').device,
    ],
  );
});

test('Gladys accepts the discovery payload', async () => {
  const ctx = createContext();
  await ctx.gladys.publishDiscoveredDevices(await discovered(ctx));
  assert.equal(ctx.gladys.fake.discoveredDevices.length, 3);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  for (const device of await discovered(createContext())) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(feature.name, `${where}: name`);
      assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean');
      assert.equal(typeof feature.has_feedback, 'boolean');
    }
    assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  }
});

test('syncAll publishes every status', async () => {
  const ctx = createContext();
  assert.equal(await ctx.fleet.syncAll(), 3);
  const published = Object.fromEntries(
    ctx.gladys.fake.states.map((s) => [
      s.device_feature_external_id.split(':').slice(-2).join(':'),
      s.state,
    ]),
  );
  assert.equal(published['ls1:on-off'], 0);
  assert.equal(published['ou1:on-off'], 1);
  assert.equal(published['sh1:position'], 40);
});

test('onSetValue turns a switch on and confirms the state', async () => {
  const ctx = createContext();
  const [device] = await discovered(ctx);
  await ctx.fleet.setValue({ external_id: device.external_id }, device.features[0], 1);
  const command = ctx.cloud.calls.at(-1);
  assert.equal(command.method, 'POST');
  assert.match(command.url, /api\/device\/ls1\/command\/turnon$/);
  assert.equal(ctx.gladys.fake.states.at(-1).state, 1);
});

test('shutter commands: open, close, stop, and move to a position', async () => {
  const ctx = createContext();
  const shutter = (await discovered(ctx))[2];
  const [stateFeature, positionFeature] = shutter.features;
  const external = { external_id: shutter.external_id };
  const sent = async (feature, value) => {
    await ctx.fleet.setValue(external, feature, value);
    return ctx.cloud.calls.at(-1);
  };
  assert.match((await sent(stateFeature, 1)).url, /command\/open$/);
  assert.match((await sent(stateFeature, -1)).url, /command\/close$/);
  assert.match((await sent(stateFeature, 0)).url, /command\/stop$/);
  const move = await sent(positionFeature, 130);
  assert.match(move.url, /command\/moveto$/);
  assert.deepEqual(JSON.parse(move.body), { open_percentage: 100 }, 'clamped to 100');
  assert.equal(ctx.gladys.fake.states.at(-1).state, 100);
  await assert.rejects(ctx.fleet.setValue(external, stateFeature, 7), /Unknown shutter state/);
});

test('a command on an unknown device fails', async () => {
  const ctx = createContext();
  await assert.rejects(
    ctx.fleet.setValue({ external_id: 'ext:test-integration:nothing' }, {}, 1),
    /Unknown iotty device/,
  );
});

test('the poller reads a device at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const ctx = createContext({ poll_frequency: 300 });
  const device = { external_id: ctx.gladys.externalIds('lightswitch', 'ls1').device };
  assert.equal(await ctx.fleet.poll(device, ctx.config), true);
  t.mock.timers.tick(60_000);
  assert.equal(await ctx.fleet.poll(device, ctx.config), false, 'not due yet');
  t.mock.timers.tick(250_000);
  assert.equal(await ctx.fleet.poll(device, ctx.config), true, 'due, within the tolerance');
});

test('the poller ignores a device missing from the account', async () => {
  const ctx = createContext();
  assert.equal(await ctx.fleet.poll({ external_id: 'ext:test-integration:x' }, ctx.config), false);
});

test('the first reading fires nothing, a change fires one event', async () => {
  const ctx = createContext();
  await ctx.fleet.syncAll();
  assert.equal(ctx.gladys.fake.sceneEvents.length, 0);

  ctx.cloud.statuses.ls1 = { status: 'on' };
  ctx.cloud.statuses.sh1 = { status: 'closing', open_percentage: 30 };
  await ctx.fleet.syncAll();
  const events = ctx.gladys.fake.sceneEvents;
  assert.deepEqual(
    events.map((e) => e.key),
    ['switch_changed', 'shutter_moved'],
  );
  assert.equal(events[0].data.state, 'on');
  assert.deepEqual(events[1].data, {
    device: ctx.gladys.externalIds('shutter', 'sh1').device,
    movement: 'closing',
    position: 30,
  });

  await ctx.fleet.syncAll();
  assert.equal(ctx.gladys.fake.sceneEvents.length, 2, 'no change, no event');
});

test('a change asked through Gladys does not fire a switch event', async () => {
  const ctx = createContext();
  await ctx.fleet.syncAll();
  const [device] = await discovered(ctx);
  await ctx.fleet.setValue({ external_id: device.external_id }, device.features[0], 1);
  ctx.cloud.statuses.ls1 = { status: 'on' };
  await ctx.fleet.syncAll();
  assert.equal(ctx.gladys.fake.sceneEvents.length, 0);
});
