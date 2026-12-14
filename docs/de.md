# iotty

Steuern Sie Ihre iotty-Schalter, Steckdosen und Rollläden über die iotty-Cloud direkt aus Gladys.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **iotty** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Öffnen Sie den Tab **Konfiguration** der Integration.
2. Geben Sie die von iotty bereitgestellte **OAuth-Client-ID** und das **Client-Geheimnis** ein und speichern Sie.
3. Klicken Sie neben _iotty-Konto_ auf **Verbinden** und melden Sie sich mit Ihrem iotty-Konto an.
4. Stellen Sie optional das **Aktualisierungsintervall** ein (mindestens 60 s). **Verbindung testen** prüft die Verbindung.

Die Integration arbeitet nur über die iotty-Cloud: Eine Internetverbindung ist erforderlich.

## Verwendung

Öffnen Sie den Tab **Erkennung**: Die Schalter, Steckdosen und Rollläden Ihres iotty-Kontos werden aufgelistet und können hinzugefügt werden.

- **Schalter und Steckdosen**: Ein/Aus.
- **Rollläden**: öffnen, schließen, anhalten und eine Öffnungsposition von 0 (zu) bis 100 (offen).

Die Zustände werden im Aktualisierungsintervall aus der Cloud gelesen: Eine Änderung an der Wand oder in der iotty-App erscheint beim nächsten Lesen.

## Szenen und Dashboards

- **Auslöser**: _Schalter oder Steckdose geändert_ (neuer Zustand an/aus) und _Rollladenbewegung_ (öffnet, schließt, gestoppt, mit Position).
- **Aktionen**: _iotty-Geräte aktualisieren_, _Rollladen anhalten_ und _Rollladen auf Position fahren_.
- **Widget**: _iotty-Geräte_ zeigt den Zustand aller Geräte und eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-iotty/issues).
