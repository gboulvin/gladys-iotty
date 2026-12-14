// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the same `key`; index.js
// registers each with `gladys.onSceneAction`. `fields` arrive resolved; a
// `"source": "devices"` field is the chosen device external_id. The handlers
// resolve the declared `outputs`. Throwing fails THIS action only: a command
// aimed at a device that cannot run it is reported through its output instead.
// Scene TRIGGERS are fired by the fleet when a status changes (src/devices).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { COMMANDS } from './iotty.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Re-read the device list and every status now, without waiting for the poll.
  async refresh_devices(_gladys, { fleet }) {
    logger.info('Scene action refresh_devices');
    return { devices: await fleet.syncAll() };
  },

  async stop_shutter(_gladys, { fields, fleet }) {
    logger.info(`Scene action stop_shutter <- ${fields.device}`);
    return { done: await fleet.shutterCommand(fields.device, COMMANDS.STOP) };
  },

  async move_shutter(_gladys, { fields, fleet }) {
    logger.info(`Scene action move_shutter <- ${fields.device}`);
    const position = Math.min(100, Math.max(0, Math.round(Number(fields.position))));
    return {
      done: await fleet.shutterCommand(fields.device, COMMANDS.MOVE_TO, {
        open_percentage: position,
      }),
    };
  },
};
