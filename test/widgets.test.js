import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { IOTTY_OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { createContext } from './helpers.js';

const widget = WIDGETS[IOTTY_OVERVIEW_WIDGET];
const get = (ctx) =>
  widget.get(ctx.gladys, { settings: {}, language: 'en', units: 'metric', ...ctx });

test('the overview content is valid and lists every device', async () => {
  const ctx = createContext();
  await ctx.fleet.syncAll();
  const content = await get(ctx);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.length, 3);
});

test('shutter rows show the movement or the position', async () => {
  const ctx = createContext();
  ctx.cloud.statuses.sh1 = { status: 'opening', open_percentage: 10 };
  await ctx.fleet.syncAll();
  let rows = (await get(ctx)).components.find((c) => c.type === 'status').items;
  assert.equal(rows[2].value.en, 'Opening');
  ctx.cloud.statuses.sh1 = { status: 'stationary', open_percentage: 40 };
  await ctx.fleet.syncAll();
  rows = (await get(ctx)).components.find((c) => c.type === 'status').items;
  assert.equal(rows[2].value, '40 %');
});

test('before any reading, devices show as unknown and the content stays valid', async () => {
  const ctx = createContext();
  await ctx.iotty.listDevices();
  const content = await get(ctx);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items[0].value.en, 'Unknown');
});

test('with no device, the widget invites to connect', async () => {
  const ctx = createContext();
  const content = await get(ctx);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button re-reads the devices and answers a short toast', async () => {
  const ctx = createContext();
  const button = (await get(ctx)).components.find((c) => c.type === 'button');
  const message = await widget.action(ctx.gladys, {
    actionKey: button.action.key,
    fleet: ctx.fleet,
  });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(message[lang] && message[lang].length <= 200);
  }
  assert.match(message.en, /^3 device/);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(createFakeGladys(), { actionKey: 'nope' }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
