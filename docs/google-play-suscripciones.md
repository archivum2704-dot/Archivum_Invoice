# Suscripciones de Google Play: puesta en marcha

> 18 de diciembre de 2026. La app Android 1.0.3 trae Google Play Billing a través de
> **RevenueCat** (`react-native-purchases` 11.1.1). El código está listo; falta la
> configuración de Play Console, RevenueCat y Vercel, que se hace con las cuentas del
> cliente. Plan general: [`plan-compras-en-tiendas.md`](plan-compras-en-tiendas.md).

## Cómo funciona

```
App Android ── Google Play ── RevenueCat ──webhook──► /api/billing/revenuecat ──► organizations
```

- La app entra en RevenueCat con el **id de la organización**. Google cobra; RevenueCat
  valida la compra con Google en su servidor y avisa a la web, que escribe el plan igual
  que con Stripe (`subscription_plan`, `billing_store = 'play_store'`, documentos del plan,
  bonos en `extra_docs_quantity`). La app nunca escribe el plan.
- La clave pública del SDK (`goog_…`) se lee de `/api/app/store-config` (variable de
  Vercel `REVENUECAT_ANDROID_SDK_KEY`), así que la build ya compilada empieza a vender en
  cuanto se pone la clave, sin compilar otra vez. Sin clave, la app se comporta como la
  1.0.2.
- Dónde se ve en la app: al acabar la prueba (`TrialEndedScreen`, solo administradores) y
  en Ajustes → Plan y facturación → **Planes y bonos** (`app/(app)/planes.tsx`).
- Quien ya paga con Stripe no ve planes en la app (no puede tener dos suscripciones). El
  bono de documentos sí se puede comprar en la app con cualquier plan de pago.
- Cancelar: si la suscripción es de Google Play, el botón de Ajustes abre la gestión de
  suscripciones de Google Play.

## Productos (crear en Play Console con estos ID exactos)

Precio final para España **con IVA incluido**, el mismo que paga un cliente en la web
(decisión del 26 de noviembre de 2026: mismo precio final que la web).

| Producto | ID del producto | Plan base | Tipo | Precio (ES, IVA incl.) |
|---|---|---|---|---|
| Básico | `archivum.basico.mensual` | `mensual`, 1 mes, renovación automática | Suscripción | 9,67 € |
| Starter | `archivum.starter.mensual` | `mensual`, 1 mes, renovación automática | Suscripción | 18,14 € |
| Business | `archivum.business.mensual` | `mensual`, 1 mes, renovación automática | Suscripción | 24,19 € |
| Pro | `archivum.pro.mensual` | `mensual`, 1 mes, renovación automática | Suscripción | 30,24 € |
| Bono 250 documentos | `archivum.bono.250docs` | — | Producto de compra única (consumible) | 6,04 € |

Sin prueba gratuita en Google: la prueba de 30 días la sigue dando Archivum al registrarse.
Google se queda un **15 %** de las suscripciones.

## Pasos (en este orden)

1. **Play Console → Configuración → Perfil de pagos**: tener un perfil de pagos de
   comerciante activo (datos fiscales y bancarios).
2. **Subir el `.aab` 1.0.3** a la pista de **prueba interna**. Hasta que Google ve una
   versión con el permiso de facturación, no deja crear suscripciones.
3. **Monetizar → Productos → Suscripciones**: crear las cuatro de la tabla, cada una con
   su plan base `mensual` y el precio de España; activar el plan base. Para el resto de
   países Google propone la conversión (la app está en 178 países: decidir si se venden
   en todos).
4. **Monetizar → Productos → Productos de compra única**: crear `archivum.bono.250docs`
   y activarlo.
5. **RevenueCat** (cuenta del cliente):
   - Proyecto nuevo y app de **Play Store** con el paquete `com.archivum.app`.
   - Credenciales de servicio de Google (JSON de una cuenta de servicio de Google Cloud,
     invitada en Play Console → Usuarios y permisos), siguiendo la guía de RevenueCat.
   - **Notificaciones en tiempo real para desarrolladores**: RevenueCat da un tema de
     Pub/Sub; pegarlo en Play Console → Monetizar → Configuración de monetización.
   - Importar los cinco productos.
   - **Webhook**: URL `https://www.archivum.es/api/billing/revenuecat`, cabecera de
     autorización con un secreto largo inventado.
6. **Vercel** (proyecto web, producción) y redesplegar:
   - `REVENUECAT_WEBHOOK_SECRET` = el mismo secreto del webhook.
   - `REVENUECAT_ANDROID_SDK_KEY` = la clave pública de la app en RevenueCat (`goog_…`).
   - Solo mientras se prueba: `REVENUECAT_ACCEPT_SANDBOX=true` (las compras de testers
     son de prueba y, sin esto, el servidor las ignora). **Quitarla antes de publicar**:
     con ella, una compra de prueba da un plan de verdad.
7. **Configuración → Pruebas de licencia**: añadir los correos de quienes van a probar.
8. Probar en la pista interna: contratar, cambiar de plan, bono, restaurar compras,
   cancelar desde Google Play, y que la web muestre el plan como de Google Play.
9. Publicar la 1.0.3 en producción y, después, `APP_ANDROID_LATEST=1.0.3` en Vercel para
   el aviso de actualización.

## Política de Google Play

- Dentro de la app Android, los planes y el bono se venden **solo con Google Play
  Billing**. La app no enlaza al pago con Stripe ni lo menciona cuando hay compras de
  Google Play (en esa build el aviso «Gestiona tu plan desde la web» solo sale si no hay
  compras configuradas).
- La web sigue cobrando con Stripe como siempre; eso no lo regula Google.
