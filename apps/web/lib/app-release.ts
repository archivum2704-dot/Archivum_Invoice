/**
 * Versiones publicadas de la app móvil, para el aviso «Hay una nueva
 * versión» (GET /api/app/version, componente UpdatePrompt del móvil).
 *
 * Cómo usarlo, cada vez que se publique una versión nueva en la tienda:
 *   1. Esperar a que Google Play (o la App Store) la tenga publicada.
 *   2. Poner aquí su número en `latest` y desplegar la web (o, sin tocar el
 *      código, la variable de Vercel APP_ANDROID_LATEST / APP_IOS_LATEST).
 *   3. Las instalaciones con una versión menor verán el aviso, con un botón
 *      que abre la ficha de la tienda. «Ahora no» lo oculta hasta mañana.
 *
 * `minimum`: por debajo de ella el aviso no se puede cerrar (actualización
 * obligatoria). Déjalo en null salvo que una versión vieja deje de funcionar.
 *
 * Mientras `latest` sea igual a la versión instalada, nadie ve nada. Un
 * `storeUrl` a null también lo apaga (iOS hasta que esté en la App Store).
 */
export type PlatformRelease = { latest: string; minimum: string | null; storeUrl: string | null }

const env = (name: string) => process.env[name]?.trim() || null

export function getAppRelease(): { android: PlatformRelease; ios: PlatformRelease } {
  return {
    android: {
      latest:   env('APP_ANDROID_LATEST')  ?? '1.0.1',
      minimum:  env('APP_ANDROID_MINIMUM') ?? null,
      storeUrl: 'https://play.google.com/store/apps/details?id=com.archivum.app',
    },
    ios: {
      latest:   env('APP_IOS_LATEST')  ?? '1.0.1',
      minimum:  env('APP_IOS_MINIMUM') ?? null,
      storeUrl: env('APP_IOS_STORE_URL'),
    },
  }
}
