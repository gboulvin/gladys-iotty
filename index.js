// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration for iotty (cloud).
//
// Only SDK wiring lives here: handlers are registered BEFORE connect(). The
// cloud client is src/iotty.js, the devices and their fleet src/devices/.
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR by itself.
// -----------------------------------------------------------------------------

import { randomUUID } from 'node:crypto';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, createFleet } from './src/devices/index.js';
import { buildAuthorizeUrl, createIottyClient, exchangeCode } from './src/iotty.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { t } from './src/i18n.js';

const gladys = new GladysIntegration();

// Current configuration, hot-reloaded via onConfigUpdated.
let config = normalizeConfig();

const iotty = createIottyClient({
  getConfig: () => config,
  // Tokens live in config keys outside the config_schema; keep the local copy
  // in step so the next call uses them even before onConfigUpdated.
  saveTokens: async (tokens) => {
    config = { ...config, ...tokens };
    await gladys.setConfig(tokens);
  },
});
const fleet = createFleet(gladys, iotty);

// OAuth2 `state` of the flow in progress (anti-CSRF).
let oauthState;

async function publishDevices() {
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, await iotty.listDevices()));
}

// Publish the devices and report the connection status; a missing or refused
// account is a status, not a crash.
async function connectToCloud() {
  if (!config.access_token) {
    await gladys.setConnectionStatus(false, {
      en: 'Not connected: use the Connect button in the configuration.',
      fr: 'Non connecté : utilisez le bouton Connecter dans la configuration.',
      de: 'Nicht verbunden: Verwenden Sie die Schaltfläche Verbinden in der Konfiguration.',
      es: 'No conectado: use el botón Conectar en la configuración.',
    });
    return;
  }
  try {
    await publishDevices();
    await gladys.setConnectionStatus(true);
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('iotty cloud unreachable', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'The iotty cloud refused or did not answer: reconnect your account or check the logs.',
        fr: "Le cloud iotty a refusé ou n'a pas répondu : reconnectez le compte ou consultez les logs.",
        de: 'Die iotty-Cloud hat abgelehnt oder nicht geantwortet: Konto neu verbinden oder Logs prüfen.',
        es: 'La nube de iotty rechazó o no respondió: reconecte la cuenta o revise los registros.',
      })
      .catch(() => {});
  }
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the devices of the iotty account');
  await publishDevices();
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // Throwing makes the SDK send success:false: the UI shows the failure.
  await fleet.setValue(device, feature, value);
});

// --- Polling: Gladys asks to refresh a device --------------------------------
gladys.onPoll(async (device) => {
  if (!(await fleet.poll(device, config))) {
    logger.debug(`onPoll skipped for ${device.external_id}`);
  }
});

// --- Manifest action: the "Test the connection" button -----------------------
gladys.onAction('test_connection', async () => {
  const devices = await iotty.listDevices();
  return t(
    `Connected: ${devices.length} device(s) found in the iotty account.`,
    `Connecté : ${devices.length} appareil(s) trouvé(s) dans le compte iotty.`,
    `Verbunden: ${devices.length} Gerät(e) im iotty-Konto gefunden.`,
    `Conectado: ${devices.length} dispositivo(s) en la cuenta iotty.`,
  );
});

// --- OAuth2: the "Connect" button of the configuration -----------------------
gladys.onOAuthAuthorizeUrl(async (_key, redirectUri) => {
  if (!config.client_id || !config.client_secret) {
    throw new Error('Fill in and save the client id and secret before connecting.');
  }
  oauthState = randomUUID();
  return buildAuthorizeUrl({ clientId: config.client_id, redirectUri, state: oauthState });
});

gladys.onOAuthCallback(async (_key, { code, state, redirectUri }) => {
  if (!oauthState || state !== oauthState) {
    throw new Error('OAuth state mismatch');
  }
  oauthState = undefined;
  const tokens = await exchangeCode(globalThis.fetch, {
    clientId: config.client_id,
    clientSecret: config.client_secret,
    code,
    redirectUri,
  });
  config = { ...config, ...tokens };
  await gladys.setConfig(tokens);
  await connectToCloud();
});

// --- Scene actions and dashboard widgets --------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, fleet }));
}
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) =>
    widget.get(gladys, { ...request, config, fleet, iotty }),
  );
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, fleet }),
  );
}

// --- Configuration updated by the user (or by our own token storage) ----------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  // Keep the stored tokens if the update only carries the schema keys.
  const { access_token, refresh_token, expires_at } = config;
  config = normalizeConfig({ access_token, refresh_token, expires_at, ...newConfig });
  await connectToCloud();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await connectToCloud();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the iotty integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
