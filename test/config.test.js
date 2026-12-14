import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults, with empty credentials', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, client_id: '', client_secret: '' });
});

test('normalizeConfig coerces and trims what comes from a form', () => {
  const config = normalizeConfig({
    poll_frequency: '600',
    client_id: ' abc ',
    client_secret: 's ',
  });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.client_id, 'abc');
  assert.equal(config.client_secret, 's');
});

test('normalizeConfig falls back on the default for an invalid interval', () => {
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: -5 }).poll_frequency, 60);
});

test('normalizeConfig keeps the stored OAuth tokens', () => {
  const config = normalizeConfig({ access_token: 'a', refresh_token: 'r', expires_at: 5 });
  assert.deepEqual([config.access_token, config.refresh_token, config.expires_at], ['a', 'r', 5]);
});
