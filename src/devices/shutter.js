// -----------------------------------------------------------------------------
// Device type: iotty shutters (opening, closing, stop, position).
// Two features: a command `state` (open / close / stop, no feedback) and a
// `position` (0 closed .. 100 open) confirmed by the cloud status.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { COMMANDS } from '../iotty.js';

export const SHUTTER_MOVED_TRIGGER = 'shutter_moved';

const FEATURE_STATE = 'state';
const FEATURE_POSITION = 'position';

// Gladys cover state values (COVER_STATE in the Gladys core).
export const COVER_STATE = { CLOSE: -1, STOP: 0, OPEN: 1 };

export const shutterType = {
  kinds: ['shutter'],
  sceneTriggers: [SHUTTER_MOVED_TRIGGER],

  buildDevice(gladys, device) {
    const ids = gladys.externalIds(device.kind, device.id);
    return {
      name: device.name,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Shutter',
          external_id: ids.feature(FEATURE_STATE),
          category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
          type: DEVICE_FEATURE_TYPES.SHUTTER.STATE,
          min: COVER_STATE.CLOSE,
          max: COVER_STATE.OPEN,
          read_only: false,
          has_feedback: false,
          keep_history: false,
        },
        {
          name: 'Position',
          external_id: ids.feature(FEATURE_POSITION),
          category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
          type: DEVICE_FEATURE_TYPES.SHUTTER.POSITION,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
      ],
    };
  },

  states(gladys, device, status) {
    if (status.percentage === null) {
      return [];
    }
    const ids = gladys.externalIds(device.kind, device.id);
    return [
      { device_feature_external_id: ids.feature(FEATURE_POSITION), state: status.percentage },
    ];
  },

  async onSetValue(gladys, iotty, device, feature, value) {
    const ids = gladys.externalIds(device.kind, device.id);
    const number = Number(value);
    if (feature.external_id === ids.feature(FEATURE_POSITION)) {
      const percentage = Math.min(100, Math.max(0, Math.round(number)));
      await iotty.command(device, COMMANDS.MOVE_TO, { open_percentage: percentage });
      return { states: [{ device_feature_external_id: feature.external_id, state: percentage }] };
    }
    const command = {
      [COVER_STATE.OPEN]: COMMANDS.OPEN,
      [COVER_STATE.CLOSE]: COMMANDS.CLOSE,
      [COVER_STATE.STOP]: COMMANDS.STOP,
    }[number];
    if (!command) {
      throw new Error(`Unknown shutter state: ${value}`);
    }
    await iotty.command(device, command);
    return { states: [] };
  },

  event(gladys, device, previous, next) {
    if (previous.movement === next.movement) {
      return null;
    }
    const data = {
      device: gladys.externalIds(device.kind, device.id).device,
      movement: next.movement,
    };
    if (next.percentage !== null) {
      data.position = next.percentage;
    }
    return { key: SHUTTER_MOVED_TRIGGER, data };
  },
};
