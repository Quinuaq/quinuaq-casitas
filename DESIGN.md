---
name: "Casitas QuinuaQ"
description: "Hospitalidad de Quinua: fotografía propia, diseño sobrio y reserva directa."
colors:
  paper: "#fcfcfa"
  ink: "#28352f"
  muted: "#59635d"
  accent: "#173e32"
  clay: "#173e32"
  line: "#d6dbd4"
  stone: "#f1f2ee"
  dark: "#173e32"
  gold: "#e3e8df"
  ink-hover: "#2d5445"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(48px,5vw,72px)"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-.025em"
  headline:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(42px,4.15vw,60px)"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-.025em"
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "32px"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-.025em"
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.75
  label:
    fontFamily: "Manrope, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.75
  action:
    fontFamily: "Manrope, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.75
  navigation:
    fontFamily: "Manrope, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.75
rounded:
  square: "0"
spacing:
  12: "12px"
  16: "16px"
  20: "20px"
  24: "24px"
  28: "28px"
  32: "32px"
  40: "40px"
  48: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.paper}"
    typography: "{typography.action}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  button-light:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.accent}"
    typography: "{typography.action}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  button-outline:
    backgroundColor: "{colors.stone}"
    textColor: "{colors.accent}"
    typography: "{typography.action}"
    rounded: "{rounded.square}"
    padding: "14px 22px"
  navigation:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.navigation}"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    height: "45px"
  choice:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "10px 0"
---

# Design System: Casitas QuinuaQ

## Overview

**Creative North Star: "Hospitalidad de Quinua"**

La fotografía del lugar, el logo original y una tipografía editorial presentan la identidad de QuinuaQ. El fondo casi blanco y el verde profundo dan espacio a los platos, las mesas, el paisaje y la escuela. Las acciones de reserva tienen una jerarquía clara y mantienen visible la atención personal del equipo.

El sistema público utiliza dos familias locales, controles rectangulares, estados de foco visibles y movimiento breve. Marca y reserva directa tienen la misma prioridad. Los textos nombran lugares, capacidades y servicios concretos; las fotografías externas de las referencias no se reutilizan.

**Key Characteristics:**

- Logos originales y fotografías propias.
- Serif editorial para títulos; sans serif para lectura y acciones.
- Superficies claras y verde de marca.
- Acciones directas, capacidad y precio legibles.
- Movimiento contenido y preferencia de movimiento reducido.

## Colors

### Primary

El verde de empresa distingue acciones, selección y superficies oscuras. La tinta de lectura es un verde grisáceo más neutro.

### Neutral

El fondo casi blanco, el panel claro y el texto secundario separan funciones sin añadir cajas decorativas. Los valores del frontmatter se extraen de los estilos actuales. Las rampas del sidecar son ayudas de documentación, no colores adicionales usados en la web.

## Typography

**Display Font:** Cormorant Garamond, servida localmente.

**Body Font:** Manrope, servida localmente.

Títulos con interletraje compacto y sin mayúsculas ornamentales. Cuerpo de 16px; etiquetas y notas de al menos 13px en las nuevas composiciones. La portada utiliza una escala propia: 72px en escritorio y 42–52px en móvil. Los títulos de las filas de estancia son menores que los titulares de sección.

**The Two Voices Rule.** La serif presenta la experiencia; la sans serif facilita orientación, fechas y precios.

## Layout

El contenedor público tiene un máximo de 1280px y márgenes de 56px en escritorio, 36px hasta 1150px y 20px hasta 760px. La cabecera fija al desplazarse mide 96px en escritorio y 76px en móvil. El menú sustituye los enlaces de escritorio hasta 1150px. La consulta de fechas queda inmediatamente debajo de la fotografía: llegada y salida comparten fila en móvil; huéspedes y búsqueda ocupan filas completas. Las opciones de estancia se comparan en filas junto a una fotografía real de la terraza. Las tarifas del dúplex incorporan el grupo seleccionado.

La composición concreta pertenece al contrato de superficie. El sistema público de Casitas no modifica la interfaz de administración. Los efectos de entrada y cambios de selección son breves; los contenidos permanecen accesibles y el movimiento se desactiva cuando el visitante lo solicita.

## Elevation & Depth

Las superficies principales son planas y no llevan sombras decorativas. La fotografía y el contraste tonal construyen profundidad. Un oscurecimiento localizado protege el texto cuando se superpone a la fotografía.

## Shapes

Controles rectangulares, imágenes sin redondeo y líneas finas para separar precios, filtros o campos. Las flechas son SVG compartidos.

## Components

### Buttons

Acciones verdes, claras y secundarias con foco visible, cambio de color al pasar el puntero y respuesta breve al pulsar. La flecha se desplaza ligeramente. La acción de reserva permanece visible en la navegación móvil.

### Inputs / Fields

Etiquetas visibles y controles nativos de fecha y selección. El grupo, las fechas y el desglose de precio acompañan la reserva. La confirmación del equipo se explica junto a la acción.

### Navigation

Logo original centrado, enlaces breves y menú mediante diálogo en móvil. El diálogo contempla cierre, foco y bloqueo de desplazamiento del fondo.

### Choices / Comparison

Opciones de texto con selección subrayada. La comparación usa tipografía y espacio: nombre, capacidad, tarifa y acción. El catálogo conserva sus filtros y las páginas de detalle mantienen el desglose de la estancia.

## Do's and Don'ts

### Do:

- Do conservar el logo original y sus proporciones.
- Do vincular cada tarifa a la capacidad indicada y a sus condiciones.
- Do mostrar etiquetas, foco visible y estados de selección.
- Do usar fotografías verificadas del lugar e identificar las imágenes referenciales.

### Don't:

- Don’t inventar premios, reseñas, servicios o datos comerciales.
- Don’t añadir emojis, etiquetas ornamentales o iconos hechos con caracteres.
- Don’t imponer la composición de una portada a todas las páginas.
