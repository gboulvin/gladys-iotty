import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { createContext } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function assertOutputsDeclared(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  for (const name of Object.keys(outputs)) {
    assert.ok(declared.includes(name), `output "${name}" is not declared, the core would drop it`);
  }
}

test('refresh_devices re-reads the account and returns the count', async () => {
  const ctx = createContext();
  const outputs = await SCENE_ACTIONS.refresh_devices(ctx.gladys, { fields: {}, fleet: ctx.fleet });
  assert.deepEqual(outputs, { devices: 3 });
  assertOutputsDeclared('refresh_devices', outputs);
});

test('stop_shutter stops the chosen shutter', async () => {
  const ctx = createContext();
  const device = ctx.gladys.externalIds('shutter', 'sh1').device;
  const outputs = await SCENE_ACTIONS.stop_shutter(ctx.gladys, {
    fields: { device },
    fleet: ctx.fleet,
  });
  assert.deepEqual(outputs, { done: true });
  assert.match(ctx.cloud.calls.at(-1).url, /sh1\/command\/stop$/);
  assertOutputsDeclared('stop_shutter', outputs);
});

test('move_shutter moves to the position and publishes it', async () => {
  const ctx = createContext();
  const device = ctx.gladys.externalIds('shutter', 'sh1').device;
  const outputs = await SCENE_ACTIONS.move_shutter(ctx.gladys, {
    fields: { device, position: 55 },
    fleet: ctx.fleet,
  });
  assert.deepEqual(outputs, { done: true });
  assert.deepEqual(JSON.parse(ctx.cloud.calls.at(-1).body), { open_percentage: 55 });
  assert.equal(ctx.gladys.fake.states.at(-1).state, 55);
  assertOutputsDeclared('move_shutter', outputs);
});

test('a shutter action aimed at a switch reports done: false, without failing', async () => {
  const ctx = createContext();
  const device = ctx.gladys.externalIds('lightswitch', 'ls1').device;
  const outputs = await SCENE_ACTIONS.stop_shutter(ctx.gladys, {
    fields: { device },
    fleet: ctx.fleet,
  });
  assert.deepEqual(outputs, { done: false });
});

test('trigger events only carry keys the trigger declares', async () => {
  const ctx = createContext();
  await ctx.fleet.syncAll();
  ctx.cloud.statuses.ls1 = { status: 'on' };
  ctx.cloud.statuses.sh1 = { status: 'opening', open_percentage: 41 };
  await ctx.fleet.syncAll();
  assert.equal(ctx.gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of ctx.gladys.fake.sceneEvents) {
    const trigger = declarationOf('scene_triggers', key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.notEqual(typeof value, 'object');
    }
    const filter = trigger.fields.find((f) => f.options && data[f.key]);
    if (filter) {
      assert.ok(
        filter.options.some((o) => o.value === data[filter.key]),
        `${key}: option`,
      );
    }
  }
});
