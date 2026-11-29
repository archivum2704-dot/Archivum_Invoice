# Prueba de carga: ¿qué pasa con muchos usuarios a la vez?

`archivum-load.js` usa [k6](https://k6.io), la herramienta estándar para esto
(gratis, de Grafana). Simula visitantes y usuarios con sesión a la vez y dice
cuánto tardan las respuestas y cuántas fallan.

**Solo hace lecturas.** No emite facturas ni crea nada: una factura emitida es
inalterable y entra en la cadena VERI\*FACTU.

## 1. Instalar k6 (una vez)

- Windows: `winget install k6 --source winget`
- Mac: `brew install k6`

No se puede lanzar desde la nube de Claude: tiene que ser desde un ordenador.

## 2. Solo la parte pública (sin cuenta)

```bash
k6 run apps/web/scripts/load/archivum-load.js
```

Portada, blog, login y sitemap con 20 visitantes a la vez durante 2 minutos.

## 3. Con usuarios dentro de la app

Hace falta una **cuenta de pruebas** con su propia organización y algunos
documentos, clientes y productos. **No uses la tuya ni la de un cliente**:
Archivum permite una sola sesión por cuenta, así que la prueba te cerraría la
sesión.

```bash
k6 run -e SUPABASE_URL=https://ddlvrycexamzznwtmchd.supabase.co -e SUPABASE_ANON_KEY=<clave anon> -e TEST_EMAIL=<correo de pruebas> -e TEST_PASSWORD=<contraseña> apps/web/scripts/load/archivum-load.js
```

La clave anon es pública (Supabase → Project Settings → API → `anon`). No pegues
la `service_role`.

## 4. Más carga

`-e PERFIL=medio` (60 visitantes + 30 usuarios, 3 min) o `-e PERFIL=fuerte`
(150 + 75, 5 min). Empieza siempre por el suave.

## Cómo leer el resultado

Al final k6 muestra un resumen. Lo importante:

| Línea | Bien | Mal |
|---|---|---|
| `http_req_duration ... p(95)` | por debajo de 1,5 s | por encima: va lento con esa carga |
| `http_req_failed` | 0,00 % – 1 % | más: hay errores (mira qué `check` falla) |
| `checks` | cerca del 100 % | qué página o consulta no responde 200 |

Las marcas ✓ / ✗ junto a `thresholds` dicen si se cumplen los dos objetivos.

## Antes de lanzar el perfil fuerte

- **Vercel Hobby** tiene un cupo mensual de ejecuciones de funciones; cada página
  de la web cuenta. Una prueba fuerte de 5 minutos son decenas de miles.
- **Supabase**: todas las consultas van a la base de datos de producción. Hazlo
  a una hora tranquila y avisa si hay clientes trabajando.
- Si algo falla con el perfil suave, para y mándame el resumen antes de subir.
