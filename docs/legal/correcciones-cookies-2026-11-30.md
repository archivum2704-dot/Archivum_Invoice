# Política de cookies del 30/11/2026: correcciones para el abogado

La política está publicada en `archivum.es/cookies` desde el 1 de diciembre de
2026, tal cual llegó. Al compararla con lo que hace la web hay cuatro puntos que
no coinciden con el funcionamiento real. El propio apartado 18 exige que el texto
publicado se corresponda con la configuración técnica efectiva, así que conviene
corregirlos en la próxima versión.

## 1. Google Analytics 4 no mide la aplicación privada (apartados 3, 9, 13 y 15)

El texto dice que GA4 mide «el sitio web público y la aplicación web privada».
**No es así: GA4 solo se carga en las páginas públicas**, y solo si se acepta:

- portada (`/`)
- blog (`/blog` y cada artículo)
- páginas legales: `/privacidad`, `/cookies`, `/terminos`,
  `/encargo-tratamiento`, `/declaracion-responsable`
- `/eliminar-cuenta`

Dentro de la aplicación (facturas, documentos, clientes, inicio de sesión…) no se
carga nunca. Si alguien acepta en la portada y luego entra en la aplicación, GA4
queda desactivado y no envía nada. Lo mismo ocurre con Vercel Web Analytics.

El aviso de cookies que ve el usuario ya lo dice así: «Solo en la web pública,
nunca dentro de la aplicación». Hoy la política y el aviso se contradicen.

**Propuesta:** sustituir «el sitio web público y la aplicación web privada» por
«las páginas públicas del sitio web (inicio, blog y páginas legales)» y quitar el
párrafo del apartado 9 sobre la medición en la aplicación privada.

## 2. La base de datos no está en Frankfurt (apartado 17)

El texto dice que la base de datos de Supabase «estará alojada en Frankfurt» para
el lanzamiento. **Hoy está en Virginia del Norte, Estados Unidos (`us-east-1`).**
La migración a Frankfurt está planificada, pero no tiene fecha.

**Propuesta:** describir la situación actual (base de datos en EE. UU.) o dejar
este punto para cuando la migración esté hecha; avisaremos en cuanto ocurra.

## 3. Faltan dos cookies y un almacenamiento local en el inventario (apartado 14)

| Nombre | Tipo | Cuándo se crea | Duración | Para qué |
|---|---|---|---|---|
| `locale` | Cookie propia, preferencia | Solo si el usuario cambia el idioma con el selector (español/inglés) | 1 año | Recordar el idioma elegido |
| `archivum_tax_access` | Cookie propia, técnica | Solo si se marca «Acceso de la Administración tributaria» al iniciar sesión | Sesión (se borra al cerrar el navegador) | Limitar esa sesión a la consulta en solo lectura que exige el RD 1007/2023 (art. 8.4) |
| `archivum_cookie_consent` | `localStorage` (no es cookie) | Al pulsar Aceptar o Rechazar en el aviso | 24 meses; después se vuelve a preguntar | Guardar la elección sobre cookies analíticas |

Ninguna necesita consentimiento: las dos primeras responden a una elección
expresa del usuario o son necesarias para el servicio que pide, y la tercera
guarda precisamente su elección.

## 4. El mecanismo de consentimiento ya existe (apartado 15)

El apartado lo describe en futuro («deberá ofrecer…»). Ya funciona así:

- Aviso con **Aceptar** y **Rechazar** del mismo tamaño y peso visual, en las
  páginas públicas.
- Antes de elegir no se carga GA4 ni se instala ninguna cookie `_ga`.
- Rechazar borra las cookies `_ga` que pudiera haber.
- **«Configurar cookies»**, en el pie de la portada y al principio de
  `/cookies`, vuelve a abrir el aviso para cambiar de opinión.
- La elección se guarda 24 meses (criterio de la AEPD) y se vuelve a preguntar
  si cambia la política de consentimiento.

Se puede describir en presente.

## Para nosotros, no para el abogado

El apartado 17 pide confirmar, antes de que la política entre en vigor, los
contratos de tratamiento de cada proveedor (Supabase, Vercel, Google, Sentry,
Stripe, Resend) y el mecanismo de cada transferencia internacional. Como ya está
publicada, queda como tarea pendiente.
