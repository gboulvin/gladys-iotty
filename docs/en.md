# iotty

Control your iotty switches, outlets and shutters from Gladys, through the iotty cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **iotty** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Open the **Configuration** tab of the integration.
2. Enter the **OAuth client id** and **client secret** provided by iotty, then save.
3. Click **Connect** next to _iotty account_ and sign in with your iotty account.
4. Optionally set the **refresh interval** (60 s minimum). Use **Test the connection** to check the link.

The integration works through the iotty cloud only: an Internet connection is required.

## Usage

Open the **Discovery** tab: the switches, outlets and shutters of your iotty account are listed, ready to add.

- **Switches and outlets**: on/off.
- **Shutters**: open, close, stop, and an opening position from 0 (closed) to 100 (open).

Statuses are read from the cloud at the refresh interval, so a change made on the wall or in the iotty app shows up after the next read.

## Scenes and dashboards

- **Triggers**: _Switch or outlet changed_ (new state on/off) and _Shutter movement_ (opening, closing, stopped, with the position).
- **Actions**: _Refresh iotty devices_, _Stop a shutter_ and _Move a shutter to a position_.
- **Widget**: _iotty devices_ shows the state of every device and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-iotty/issues).
