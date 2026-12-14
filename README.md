# Mi Fiado

La libreta digital para registrar clientes, deudas, abonos e historiales sin cuenta.

## Desarrollo

Requiere Node.js 22 o posterior.

```sh
npm install
npm run dev
npm run build
```

Los datos y el perfil de la tienda se guardan localmente. El perfil se solicita al primer inicio. Cada alta de cliente y movimiento lleva fecha; las deudas aceptan fecha acordada. El perfil permite exportar/restaurar un respaldo JSON y generar estados de cuenta PDF. Los recordatorios y comprobantes se preparan para enviarse por WhatsApp; el envío lo confirma la persona y no se programa automáticamente.

## Android

El proyecto Android usa el identificador independiente `mx.mifiado.app`. Para sincronizar: `npm run android:sync`. Para crear un APK de lanzamiento firmado: `npm run android:apk`. Para Google Play, genera el AAB firmado con `npm run android:aab`.

La llave de publicación de Mi Fiado está en `android/app/upload-keystore.jks`; sus contraseñas están en `android/keystore.properties`, que está excluido de Git. Conserva copias seguras de ambos archivos: las siguientes versiones deben firmarse con esta misma llave.
