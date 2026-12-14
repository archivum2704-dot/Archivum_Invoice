# Puesta en marcha de los cobros (14 de diciembre de 2026)

Dos canales, un solo plan por organización:

```
Web (archivum.es) ── Stripe ──────────────┐
App iOS           ── App Store ── RevenueCat ┼──► organizations.subscription_plan
App Android       ── Google Play ─ RevenueCat ┘
```

El código de servidor de los dos canales ya existe (`/api/billing/*`, `/api/billing/revenuecat`).
Nada de esto se ha probado todavía contra Stripe ni contra RevenueCat.

## 0. Antes de nada: planes y precios definitivos (socias)

- La web publica Gratuito + Starter 14,99 / Business 19,99 / Pro 24,99 € al mes sin IVA
  (`lib/pricing.ts`), usuario extra 4,99 €/mes y bono de 250 documentos 4,99 €.
- La landing de noviembre proponía otra cosa (sin Gratuito, Básico a 7,99 €).
- Hasta que se decida, no conviene crear precios reales: un precio de Stripe no se edita,
  se crea otro.

## 1. Web con Stripe

| Paso | Quién |
|---|---|
| Cuenta de Stripe a nombre de ARCHIVUM. VV, S.C., activada (identidad, NIF, cuenta bancaria, aceptar términos) | Socias |
| Datos fiscales en las facturas de Stripe (Settings → Business details: razón social, NIF, dirección) | Socias |
| Correo antes del fin de la prueba y recibos por correo (Settings → Billing → Subscriptions and emails) | Socias |
| En **modo de pruebas**: `STRIPE_SECRET_KEY=sk_test_… npx tsx scripts/stripe/setup.ts` (ensayo) y luego `--apply` | Nosotros, con la clave de pruebas |
| En Vercel, entorno Preview: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PORTAL_CONFIGURATION_ID` | Quien tenga Vercel |
| Probar con tarjeta 4242…: contratar (con y sin prueba), bono, usuario extra, portal, cancelar, tarjeta rechazada (4000 0000 0000 0341) | Nosotros |
| En **modo real**: lo mismo con `--apply --live` y las variables en Production; redesplegar | Con el sí de las socias |

`scripts/stripe/setup.ts` no cambia nada que ya exista: si un precio tiene otro importe,
lo avisa y se decide a mano.

### Facturas de las propias suscripciones

Stripe emite sus facturas, pero Stripe no es un sistema de facturación VERI\*FACTU.
Las fechas en vigor (RDL 15/2025) son el 1 de enero de 2027 para quien tributa por el
Impuesto sobre Sociedades y el 1 de julio de 2027 para el resto; Hacienda anunció el
5 de octubre de 2026 que pasarían a octubre de 2028, pero no consta aún publicado.
**Consultar con el gestor** si la sociedad debe emitir las facturas de sus suscripciones
desde un sistema adaptado (Archivum mismo, o una app del Marketplace de Stripe como Invopop).

## 2. App con RevenueCat (App Store y Google Play)

Plan completo en [`plan-compras-en-tiendas.md`](plan-compras-en-tiendas.md). Hecho: servidor
(`/api/billing/revenuecat`, migración `20261126_store_billing.sql` aplicada el 29 nov,
avisos cruzados en la web). Falta:

| Paso | Quién |
|---|---|
| Decidir a nombre de quién cobran las tiendas: hoy Apple es la cuenta personal «David Pieters» y Google Play la cuenta personal «Zafiadom». El dinero de las ventas en la app llegaría a esa cuenta, no a la sociedad | Socias |
| Apple: acuerdo de apps de pago, datos bancarios y fiscales, Programa para Pequeñas Empresas (15 %), grupo de suscripciones y productos | Titular de la cuenta |
| Google: perfil de pagos (comerciante), suscripciones y producto del bono | Titular de la cuenta |
| RevenueCat: proyecto, conectar las dos tiendas, entitlements `starter`/`business`/`pro`, webhook a `/api/billing/revenuecat` | Titular, con guía |
| `REVENUECAT_WEBHOOK_SECRET` en Vercel | Quien tenga Vercel |
| App: `react-native-purchases`, pantalla de planes con precios de la tienda, «Restaurar compras», cancelar en la tienda | Nosotros |
| Build nueva **1.0.2** en iOS y Android (módulo nativo: no vale una OTA) | Nosotros |
| Textos legales para compras en tienda, revisados por el abogado, y subir `LEGAL_VERSION` | Abogado |
| Pruebas en sandbox (Apple) y pista interna (Google) | Nosotros |

### Orden con las revisiones en curso

La 1.0.1 que está en revisión en las dos tiendas dice que la app no vende nada. Se deja así
y las compras llegan en la 1.0.2, con notas de revisión nuevas. Meterlas ahora obligaría a
retirar los envíos actuales y empezar de cero.
