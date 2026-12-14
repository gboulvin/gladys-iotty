// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user from the manifest `config_schema`, plus the OAuth2
// tokens the integration stores itself (`access_token`, `refresh_token`,
// `expires_at`): keys outside the schema are free internal storage, never shown
// in the UI. This module gives the defaults and normalizes the received object.
// -----------------------------------------------------------------------------

// MUST stay consistent with the `default` values of the manifest `config_schema`.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of a device. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const poll = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    client_id: typeof raw.client_id === 'string' ? raw.client_id.trim() : '',
    client_secret: typeof raw.client_secret === 'string' ? raw.client_secret.trim() : '',
    poll_frequency: Number.isFinite(poll) && poll > 0 ? poll : DEFAULT_CONFIG.poll_frequency,
  };
}
