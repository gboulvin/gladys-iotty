// -----------------------------------------------------------------------------
// Device registry and fleet.
//
// iotty devices come from the cloud account, not from a fixed catalog: the
// "types" (switch.js, shutter.js) know how to describe a kind of device, read
// its status and run a command; the fleet (createFleet) ties them to the cloud
// client and to Gladys. A type exposes:
//   - kinds                       : iotty kinds it handles (also external id type)
//   - buildDevice(gladys, device) : discovery payload (every feature carries
//     `name`, `min`, `max`, `read_only` and `has_feedback`)
//   - states(gladys, device, status)            : states to publish for a status
//   - onSetValue(gladys, iotty, device, feature, value)
//   - event(gladys, device, previous, next)     : scene event to fire, or null
//   - sceneTriggers               : keys of the manifest `scene_triggers` it fires
//
// External ids are built from the iotty `device_id` (never the name): renaming
// a device in the iotty app does not orphan it in Gladys.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES, createLogger } from '@gladysassistant/integration-sdk';
import { switchType } from './switch.js';
import { shutterType } from './shutter.js';

const logger = createLogger({ name: 'fleet' });

export const DEVICE_TYPES_REGISTRY = [switchType, shutterType];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_TYPES_REGISTRY.flatMap((type) => type.sceneTriggers);

const typeOf = (device) => DEVICE_TYPES_REGISTRY.find((type) => type.kinds.includes(device.kind));

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;
// An unchanged value is re-sent every 30 minutes so it stays recently dated.
const HEARTBEAT_MS = 30 * 60 * 1000;

/** Discovery payload for Gladys, from the devices of the iotty account. */
export function buildDiscoveredDevices(gladys, devices) {
  return devices.map((device) => typeOf(device).buildDevice(gladys, device));
}

/**
 * The fleet: the iotty devices of the account, their last known status, and
 * everything that moves between the cloud and Gladys.
 */
export function createFleet(gladys, iotty) {
  const snapshots = new Map(); // iotty device id -> last normalized status
  const lastReads = new Map(); // external_id -> timestamp of the last poll read

  const matches = (device, externalId) =>
    gladys.externalIds(device.kind, device.id).device === externalId;

  // Resolve a Gladys external_id to an iotty device, asking the cloud when the
  // cache (empty after a restart) does not know it.
  async function find(externalId) {
    const cached = iotty.devices.find((device) => matches(device, externalId));
    if (cached) {
      return cached;
    }
    return (await iotty.listDevices()).find((device) => matches(device, externalId));
  }

  async function fireEvent(event) {
    if (!event) {
      return;
    }
    try {
      await gladys.publishSceneEvent(event.key, event.data);
    } catch (err) {
      logger.error(`Scene event ${event.key} not delivered`, err);
    }
  }

  // Read the cloud status of a device, publish it, fire the events of a change.
  // The very first reading only records the status: nothing "changed" yet.
  async function sync(device) {
    const status = await iotty.getStatus(device);
    if (!status) {
      logger.warn(`Unreadable status for ${device.id}`);
      return null;
    }
    const type = typeOf(device);
    const previous = snapshots.get(device.id);
    snapshots.set(device.id, status);
    await gladys.publishChangedStates(type.states(gladys, device, status), {
      heartbeat: HEARTBEAT_MS,
    });
    if (previous) {
      await fireEvent(type.event(gladys, device, previous, status));
    }
    return status;
  }

  return {
    snapshots,

    /** Devices of the account, fresh from the cloud. */
    list: () => iotty.listDevices(),

    find,
    sync,

    /** Re-read the list and every status. Resolves the number of readable devices. */
    async syncAll() {
      let count = 0;
      for (const device of await iotty.listDevices()) {
        try {
          if (await sync(device)) {
            count += 1;
          }
        } catch (err) {
          logger.error(`Status of ${device.id} not refreshed`, err);
        }
      }
      return count;
    },

    /** `onPoll` dispatcher, at the refresh interval the user chose. Resolves true when read. */
    async poll(externalDevice, config) {
      const now = Date.now();
      const lastRead = lastReads.get(externalDevice.external_id);
      if (
        lastRead !== undefined &&
        now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
      ) {
        return false;
      }
      const device = await find(externalDevice.external_id);
      if (!device) {
        return false;
      }
      await sync(device);
      lastReads.set(externalDevice.external_id, now);
      return true;
    },

    /** `onSetValue`: run the command, then publish what the cloud confirmed. */
    async setValue(externalDevice, feature, value) {
      const device = await find(externalDevice.external_id);
      if (!device) {
        throw new Error(`Unknown iotty device ${externalDevice.external_id}`);
      }
      const { status, states } = await typeOf(device).onSetValue(
        gladys,
        iotty,
        device,
        feature,
        value,
      );
      if (status) {
        // Remember it, so the poll that follows does not fire an event for
        // a change Gladys itself asked for.
        snapshots.set(device.id, status);
      }
      if (states.length > 0) {
        await gladys.publishChangedStates(states);
      }
    },

    /** Shutter commands used by scenes and widgets. Resolve false for a non-shutter. */
    async shutterCommand(externalId, command, body) {
      const device = await find(externalId);
      if (!device?.isShutter) {
        return false;
      }
      await iotty.command(device, command, body);
      if (body?.open_percentage !== undefined) {
        const ids = gladys.externalIds(device.kind, device.id);
        await gladys.publishChangedStates([
          {
            device_feature_external_id: ids.feature('position'),
            state: body.open_percentage,
          },
        ]);
      }
      return true;
    },
  };
}
