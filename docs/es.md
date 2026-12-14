# iotty

Controle sus interruptores, enchufes y persianas iotty desde Gladys, a través de la nube de iotty.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **iotty** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Abra la pestaña **Configuración** de la integración.
2. Introduzca el **id de cliente OAuth** y el **secreto de cliente** proporcionados por iotty y guarde.
3. Haga clic en **Conectar** junto a _Cuenta iotty_ e inicie sesión con su cuenta iotty.
4. Si lo desea, ajuste el **intervalo de actualización** (mínimo 60 s). **Probar la conexión** comprueba el enlace.

La integración funciona solo a través de la nube de iotty: se necesita conexión a Internet.

## Uso

Abra la pestaña **Descubrimiento**: los interruptores, enchufes y persianas de su cuenta iotty aparecen listos para añadir.

- **Interruptores y enchufes**: encender/apagar.
- **Persianas**: abrir, cerrar, detener y una posición de apertura de 0 (cerrada) a 100 (abierta).

Los estados se leen de la nube según el intervalo de actualización: un cambio hecho en la pared o en la app de iotty aparece en la siguiente lectura.

## Escenas y paneles

- **Disparadores**: _Interruptor o enchufe modificado_ (nuevo estado encendido/apagado) y _Movimiento de persiana_ (abriendo, cerrando, detenida, con la posición).
- **Acciones**: _Actualizar dispositivos iotty_, _Detener una persiana_ y _Mover una persiana a una posición_.
- **Widget**: _Dispositivos iotty_ muestra el estado de cada dispositivo y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-iotty/issues).
