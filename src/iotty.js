// -----------------------------------------------------------------------------
// iotty cloud client (the same API Home Assistant's `iottycloud` library uses).
//
//   GET  {API}/api/getdevices                      -> [{ device_id, device_type, device_name, serial_number }]
//   GET  {API}/api/device/{id}/getstatus           -> { Result: { status, open_percentage? } }
//   POST {API}/api/device/{id}/command/{command}   -> turnon | turnoff | open | close | stop | moveto
//
// Every call carries `Authorization: Bearer <token>` and `Iotty-Client-Id`. The
// token comes from an OAuth2 authorization-code flow against auth.iotty.com;
// the client refreshes it by itself and stores the new tokens through
// `saveTokens`. Tokens are never logged.
// -----------------------------------------------------------------------------

export const API_BASE = 'https://homeassistant.iotty.com';
export const AUTHORIZE_URL = 'https://auth.iotty.com/.auth/oauth2/login';
export const TOKEN_URL = 'https://auth.iotty.com/.auth/oauth2/token';

export const DEVICE_TYPES = {
  LIGHTSWITCH: 'com.iotty.lightswitch',
  SHUTTER: 'com.iotty.shutter',
  OUTLET: 'com.iotty.outlet',
};

export const COMMANDS = {
  TURN_ON: 'turnon',
  TURN_OFF: 'turnoff',
  OPEN: 'open',
  CLOSE: 'close',
  STOP: 'stop',
  MOVE_TO: 'moveto',
};

// Refresh a token that expires within this margin.
const EXPIRY_MARGIN_MS = 60_000;

export class IottyError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'IottyError';
    this.status = status;
  }
}

/** Authorization URL of the OAuth2 flow. */
export function buildAuthorizeUrl({ clientId, redirectUri, state }) {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  return url.toString();
}

async function requestTokens(fetchFn, params) {
  const response = await fetchFn(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  if (!response.ok) {
    throw new IottyError(`Token request refused (HTTP ${response.status})`, response.status);
  }
  const body = await response.json();
  if (!body.access_token) {
    throw new IottyError('Token response without access_token');
  }
  return {
    access_token: body.access_token,
    // A refresh response may omit the refresh token: the caller keeps the old one.
    refresh_token: body.refresh_token,
    expires_at: Date.now() + Number(body.expires_in ?? 3600) * 1000,
  };
}

/** Exchange the authorization code for tokens. */
export function exchangeCode(fetchFn, { clientId, clientSecret, code, redirectUri }) {
  return requestTokens(fetchFn, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
  });
}

/** Normalize a device of /api/getdevices, or null for an unsupported type. */
export function parseDevice(raw) {
  const kinds = {
    [DEVICE_TYPES.LIGHTSWITCH]: 'lightswitch',
    [DEVICE_TYPES.OUTLET]: 'outlet',
    [DEVICE_TYPES.SHUTTER]: 'shutter',
  };
  const kind = kinds[raw?.device_type];
  if (!kind || !raw.device_id || !raw.device_name) {
    return null;
  }
  return {
    id: String(raw.device_id),
    kind,
    isShutter: kind === 'shutter',
    serial: raw.serial_number ? String(raw.serial_number) : '',
    name: raw.serial_number ? `${raw.device_name} (${raw.serial_number})` : raw.device_name,
  };
}

/** Normalize a /getstatus answer: `{ on }` or `{ movement, percentage }`, null if unreadable. */
export function parseStatus(device, answer) {
  const result = answer?.Result;
  if (!result || typeof result.status !== 'string') {
    return null;
  }
  if (!device.isShutter) {
    return { on: result.status === 'on' };
  }
  const movement = ['opening', 'closing', 'stationary'].includes(result.status)
    ? result.status
    : null;
  if (!movement) {
    return null;
  }
  const percentage = Number.isInteger(result.open_percentage) ? result.open_percentage : null;
  return { movement, percentage };
}

/**
 * Create the client.
 * @param {object} deps
 * @param {() => object} deps.getConfig current normalized config
 * @param {(tokens: object) => Promise<void>} deps.saveTokens persists refreshed tokens
 * @param {typeof fetch} [deps.fetchFn] injected in the tests
 */
export function createIottyClient({ getConfig, saveTokens, fetchFn = globalThis.fetch }) {
  let devices = [];

  async function accessToken() {
    const config = getConfig();
    if (!config.access_token) {
      throw new IottyError('Not connected: use the Connect button in the configuration.', 401);
    }
    const expiresAt = Number(config.expires_at ?? 0);
    if (!config.refresh_token || expiresAt - Date.now() > EXPIRY_MARGIN_MS) {
      return config.access_token;
    }
    const tokens = await requestTokens(fetchFn, {
      grant_type: 'refresh_token',
      refresh_token: config.refresh_token,
      client_id: config.client_id,
      client_secret: config.client_secret,
    });
    tokens.refresh_token ??= config.refresh_token;
    await saveTokens(tokens);
    return tokens.access_token;
  }

  async function call(method, path, body) {
    const config = getConfig();
    const response = await fetchFn(`${API_BASE}/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await accessToken()}`,
        'Iotty-Client-Id': config.client_id,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      throw new IottyError(`iotty cloud answered HTTP ${response.status}`, response.status);
    }
    return response.json();
  }

  return {
    /** Last list fetched (empty before the first listDevices). */
    get devices() {
      return devices;
    },

    async listDevices() {
      const raw = await call('GET', 'api/getdevices');
      devices = (Array.isArray(raw) ? raw : []).map(parseDevice).filter(Boolean);
      return devices;
    },

    async getStatus(device) {
      return parseStatus(device, await call('GET', `api/device/${device.id}/getstatus`));
    },

    async command(device, command, body) {
      return call('POST', `api/device/${device.id}/command/${command}`, body);
    },
  };
}
