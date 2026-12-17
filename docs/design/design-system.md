# Sistema de diseño

Sistema aprobado en #12 para el checkout móvil con tarjeta. Los valores viven en [`theme.css`](../../apps/web/src/shared/design-system/theme.css) (tokens de Tailwind v4); este documento no los repite: dice qué token usa cada pieza. Si falta un token o un átomo, se bloquea la issue.

Fuente visual: [Design System](https://claude.ai/artifact/3juTgYiPVs94d36JwSo997) (`project/components/<Nombre>/preview.html` y `bundle.css`) y [Vistas](https://claude.ai/artifact/2cvPZ3wndV95fc6V8maEBi) (`project/<pantalla>/m375.dc.html`). Un componente se construye igual a lo que muestran, no solo a lo que dice este documento.

## Principios

- **Mobile-first**: se diseña a 375 px y se prueba a 320 px. Nada genera scroll horizontal.
- **Accesible**: contraste AA, foco siempre visible, áreas táctiles de 44×44 px como mínimo, estados dichos con texto y no solo con color.
- **Sobrio**: fondos blancos y grises claros; `accent-500` (lima) solo para la acción principal; `primary-500/600` para foco y enlaces.
- **De confianza**: montos con cifras tabulares y estados del pago explícitos; ningún botón de pago se pulsa dos veces.

## Tokens

Ver `theme.css`: colores (`primary`, `accent`, `neutral`, `success`, `danger`, `warning`), escala tipográfica (`text-xs` … `text-2xl`), pesos (`regular`, `medium`, `bold`), radios (`sm`, `md`, `lg`, `pill`), sombras (`sm`, `md`, `lg`), breakpoints (`tablet`, `desktop`) y `--spacing` (4 px).

Referencia de uso tipográfico:

| Elemento                                | Token      | Peso    |
| --------------------------------------- | ---------- | ------- |
| Título de página y de resultado         | `text-2xl` | bold    |
| Título de hoja modal, precio de tarjeta | `text-xl`  | bold    |
| Nombre de producto, total               | `text-lg`  | bold    |
| Cuerpo, inputs, botones                 | `text-md`  | regular |
| Etiqueta, descripción, fila de resumen  | `text-sm`  | medium  |
| Ayuda, error, badge                     | `text-xs`  | regular |

Tarjetas y hojas usan `rounded-lg`; botones y badges, `rounded-pill`. Márgenes laterales de 16 px (`p-4`).

## Átomos de la pantalla 1

Todos viven en `apps/web/src/shared/ui/atoms/<Nombre>/` con story (`Atoms/<Nombre>`), spec y barrel. Un átomo no importa moléculas ni plantillas. `Input`, `Select`, `Label`, `Icon` y `CardBrandLogo` llegan con S2 (#125).

### Button

`variant`: `primary` (fondo `accent-500`, texto y borde `neutral-900`; una vez por pantalla), `secondary` (fondo `neutral-900`, texto `accent-500`) y `ghost` (transparente con borde `neutral-900`). `size`: `lg` (48 px, por defecto) y `md` (44 px). `fullWidth` ocupa todo el ancho; en formularios y pies de modal se usa así a 320 px.

Estados: reposo; hover (el primario sube 1 px con `shadow-md`, el secundario pasa a `neutral-700`, el fantasma a `neutral-100`); foco (anillo de 3 px `primary-500` con 2 px de separación); deshabilitado (`neutral-100` con texto `neutral-500`, sin sombra); cargando (`disabled`, `aria-busy="true"` y `Spinner`, para evitar doble clic). `type="button"` por defecto. Textos en gerundio mientras carga («Procesando pago…») y de máximo 24 caracteres.

Tokens: `accent-500`, `neutral-{0,100,500,700,900}`, `primary-500`, `radius-pill`, `shadow-md`, `text-md`, `font-bold`, `duration-fast`.

### Text

`as`: `p` (por defecto), `span`, `h1`, `h2`, `h3`. `size`: `xs` … `2xl` (por defecto `md`). `weight`: `regular`, `medium`, `bold`. `tone`: `default` (`neutral-900`), `muted` (`neutral-500`) y `danger` (`danger-500`). El texto largo se parte (`overflow-wrap: anywhere` en `body`).

### Price

`cents` entero en centavos COP, formateado con `formatCOP` (`$ 113.000`, sin decimales). `size`: `md` (`text-md`), `lg` (`text-xl`, por defecto) y `xl` (`text-2xl`). Negrita, `leading-tight`, `tabular-nums` para que las cifras no salten, y no se parte en líneas.

### Badge

Etiqueta corta de estado. `tone`: `success` (`primary-50` / `primary-700`), `neutral` (`neutral-100` / `neutral-700`), `danger` y `warning` (fondo blanco con borde y texto del color de estado). Siempre lleva texto; `text-xs`, `rounded-pill`, sin salto de línea (el contenedor sí lo hace).

### Spinner

`label` obligatorio: se expone como nombre accesible de un `role="status"`. 20 px, hereda el color del texto (`currentColor`), gira con `animate-spin` y se detiene con `prefers-reduced-motion`.

### Input y Select

`Input` (`forwardRef`): texto, `email`, `tel` y numérico (`inputMode="numeric"`). 48 px de alto mínimo, `text-md` (16 px, iOS no hace zoom), borde `neutral-300`, `rounded-md`. Estados: hover (`neutral-700`), foco (`primary-500` con halo `primary-100` de 3 px), `invalid` (`aria-invalid="true"`, borde y halo `danger-500`), deshabilitado (`neutral-100`, texto `neutral-500`). `withBrand` deja 72 px a la derecha para `CardBrandLogo`. `Select` comparte apariencia y estados con una flecha propia; `invalid` también marca `aria-invalid`.

### Label

`htmlFor` obligatorio; `text-sm`, `font-medium`. `required` agrega un asterisco `danger-500` con `aria-hidden` (no cambia el nombre accesible; el campo lleva `required`). Puede ocupar varias líneas.

### Icon

`name`: `close`, `check`, `error`, `clock`, `truck`, `lock`, `alert`. `size`: `md` (20 px) y `lg` (32 px). SVG inline de trazo 2 px, `currentColor` y `aria-hidden="true"`; si va solo en un botón, el botón lleva `aria-label`.

### CardBrandLogo

`brand`: `VISA` (`aria-label="VISA"`), `MASTERCARD` (`aria-label="Mastercard"`) y `UNKNOWN` (no renderiza nada). SVG inline de 48×30 px, marcadores neutrales.

## Utilidad `font-code`

`apps/web/src/shared/design-system/utilities.css` (importada desde `theme.css`). Pila monoespaciada `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`, `text-sm` y `overflow-wrap: anywhere`. Se usa para la referencia de la transacción; el tema reinicia las familias de Tailwind, así que no existe `font-mono`.

## Utilidad `formatCOP`

`apps/web/src/shared/lib/format-cop/`. `formatCOP(cents)` divide entre 100 y formatea con `Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`. Los montos viajan siempre en centavos.

## Layout móvil

- Una columna, barra superior de 56 px y contenido con padding de 16 px.
- `tablet` (48 rem): productos en grid de 2 columnas.
- `desktop` (64 rem): grid de 3 columnas y contenido centrado a 72 rem como máximo.
- Grid para listas de tarjetas y filas de dos campos; flex para alinear dentro de un componente.

## Accesibilidad

- Contraste: 4,5:1 en texto normal; 3:1 en texto grande, íconos y bordes de controles.
- Foco visible en todo control interactivo.
- Esperas con `aria-busy` y `role="status"`.
- El addon a11y de Storybook no debe marcar violaciones en las stories.

## Moléculas de los campos de pago

Viven en `apps/web/src/shared/ui/molecules/<Nombre>/` con story (`Molecules/<Nombre>`), spec y barrel. No importan `react-hook-form`: el organismo (#127) las conecta.

### FormField

`label`, `hint?`, `error?`, `required?` y un control hijo (`Input`, `Select`) que recibe `id`, `aria-describedby` e `invalid`; también acepta una función cuando el control va dentro de un contenedor. El error (`role="alert"`, ícono `alert`, `danger-500`) reemplaza a la ayuda (`text-xs`, `neutral-500`). Separación `gap-1.5`; los mensajes largos se parten.

### CardNumberField

Número de tarjeta: muestra `formatCardNumber`, emite solo dígitos (máx. 19), `inputMode="numeric"`, `autoComplete="cc-number"` y el `CardBrandLogo` de la marca detectada a la derecha. Ayuda «Aceptamos VISA y Mastercard.».

### ExpiryCvcRow

Dos columnas (`grid-cols-2`, `gap-3`) también a 320 px. «Vence» con máscara `MM/AA` (`1226` → `12/26`, `autoComplete="cc-exp"`) y «CVC» (`autoComplete="cc-csc"`, solo dígitos, máx. 4). Errores por campo con `aria-invalid`.

## Organismos de la pantalla 2

Viven en `apps/web/src/checkout/components/<Nombre>/` con story (`Organisms/<Nombre>`), spec y barrel. Usan `useFormContext`: el formulario padre (#128) es uno solo, con `zodResolver(cardSchema.and(deliverySchema))` y `mode: 'onTouched'`. Las stories y pruebas los envuelven con `FormHarness` (`checkout/testing`). Con `disabled` todos los campos quedan deshabilitados.

### CardForm

`fieldset` «Tarjeta» (`gap-3`): `CardNumberField`, «Nombre en la tarjeta», `ExpiryCvcRow` y «Cuotas» (`Select` con 1, 3, 6 y 12; ayuda «Elige 1, 3, 6 o 12 cuotas.», valor numérico). Reglas y mensajes de `cardSchema`.

### DeliveryForm

`fieldset` «Entrega y contacto» (`gap-3`): nombre completo, correo, celular, dirección y, en dos columnas también a 320 px, ciudad y departamento. Reglas y mensajes de `deliverySchema`.

## Organismos de la pantalla 4

Viven en `apps/web/src/transaction/components/<Nombre>/` con story (`Transaction/<Nombre>`), spec y barrel. Son presentacionales: la pantalla (#144) los conecta al store.

### TransactionResult

Dentro de `CheckoutLayout` (paso «Resultado»). Círculo de 72 px con icono por estado, título (`h2`, `text-2xl`, bold, con el foco al montar y al cambiar de variante), texto y, salvo en `ERROR` y `PENDING` sin timeout, el detalle: «Referencia» (`font-code`), «Monto» (`SummaryRow`) y «Fecha» (hora de Colombia). Pie con «Volver al producto» y, en `DECLINED`/`VOIDED`, «Usar otra tarjeta». En `DECLINED`/`VOIDED` el texto lleva «Motivo:» en negrita; en `PENDING` sin timeout el texto es `role="status"`.

| Estado               | Círculo                               | Icono   |
| -------------------- | ------------------------------------- | ------- |
| `APPROVED`           | `accent-500`, texto `neutral-900`     | `check` |
| `DECLINED`, `VOIDED` | blanco, `danger-500`, anillo de 3 px  | `close` |
| `ERROR`              | `neutral-100`, `danger-500`           | `alert` |
| `PENDING`            | `primary-50`                          | spinner |
| `PENDING` + timeout  | blanco, `warning-500`, anillo de 3 px | `clock` |
