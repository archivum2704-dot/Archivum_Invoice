// Generado desde el documento del abogado del 30 de noviembre de 2026
// (docs/legal/politica-cookies-2026-11-30.docx). No editar a mano: si cambia el
// texto, se cambia el .docx y se vuelve a generar.
import type { LegalArticle } from '@/components/legal-document'

export const COOKIES: LegalArticle[] = [
  {
    "heading": "1. Responsable",
    "blocks": [
      {
        "type": "p",
        "text": "La presente Política de Cookies regula el uso de cookies y tecnologías similares en el sitio web www.archivum.es y en la aplicación web ARCHIVUM, titularidad de ARCHIVUM.VV, S.C."
      },
      {
        "type": "quote",
        "lines": [
          "Responsable: ARCHIVUM.VV, S.C.",
          "NIF: J93941003",
          "Domicilio: C/ Bajada al Molino, 10 - 3.º A, 09400 Aranda de Duero (Burgos, España)",
          "Correo electrónico: facturas@archivum.es",
          "Sitio web: www.archivum.es"
        ]
      },
      {
        "type": "p",
        "text": "Esta Política complementa la Política de Privacidad de ARCHIVUM, disponible en Ajustes / Legal / Política de Privacidad."
      }
    ]
  },
  {
    "heading": "2. Qué son las cookies y las tecnologías similares",
    "blocks": [
      {
        "type": "p",
        "text": "Las cookies son pequeños archivos o identificadores que pueden almacenarse en el navegador o dispositivo del usuario cuando visita un sitio web. Permiten, entre otras funciones, mantener sesiones, recordar preferencias y medir el uso de un sitio."
      },
      {
        "type": "p",
        "text": "Los sitios web y aplicaciones también pueden utilizar mecanismos equivalentes de almacenamiento o acceso a información del dispositivo, como localStorage, sessionStorage u otros mecanismos del navegador. Esta Política describe dichas tecnologías atendiendo a su finalidad y al régimen jurídico aplicable."
      }
    ]
  },
  {
    "heading": "3. Resumen de tecnologías utilizadas",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza cookies propias necesarias para la autenticación y la seguridad, así como una cookie de preferencia de interfaz que se guarda cuando el usuario la selecciona expresamente."
      },
      {
        "type": "p",
        "text": "ARCHIVUM utiliza también Google Analytics 4 (GA4) con fines analíticos en el sitio web público y en la aplicación web privada. La etiqueta de GA4 permanece desactivada y no se carga hasta que el usuario acepta las cookies analíticas. Si el usuario las rechaza o no ha expresado su consentimiento, GA4 no debe cargarse ni instalar sus cookies."
      },
      {
        "type": "p",
        "text": "GA4 puede utilizar cookies propias, entre ellas _ga y _ga_<container-id>, para distinguir navegadores y conservar el estado de la sesión con fines de medición. Su duración efectiva puede depender de la configuración de la propiedad y del navegador."
      },
      {
        "type": "p",
        "text": "Vercel Web Analytics se utiliza únicamente en páginas públicas —como la página de inicio y las páginas legales— y no se ejecuta dentro de la aplicación privada. Según la configuración descrita, no utiliza cookies ni identificadores persistentes de usuario."
      },
      {
        "type": "p",
        "text": "Sentry se utiliza para la monitorización técnica. La configuración descrita no incluye Session Replay; el seguimiento automático de sesiones del SDK no se ha desactivado expresamente. Stripe Checkout se presta mediante una redirección completa al entorno de Stripe y no instala cookies de Stripe en archivum.es."
      },
      {
        "type": "p",
        "text": "ARCHIVUM no utiliza las cookies analíticas de GA4 con fines publicitarios ni para personalizar publicidad. Si se habilitaran funciones publicitarias, se incorporaran nuevos proveedores o cambiara la finalidad, esta Política y el mecanismo de consentimiento se revisarían antes de su utilización."
      }
    ]
  },
  {
    "heading": "4. Cookies estrictamente necesarias y de preferencia",
    "blocks": [
      {
        "type": "p",
        "text": "Las cookies estrictamente necesarias permiten prestar funcionalidades solicitadas expresamente por el usuario, como autenticarlo, mantener y renovar su sesión, proteger su cuenta, gestionar el acceso a zonas privadas y aplicar medidas de seguridad."
      },
      {
        "type": "p",
        "text": "Estas cookies no requieren consentimiento previo cuando resultan imprescindibles para prestar el servicio solicitado, sin perjuicio del deber de información."
      },
      {
        "type": "p",
        "text": "La cookie de preferencia de interfaz descrita en esta Política solo se escribe como consecuencia de una elección expresa del usuario y se utiliza para recordar esa preferencia limitada."
      },
      {
        "type": "p",
        "text": "Las cookies analíticas de GA4 no son necesarias para prestar el servicio solicitado. Por ello, solo se utilizan después de que el usuario haya aceptado expresamente la categoría analítica."
      }
    ]
  },
  {
    "heading": "5. Cookie de autenticación de Supabase",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza Supabase Auth para gestionar la autenticación. La integración mediante @supabase/ssr utiliza una cookie para almacenar el estado necesario de la sesión autenticada."
      },
      {
        "type": "quote",
        "lines": [
          "Nombre: sb-ddlvrycexamzznwtmchd-auth-token",
          "Si su valor supera el límite técnico de fragmentación de la biblioteca, puede aparecer dividida en cookies con sufijos .0, .1, .2 y sucesivos.",
          "Proveedor: Supabase / ARCHIVUM",
          "Categoría: Técnica y estrictamente necesaria",
          "Finalidad: Identificar y mantener la sesión autenticada, renovarla y permitir el acceso seguro a las funcionalidades de ARCHIVUM.",
          "Duración: 400 días",
          "Path: /",
          "SameSite: Lax",
          "HttpOnly: No",
          "Secure: La biblioteca no incluye expresamente este atributo en la cabecera Set-Cookie; el servicio se presta exclusivamente mediante HTTPS.",
          "Consentimiento: No, cuando sea necesaria para prestar el servicio solicitado."
        ]
      },
      {
        "type": "p",
        "text": "No se utiliza con fines publicitarios ni de analítica."
      }
    ]
  },
  {
    "heading": "6. Cookie archivum_sid",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza archivum_sid para controlar sesiones por dispositivo y aplicar medidas de seguridad vinculadas a la autenticación, incluida la invalidación de una sesión anterior cuando corresponda."
      },
      {
        "type": "quote",
        "lines": [
          "Proveedor: ARCHIVUM",
          "Categoría: Técnica y de seguridad",
          "Finalidad: Control de sesión por dispositivo y aplicación de medidas de seguridad.",
          "Duración: 30 días",
          "Path: /",
          "SameSite: Lax",
          "HttpOnly: Sí",
          "Secure: Sí, en producción",
          "Domain: No se establece; es una cookie host-only vinculada al host que la sirve.",
          "Consentimiento: No, por ser necesaria para la seguridad y gestión de la sesión."
        ]
      },
      {
        "type": "p",
        "text": "No se utiliza para publicidad ni analítica."
      }
    ]
  },
  {
    "heading": "7. Cookie sidebar_state",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza sidebar_state para recordar si el menú lateral se encuentra plegado o desplegado."
      },
      {
        "type": "p",
        "text": "Solo se escribe cuando el usuario pulsa el control correspondiente o utiliza el atajo de teclado Ctrl/Cmd+B. No se instala automáticamente al cargar la página."
      },
      {
        "type": "quote",
        "lines": [
          "Proveedor: ARCHIVUM",
          "Categoría: Preferencia de interfaz",
          "Finalidad: Recordar el estado del menú lateral elegido por el usuario.",
          "Duración: 7 días",
          "Path: /",
          "HttpOnly: No; se gestiona mediante JavaScript en el navegador.",
          "Secure y SameSite: No se establecen expresamente en el código; los navegadores modernos suelen aplicar SameSite=Lax por defecto cuando falta este atributo.",
          "Consentimiento: No, mientras se utilice exclusivamente para recordar la preferencia expresamente seleccionada por el usuario."
        ]
      },
      {
        "type": "p",
        "text": "No se utiliza para seguimiento, publicidad o elaboración de perfiles."
      }
    ]
  },
  {
    "heading": "8. Vercel Web Analytics",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza Vercel Web Analytics para obtener estadísticas agregadas sobre el uso y el rendimiento de las páginas públicas del sitio, como visitas, páginas consultadas e información general sobre navegador, dispositivo, sistema operativo o ubicación aproximada."
      },
      {
        "type": "p",
        "text": "La medición se limita a las páginas públicas, incluidas la página de inicio y las páginas legales. No se ejecuta dentro de la aplicación privada."
      },
      {
        "type": "p",
        "text": "La integración descrita utiliza @vercel/analytics/next sin configuración adicional. Vercel describe este servicio como analítica sin cookies ni identificadores persistentes por usuario. La medición se basa en información de la solicitud y en mecanismos propios de Vercel."
      },
      {
        "type": "p",
        "text": "ARCHIVUM evitará incorporar datos personales innecesarios en URL, eventos u otros datos remitidos a Vercel. La configuración y el funcionamiento efectivo del servicio deberán revisarse si se modifica la integración."
      }
    ]
  },
  {
    "heading": "9. Google Analytics 4",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza Google Analytics 4 (GA4) para medir el uso del sitio web público y de la aplicación web privada. La finalidad es obtener estadísticas de utilización, como páginas consultadas, interacciones, sesiones e información general sobre navegador, dispositivo y ubicación aproximada."
      },
      {
        "type": "p",
        "text": "GA4 solo se activa después de que el usuario acepte expresamente las cookies analíticas. Hasta ese momento, la etiqueta de GA4 debe permanecer bloqueada: no debe cargarse ni enviar datos a Google Analytics ni instalar cookies analíticas. Rechazar las cookies o continuar navegando sin aceptar no equivale a consentir."
      },
      {
        "type": "p",
        "text": "Las cookies habituales de GA4 pueden incluir:"
      },
      {
        "type": "list",
        "items": [
          "_ga: se utiliza para distinguir navegadores o usuarios con fines de medición.",
          "_ga_<container-id>: se utiliza para conservar el estado de la sesión."
        ]
      },
      {
        "type": "p",
        "text": "La duración predeterminada indicada para estas cookies puede ser de hasta dos años. La duración efectiva dependerá de la configuración aplicada a GA4 y de las restricciones que imponga el navegador. ARCHIVUM revisará esos valores en la configuración efectiva de la propiedad."
      },
      {
        "type": "quote",
        "lines": [
          "Proveedor: Google / ARCHIVUM",
          "Categoría: Analítica",
          "Finalidad: Elaborar estadísticas sobre el uso del sitio web público y la aplicación web privada.",
          "Consentimiento: Sí, previo a la carga de GA4 y al uso de cookies analíticas."
        ]
      },
      {
        "type": "p",
        "text": "La medición en la aplicación privada no es necesaria para la autenticación ni para prestar sus funcionalidades. ARCHIVUM evitará enviar a GA4 datos personales innecesarios, como direcciones de correo electrónico, identificadores de cuenta, contenido introducido por el usuario o información sensible en URL, parámetros o eventos."
      },
      {
        "type": "p",
        "text": "La configuración descrita limita GA4 a la finalidad analítica y no contempla el uso de sus datos para publicidad personalizada. Si se vincula GA4 con Google Ads, se activan señales publicitarias o se incorporan cookies adicionales, esta Política y el consentimiento deberán revisarse antes de activar esas funciones."
      },
      {
        "type": "p",
        "text": "El plazo de conservación de los datos de medición dentro de la propiedad de Google Analytics se configura por separado de la duración de las cookies. La Política de Privacidad deberá informar del plazo efectivamente configurado cuando corresponda."
      }
    ]
  },
  {
    "heading": "10. Sentry",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM incorpora Sentry para detectar, registrar y analizar errores, incidencias y problemas de funcionamiento. La configuración descrita no incluye Session Replay y no consta activada la opción sendDefaultPii: true."
      },
      {
        "type": "p",
        "text": "Sentry puede tratar datos técnicos necesarios para diagnosticar incidencias, como errores, excepciones, trazas, URL e información del navegador o dispositivo. El seguimiento automático de sesiones del SDK no se ha desactivado expresamente y, por ello, ARCHIVUM no afirma de forma categórica que el servicio no acceda a mecanismos de almacenamiento del navegador distintos de las cookies."
      },
      {
        "type": "p",
        "text": "La configuración deberá limitar la información remitida a Sentry a la necesaria para seguridad, mantenimiento y diagnóstico técnico. La base jurídica y, en su caso, la aplicación de las reglas sobre acceso al dispositivo deberán revisarse conforme al funcionamiento efectivo y a la documentación contractual y técnica vigente."
      }
    ]
  },
  {
    "heading": "11. Stripe Checkout",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM utiliza Stripe para gestionar determinados pagos y suscripciones. El servidor crea una sesión de Stripe Checkout y el usuario es redirigido a checkout.stripe.com para completar la operación. No se utilizan Stripe Elements ni otros componentes de pago embebidos en archivum.es."
      },
      {
        "type": "p",
        "text": "Por tanto, Stripe no instala cookies en archivum.es. Durante el pago puede utilizar cookies u otras tecnologías en sus propios dominios para prestar el servicio, proteger la operación y prevenir el fraude. Estas tecnologías se rigen por las políticas de Stripe y no forman parte del inventario de cookies instaladas en el dominio de ARCHIVUM."
      },
      {
        "type": "p",
        "text": "La información relativa a Stripe como proveedor que trata datos vinculados al pago debe recogerse, cuando proceda, en la Política de Privacidad de ARCHIVUM."
      }
    ]
  },
  {
    "heading": "12. Aplicación móvil",
    "blocks": [
      {
        "type": "p",
        "text": "La aplicación móvil nativa de ARCHIVUM no utiliza cookies de navegador. La incorporación de GA4 descrita en esta Política se refiere al sitio web público y a la aplicación web privada, no a la aplicación móvil nativa."
      },
      {
        "type": "p",
        "text": "La aplicación móvil utiliza los siguientes mecanismos de almacenamiento local:"
      },
      {
        "type": "list",
        "items": [
          "expo-secure-store para conservar la sesión de Supabase mediante Keychain de iOS o Keystore de Android, con cifrado proporcionado por el sistema operativo.",
          "AsyncStorage para el identificador de sesión por dispositivo, la preferencia de idioma, la preferencia de notificaciones y los indicadores de tutorial ya visto."
        ]
      },
      {
        "type": "p",
        "text": "La información de AsyncStorage permanece en el dispositivo salvo que una funcionalidad concreta requiera su comunicación al servicio. Estos mecanismos no son cookies ni almacenamiento de navegador, pero se describen por transparencia."
      },
      {
        "type": "p",
        "text": "Si en el futuro se incorpora Google Analytics para la aplicación móvil, esta Política y la información sobre tratamiento de datos deberán revisarse."
      }
    ]
  },
  {
    "heading": "13. Categorías y servicios no utilizados",
    "blocks": [
      {
        "type": "p",
        "text": "Según la configuración comunicada, ARCHIVUM no utiliza cookies publicitarias, de remarketing o destinadas a personalizar publicidad según el comportamiento de navegación."
      },
      {
        "type": "p",
        "text": "La analítica de GA4 se limita a medir el uso del sitio web público y de la aplicación web privada y requiere consentimiento previo. Vercel Web Analytics se limita a páginas públicas y se describe en el apartado 8."
      },
      {
        "type": "p",
        "text": "Si se incorporan nuevas cookies, tecnologías, finalidades o proveedores, esta Política y el mecanismo de consentimiento se actualizarán antes de utilizarlos cuando resulte exigible."
      }
    ]
  },
  {
    "heading": "14. Inventario de cookies instaladas en archivum.es",
    "blocks": [
      {
        "type": "p",
        "text": "El inventario se revisará cuando cambie la configuración técnica, se incorporen nuevos proveedores o se añadan cookies o tecnologías similares. Las cookies analíticas de GA4 solo se utilizarán después de que el usuario las acepte."
      },
      {
        "type": "table",
        "head": [
          "Cookie",
          "Proveedor",
          "Categoría",
          "Finalidad",
          "Duración",
          "Consentimiento"
        ],
        "rows": [
          [
            "sb-ddlvrycexamzznwtmchd-auth-token y fragmentos .0, .1, .2…",
            "Supabase / ARCHIVUM",
            "Técnica y necesaria",
            "Mantener el estado de la sesión autenticada",
            "400 días",
            "No"
          ],
          [
            "archivum_sid",
            "ARCHIVUM",
            "Técnica y de seguridad",
            "Control de sesión por dispositivo y seguridad",
            "30 días",
            "No"
          ],
          [
            "sidebar_state",
            "ARCHIVUM",
            "Preferencia de interfaz",
            "Recordar el estado del menú lateral elegido por el usuario",
            "7 días",
            "No, cuando responde a la elección expresa del usuario"
          ],
          [
            "_ga",
            "Google Analytics 4 / Google",
            "Analítica",
            "Distinguir navegadores o usuarios con fines de medición",
            "Predeterminada: hasta 2 años; puede variar por configuración y navegador",
            "Sí, antes de cargar GA4"
          ],
          [
            "_ga_<container-id>",
            "Google Analytics 4 / Google",
            "Analítica",
            "Conservar el estado de la sesión con fines de medición",
            "Predeterminada: hasta 2 años; puede variar por configuración y navegador",
            "Sí, antes de cargar GA4"
          ]
        ]
      },
      {
        "type": "p",
        "text": "El inventario anterior no incluye cookies que pudieran establecerse en dominios de terceros durante el uso de servicios externos, como Stripe Checkout. Estas se rigen por las políticas de dichos proveedores."
      }
    ]
  },
  {
    "heading": "15. Consentimiento y gestión de preferencias",
    "blocks": [
      {
        "type": "p",
        "text": "Las cookies estrictamente necesarias descritas en esta Política pueden utilizarse sin consentimiento previo cuando resulten imprescindibles para prestar el servicio solicitado. Las cookies de GA4 requieren consentimiento previo."
      },
      {
        "type": "p",
        "text": "Antes de que el usuario acepte las cookies analíticas, GA4 debe permanecer desactivado: no se cargarán sus etiquetas, no se instalarán sus cookies y no se enviarán datos de medición a Google Analytics. Si el usuario rechaza las cookies analíticas o no realiza ninguna elección, GA4 seguirá desactivado."
      },
      {
        "type": "p",
        "text": "El mecanismo de consentimiento deberá ofrecer opciones claras para aceptar y rechazar las cookies analíticas, así como permitir consultar o configurar las preferencias. Aceptar y rechazar deberán presentarse de forma clara y equivalente. La mera navegación, la inactividad o continuar usando el sitio no constituirán por sí solas consentimiento."
      },
      {
        "type": "p",
        "text": "El usuario podrá cambiar o retirar su consentimiento mediante el mecanismo de gestión de preferencias que ARCHIVUM mantenga accesible. Retirar el consentimiento impedirá usos posteriores de GA4; la retirada no afecta a la licitud del tratamiento realizado antes de ella."
      },
      {
        "type": "p",
        "text": "ARCHIVUM conservará, cuando corresponda, la información necesaria para acreditar la elección del usuario y aplicará la configuración resultante en el sitio público y en la aplicación web privada."
      }
    ]
  },
  {
    "heading": "16. Gestión desde el navegador",
    "blocks": [
      {
        "type": "p",
        "text": "El usuario puede consultar, bloquear o eliminar cookies mediante las opciones de privacidad y seguridad de su navegador. La eliminación o desactivación de cookies estrictamente necesarias puede impedir el inicio o mantenimiento de sesión y el acceso a determinadas funciones privadas."
      },
      {
        "type": "p",
        "text": "La configuración del navegador puede servir para bloquear o borrar cookies, pero no sustituye al mecanismo de consentimiento de ARCHIVUM cuando este resulte obligatorio."
      }
    ]
  },
  {
    "heading": "17. Proveedores, ubicación y transferencias internacionales",
    "blocks": [
      {
        "type": "p",
        "text": "Para el lanzamiento de la aplicación, el proyecto de base de datos de Supabase utilizado por ARCHIVUM estará alojado en Frankfurt, Alemania. La ubicación regional de la base de datos no implica por sí sola que todos los tratamientos, accesos de soporte, servicios auxiliares o transferencias de los proveedores tengan lugar exclusivamente en la Unión Europea."
      },
      {
        "type": "p",
        "text": "Las funciones de Vercel están configuradas en la región iad1 (Washington D. C., Estados Unidos), según la información técnica facilitada para el proyecto. Google Analytics, Vercel, Sentry y otros proveedores pueden tratar datos o permitir accesos desde países fuera del Espacio Económico Europeo, dependiendo de los servicios y configuraciones aplicables."
      },
      {
        "type": "p",
        "text": "Antes de la entrada en vigor de esta Política, ARCHIVUM deberá confirmar en los contratos y acuerdos de tratamiento de cada proveedor las entidades que intervienen, los países desde los que se presta el servicio y el mecanismo aplicable a cualquier transferencia internacional, como una decisión de adecuación, cláusulas contractuales tipo u otra garantía válida."
      },
      {
        "type": "p",
        "text": "La información específica sobre proveedores, tratamientos de datos personales y transferencias internacionales se recogerá también, cuando proceda, en la Política de Privacidad de ARCHIVUM."
      }
    ]
  },
  {
    "heading": "18. Actualización de la Política",
    "blocks": [
      {
        "type": "p",
        "text": "ARCHIVUM podrá actualizar esta Política cuando cambien las cookies, tecnologías, proveedores, finalidades o requisitos legales aplicables. La fecha de la última actualización se indicará al inicio del documento."
      },
      {
        "type": "p",
        "text": "La versión publicada deberá corresponderse con la configuración técnica efectiva del sitio web, la aplicación web y la aplicación móvil, incluidos el comportamiento del mecanismo de consentimiento y el bloqueo de GA4 antes de la aceptación."
      }
    ]
  },
  {
    "heading": "19. Contacto",
    "blocks": [
      {
        "type": "p",
        "text": "Para consultas sobre esta Política o sobre el uso de cookies y tecnologías similares, puede contactar con ARCHIVUM.VV, S.C. en:"
      },
      {
        "type": "quote",
        "lines": [
          "Correo electrónico: facturas@archivum.es",
          "Dirección postal: C/ Bajada al Molino, 10 - 3.º A, 09400 Aranda de Duero (Burgos, España)"
        ]
      }
    ]
  }
]
