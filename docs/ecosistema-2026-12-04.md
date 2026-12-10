# Ecosistema Mama Alice · QuinuaQ — arquitectura y mejoras

Documento de apoyo para la sustentación de prácticas. Fecha: 4 de diciembre de 2026.

## 1. Las tres webs son un solo ecosistema

| Sitio                   | Qué es                                                                             | Relación                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **ONG Mama Alice**      | ONG de Ayacucho (desde 2005): educación, apoyo psicosocial y trabajo con familias. | Dueña del centro de formación.                                                                |
| **Restaurante QuinuaQ** | Restaurante campestre en Lorenzayocc, Quinua.                                      | Es el Hospitality Training Center (HTC) de Mama Alice: los aprendices cocinan y atienden ahí. |
| **Casitas QuinuaQ**     | Alojamiento en el mismo valle, con reservas y panel de gestión (PMS).              | Genera ingresos y da práctica real de hostelería.                                             |

Los tres sitios se enlazan entre sí: el pie de Mama Alice incluye "Nuestro ecosistema" y las páginas de inicio y Hospitality tienen la sección "De la formación al empleo". El restaurante y Casitas enlazan a Mama Alice.

## 2. Arquitectura de cada proyecto

|            | Mama Alice                                          | Restaurante                              | Casitas                                                  |
| ---------- | --------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------- |
| Necesidad  | Contenido institucional bilingüe y transparencia    | Contenido, carta y reservas por WhatsApp | Reservas, pagos, calendario, canales y panel             |
| Tecnología | **Astro 7** (sitio estático)                        | **Next.js 16** (páginas estáticas)       | **TanStack Start + Supabase** (servidor + base de datos) |
| Datos      | `src/data/organizacion.ts` con fuente de cada cifra | `lib/site.ts`                            | PostgreSQL con RLS, funciones y triggers                 |
| Hosting    | Vercel                                              | Vercel                                   | Cloudflare Workers                                       |
| Pruebas    | 39 (Playwright, escritorio y móvil)                 | 16                                       | 20 públicas + migraciones probadas en PGlite             |

**Por qué tres tecnologías:** cada una responde a lo que el sitio necesita. Mama Alice solo publica contenido: un sitio estático es lo más rápido, barato y seguro. Casitas maneja dinero y datos personales: necesita base de datos, autenticación con verificación en dos pasos y reglas de acceso por rol.

## 3. Qué se mejoró en esta ronda

### Mama Alice — migración a Astro

- **Antes:** 18 archivos HTML (español e inglés) con cabecera, pie y panel insertados por JavaScript, CSS minificado desactualizado y 6 librerías externas.
- **Ahora:** una plantilla común. La navegación está en el HTML, las imágenes se optimizan solas (AVIF/WebP) y las fuentes y librerías se sirven desde el propio dominio.
- **Datos corregidos con fuente:**

| Dato                   | Antes                                                                   | Ahora (fuente)                                                                       |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Cifras de portada      | "+20,000 niños", "85% inserción", "+500 familias" (sin fuente)          | 341 estudiantes, 83% de promoción, 18 egresados del HTC (memoria anual 2025)         |
| Distribución de fondos | 45/20/18/12/5 % y "88% directo" (inventados)                            | Calculada del presupuesto 2025: administración 8,7 % (informe financiero 2025)       |
| Testimonios            | "María C.", "David S.", "Carlos M." (inventados)                        | Rubia Korstanje, Femke van Liere y Lot Fouquet (publicados por la ONG)               |
| Contacto               | "Jr. Lima 123", "+51 66 123 456"                                        | Jr. Callao 357, (066) 317963, 975 050 260 (sitio oficial)                            |
| Cuenta BCP             | 220-1719889036-24 (mal escrita)                                         | 2201719889036 · CCI 00222000171988903624                                             |
| Donación               | Formulario que pedía tarjeta y CVC y decía "pago seguro" (era una demo) | Datos bancarios con botón de copiar y aviso por correo; no se piden datos de tarjeta |
| Imágenes               | 4 fotos generadas con IA, una presentada como la fundadora              | Fotos reales de la ONG                                                               |
| Aliados del HTC        | 5 empresas sin verificar                                                | Fundaciones aliadas reales (Kinderen van de Zon, Wilde Ganzen, etc.)                 |
| Mapa "24 comunidades"  | Sin fuente                                                              | Lugares documentados: Keiko Sofía y 11 de Junio, Yanama, Quinua y Lorenzayocc        |
| Aviso de cookies       | Mencionaba una analítica que no existía                                 | Eliminado (el sitio no usa cookies)                                                  |

- **Mediciones:**

|                                | Antes   | Después |
| ------------------------------ | ------- | ------- |
| Peso de la portada en móvil    | 2,4 MB  | 0,27 MB |
| Peso de "Nosotros"             | 6,5 MB  | 0,6 MB  |
| Contraste del texto secundario | 3,2 : 1 | 5,8 : 1 |

- **Errores corregidos del original:**
  - un `<div>` sin cerrar en "About" (inglés) que rompía la grilla del equipo;
  - un CSS con reglas rotas;
  - el menú móvil y el panel, que eran accesibles con el teclado estando ocultos.

### Restaurante QuinuaQ

- **Video de portada:** 12,9 MB para todos → 1,9 MB en móvil y 3,7 MB en escritorio. Se quitó el logo incrustado en el video.
- **Pausa del video:** botón para pausarlo (exigido por WCAG 2.2.2) y respeto de "reducir movimiento".
- **Interfaz:** se quitaron las flechas decorativas que parecían botones de un carrusel.
- **SEO:** URL canónica en cada página y datos estructurados de restaurante (horario, dirección, carta y reservas).

### Casitas QuinuaQ

- **Fotos:** versiones WebP de 640 y 1280 px con `srcset`. El listado pasó de 946 KB a 343 KB.
- **SEO y accesibilidad:** URL canónica en todas las páginas públicas y orden correcto de los títulos (el pie usaba `h4` sin `h2`/`h3` previos).
- **Ronda anterior (panel):**
  - roles de gerencia y recepción;
  - reportes con exportación a Excel;
  - edición de reservas;
  - gestión del equipo;
  - tarea programada única.

## 4. Principio aplicado: ningún dato sin fuente

En una ONG, la credibilidad es el producto. Cada cifra pública sale de un documento de la organización: la memoria anual, el informe financiero, el dictamen de auditoría o su sitio oficial. Las cifras viven en un solo archivo y las páginas las leen de ahí. Una prueba automática falla si vuelve a aparecer alguna de las cifras inventadas.

## 5. Preguntas probables del jurado

- **¿De dónde salen las cifras?** Memoria anual 2025 y Financial Report 2025 de la ONG. Cada dato tiene su fuente anotada en `organizacion.ts` y citada en la página.
- **¿Por qué no hay pasarela de pago?** Una pasarela requiere un contrato de la ONG con el procesador de pagos. Mientras tanto, mostrar un formulario de tarjeta falso sería engañoso, así que se publican los datos bancarios oficiales.
- **¿Cómo se garantiza que no se rompa?** Hay 75 pruebas automáticas entre los tres sitios, además de compilación y verificación de tipos sin errores.
- **¿Es seguro el panel de Casitas?** El acceso se valida en la base de datos (RLS), con verificación en dos pasos y roles. Las cabeceras de seguridad están activas y el panel no se guarda en caché.
- **¿Por qué la web de Mama Alice es una "propuesta"?** El sitio oficial (mamaalice.org) lo administra otra empresa. Este rediseño está identificado como práctica profesional en el pie de cada página.
