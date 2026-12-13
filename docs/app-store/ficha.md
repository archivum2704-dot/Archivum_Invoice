# Ficha de Archivum en la App Store

Textos para App Store Connect → Apps → Archivum. Los límites de caracteres son los de Apple;
`python3` comprobó que todos caben (ver al final).

> **Lo que no se dice, a propósito** (mismas reglas que la web y Google Play): nada de IA, nada de
> «conforme con VeriFactu» (solo «preparado»), nada de «datos en Europa». Y **ni precios ni planes ni
> «contrata en la web»**: Apple (norma 3.1.1 / 3.1.3) rechaza apps que animan a pagar fuera de su
> sistema de compras. La app ya cumple esto por dentro (`BillingNotice`).

## Información de la app

| Campo | Texto |
|---|---|
| Nombre (máx. 30) | `Archivum` |
| Subtítulo (máx. 30) | `Facturas y documentos en orden` |
| Categoría principal | Empresa |
| Categoría secundaria | Finanzas |
| URL de la política de privacidad | `https://www.archivum.es/privacidad` |
| Clasificación por edades | Responder «No» a todo el cuestionario → 4+ |
| Copyright | `2026 ARCHIVUM. VV, S.C.` |

## Versión 1.0.1

**Texto promocional** (máx. 170; se puede cambiar sin nueva revisión):

```
Factura, archiva tus tickets y facturas de compra y compártelo todo con tu gestoría desde el móvil. Preparado para VeriFactu.
```

**Palabras clave** (máx. 100, separadas por comas, sin espacios):

```
facturación,facturas,verifactu,albaranes,pedidos,gestoría,autónomos,gastos,tickets,clientes,stock
```

**Descripción** (máx. 4000):

```
Archivum reúne la facturación y los documentos de tu negocio en un solo lugar, en orden y listos para tu gestoría. Pensado para autónomos y pequeños negocios que quieren dejar atrás el Excel, las carpetas y los papeles.

FACTURA DESDE EL MÓVIL
• Crea pedidos, conviértelos en albaranes y factúralos sin volver a teclear nada.
• Cada factura queda conectada con su pedido y su albarán.
• Envía facturas y documentos por correo desde la propia app.
• Marca qué está cobrado, pendiente o vencido de un vistazo.

PREPARADO PARA VERIFACTU
• Cada factura emitida genera su registro con huella encadenada y código QR de cotejo.
• Remisión a la AEAT con tu certificado digital, que se guarda cifrado.

TUS DOCUMENTOS, SIEMPRE A MANO
• Fotografía tickets y facturas de compra o súbelos desde archivos.
• Biblioteca separada en ventas y compras, con carpetas y filtros por fecha, tipo y estado.
• Buscador para encontrar cualquier documento por número, empresa o importe.

CLIENTES, PROVEEDORES E INVENTARIO
• Clientes y proveedores en un mismo sitio, con sus datos fiscales y condiciones de pago.
• Productos con stock y aviso cuando bajan del mínimo.
• Las facturas de compra suben el stock automáticamente.

TRABAJA CON TU EQUIPO Y TU GESTORÍA
• Invita a tu equipo con distintos permisos.
• Da a tu gestor acceso de solo lectura a las carpetas que tú elijas.

SEGURIDAD
• Verificación en dos pasos opcional.
• Una sesión abierta por cuenta: al entrar en otro dispositivo se cierra la anterior.
• Puedes eliminar tu cuenta desde Ajustes en cualquier momento.

Archivum también funciona en el navegador, en archivum.es, con la misma cuenta.
```

| Campo | Texto |
|---|---|
| URL de soporte | `https://www.archivum.es` |
| URL de marketing | `https://www.archivum.es` |

## Información para la revisión de App Review

App Review pidió más información el 25 de noviembre (norma 2.1, *Information Needed*). Para reenviar:

- **Iniciar sesión** (campos de usuario y contraseña): una cuenta de dueño de empresa, pestaña «Empresa», **sin verificación en dos pasos**, con datos de ejemplo y **en un plan de pago** (`apps/web/scripts/grant-plan/dar-plan.sql`), para que el revisor vea todas las funciones.
- **Segunda cuenta** (tipo «Usuario»): un miembro del equipo de esa empresa, con su código de empresa. Va en las notas porque Apple pide credenciales de cada tipo de cuenta.
- **Adjunto**: la grabación de pantalla en un iPhone físico con el iOS más reciente.
- **Notas** (en inglés; caben en el límite de 4.000 caracteres; cambiar los corchetes por los datos reales):

