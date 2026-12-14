// -----------------------------------------------------------------------------
// Device type: iotty light switches and outlets (on/off).
// One binary actuator, confirmed by the cloud status.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { COMMANDS } from '../iotty.js';

export const SWITCH_CHANGED_TRIGGER = 'switch_changed';

const FEATURE_ON_OFF = 'on-off';

export const switchType = {
  kinds: ['lightswitch', 'outlet'],
  sceneTriggers: [SWITCH_CHANGED_TRIGGER],

  buildDevice(gladys, device) {
    const ids = gladys.externalIds(device.kind, device.id);
    return {
      name: device.name,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'On/Off',
          external_id: ids.feature(FEATURE_ON_OFF),
          category: DEVICE_FEATURE_CATEGORIES.SWITCH,
          type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
      ],
    };
  },

  // States to publish for a status read from the cloud.
  states(gladys, device, status) {
    const ids = gladys.externalIds(device.kind, device.id);
    return [{ device_feature_external_id: ids.feature(FEATURE_ON_OFF), state: status.on ? 1 : 0 }];
  },

  // Send the command; resolves the states confirmed by the cloud answer.
  async onSetValue(gladys, iotty, device, _feature, value) {
    const on = Number(value) === 1;
    await iotty.command(device, on ? COMMANDS.TURN_ON : COMMANDS.TURN_OFF);
    return { status: { on }, states: this.states(gladys, device, { on }) };
  },

  // Event to fire when the status changed, or null.
  event(gladys, device, previous, next) {
    if (previous.on === next.on) {
      return null;
    }
    return {
      key: SWITCH_CHANGED_TRIGGER,
      data: {
        device: gladys.externalIds(device.kind, device.id).device,
        state: next.on ? 'on' : 'off',
      },
    };
  },
};
