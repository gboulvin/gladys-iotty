// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): an overview of the iotty devices, read
// from the last statuses the fleet fetched (no cloud call per dashboard
// render), and a button that refreshes them. Contents are checked in the tests
// with `validateWidgetContent`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { t } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

export const IOTTY_OVERVIEW_WIDGET = 'iotty_overview';
const ACTIONS = { REFRESH: 'refresh' };
// The status component holds 10 rows at most.
const MAX_ROWS = 10;

function row(device, status) {
  if (!status) {
    return {
      label: device.name,
      icon: 'help-circle',
      value: t('Unknown', 'Inconnu', 'Unbekannt', 'Desconocido'),
      color: WIDGET_COLORS.NEUTRAL,
    };
  }
  if (!device.isShutter) {
    return {
      label: device.name,
      icon: device.kind === 'outlet' ? 'plug' : 'power',
      value: status.on
        ? t('On', 'Allumé', 'An', 'Encendido')
        : t('Off', 'Éteint', 'Aus', 'Apagado'),
      color: status.on ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    };
  }
  const movements = {
    opening: t('Opening', 'Ouverture', 'Öffnet', 'Abriendo'),
    closing: t('Closing', 'Fermeture', 'Schließt', 'Cerrando'),
  };
  if (movements[status.movement]) {
    return {
      label: device.name,
      icon: 'chevrons-up',
      value: movements[status.movement],
      color: WIDGET_COLORS.INFO,
    };
  }
  return {
    label: device.name,
    icon: 'chevrons-up',
    value:
      status.percentage === null
        ? t('Stopped', 'Arrêté', 'Gestoppt', 'Detenido')
        : `${status.percentage} %`,
    color: WIDGET_COLORS.NEUTRAL,
  };
}

export const WIDGETS = {
  [IOTTY_OVERVIEW_WIDGET]: {
    async get(_gladys, { fleet, iotty }) {
      logger.debug(`onWidgetGet <- ${IOTTY_OVERVIEW_WIDGET}`);
      const devices = iotty.devices;
      const components = [];
      if (devices.length === 0) {
        components.push({
          type: 'text',
          variant: 'body',
          text: t(
            'No iotty device yet: connect your account in the integration settings.',
            "Aucun appareil iotty : connectez votre compte dans les réglages de l'intégration.",
            'Noch kein iotty-Gerät: Verbinden Sie Ihr Konto in den Einstellungen der Integration.',
            'Aún no hay dispositivos iotty: conecte su cuenta en los ajustes de la integración.',
          ),
        });
      } else {
        components.push({
          type: 'status',
          items: devices.slice(0, MAX_ROWS).map((d) => row(d, fleet.snapshots.get(d.id))),
        });
      }
      components.push({
        type: 'button',
        label: t('Refresh', 'Rafraîchir', 'Aktualisieren', 'Actualizar'),
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      // The statuses change with the poll: a short TTL keeps the card fresh.
      return { ttl_seconds: 60, components };
    },

    async action(_gladys, { actionKey, fleet }) {
      logger.info(`onWidgetAction <- ${IOTTY_OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        const count = await fleet.syncAll();
        return t(
          `${count} device(s) refreshed.`,
          `${count} appareil(s) rafraîchi(s).`,
          `${count} Gerät(e) aktualisiert.`,
          `${count} dispositivo(s) actualizado(s).`,
        );
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