```
1. SCREEN RECORDING
Attached in this section (recorded on a physical iPhone with the latest iOS). It starts at app launch and shows: account registration, login, the main features, plans in the app and account deletion.

2. PURPOSE AND AUDIENCE
Archivum is an invoicing and document management service for self-employed people (autónomos) and small businesses in Spain. It replaces spreadsheets and paper folders: users issue invoices from orders and delivery notes, photograph receipts and purchase invoices, keep clients, suppliers and stock in one place, and give their accountant read-only access. Invoices are prepared for Spain's VERI*FACTU e-invoicing rules (chained fingerprint and verification QR code). Anyone can create an account; it is not built for one specific company.

3. HOW TO USE THE APP
- Sign in with the demo account in the Sign-In Information fields, on the "Empresa" tab of the login screen. It is a business owner account with sample data and a paid plan, and two-step verification is off.
- Second account type: team members invited by a business sign in on the "Usuario" tab with their email, password and the company code. Demo team member: [EMAIL] / [PASSWORD], company code [CODE].
- Main features: the bottom tabs are Inicio (overview, upload a photo or PDF, and shortcuts to Facturación for invoices and Inventario for stock), Biblioteca (documents split into sales and purchases), Buscar (search), Clientes (clients and suppliers), Equipo (team) and Ajustes (settings).
- New accounts can be created from "Regístrate" on the login screen; they start with 30 days of every feature at no cost.
- Account deletion: Ajustes (Settings) → Zona de peligro (Danger zone) → Eliminar mi cuenta (Delete my account). It deletes the account immediately.
- No sample files are needed; any photo or PDF works.

4. EXTERNAL SERVICES
- Supabase: authentication, database and file storage.
- Vercel: hosting of our web API at www.archivum.es, which the app calls.
- Resend: transactional email (password reset, invitations, sending invoices by email).
- Spanish Tax Agency (AEAT) VERI*FACTU web service: invoice records are sent there only when the business enables it with its own digital certificate.
- Stripe: payment processor for subscriptions, used only on our website. The app has no in-app purchases, sells nothing and does not link to any purchase page; existing customers simply sign in.
- No AI services, analytics or advertising SDKs in the app.

5. REGIONAL DIFFERENCES
The app works the same in every region. It is in Spanish and English, and its tax features (Spanish VAT and VERI*FACTU) are designed for businesses in Spain.

6. REGULATED ACTIVITY
Archivum is invoicing software, not a financial or tax service: it does not hold money or file tax returns. Spanish law requires invoicing software makers to publish a statement of compliance, which is available at https://www.archivum.es/declaracion-responsable (issued by ARCHIVUM. VV, S.C., the company behind Archivum).
```

## Privacidad de la app (cuestionario)

¿Recopilas datos de esta app? **Sí.** Para cada tipo: uso **Funcionalidad de la app**,
**vinculado a la identidad del usuario**, **no se usa para rastrear**.

| Tipo de dato | Qué es en Archivum |
|---|---|
| Información de contacto → Nombre | Nombre y apellidos del usuario |
| Información de contacto → Correo electrónico | Correo de la cuenta |
| Información de contacto → Teléfono | Teléfono de clientes y proveedores (opcional) |
| Contenido del usuario → Otro contenido del usuario | Facturas, documentos y fotos que se suben |
| Contenido del usuario → Fotos o vídeos | Fotos de tickets tomadas con la cámara |
| Información financiera → Otra información financiera | Importes de facturas y datos fiscales |
| Identificadores → ID de usuario | Identificador de la cuenta |

No marcar: ubicación, contactos del teléfono, historial de navegación, datos de uso con fines
publicitarios, diagnósticos (la app no lleva Sentry ni analítica).

## Capturas

`capturas/` — 5 imágenes de **1320 × 2868** (iPhone de 6,9"), en este orden:

1. `01-inicio.png` — Tus cobros y documentos de un vistazo
2. `02-subir.png` — Fotografía o sube facturas y tickets
3. `03-biblioteca.png` — Tu archivo, separado en ventas y compras
4. `04-clientes.png` — Clientes y proveedores en un solo sitio
5. `05-buscador.png` — Encuentra cualquier documento al momento

Si App Store Connect rechaza el tamaño («las dimensiones del archivo no son válidas»), hay las mismas imágenes en `capturas-6.3/` (1206 × 2622) y `capturas-6.1/` (1179 × 2556) para la pestaña «iPhone con Dynamic Island (pantalla mediana)», en `capturas-6.7/` (1290 × 2796, iPhone de 6,7") y `capturas-6.5/` (1242 × 2688, iPhone de 6,5"). Se suben en **Distribución → versión → Vista previa y capturas de pantalla de la app**, en la pestaña del tamaño correspondiente.

Son las mismas pantallas que las de Google Play (`docs/play-store/capturas/`), con marco de
iPhone y la barra de estado de iOS en lugar de la de Android. Apple las reescala para los
demás tamaños de iPhone. No hacen falta capturas de iPad: `supportsTablet` es `false`.
