# Corrección de Bugs de la App Financiera

## Objetivo

Analiza el código existente de la aplicación, identifica los componentes, rutas, controladores/servicios, modelos de datos y flujos involucrados, y corrige los siguientes bugs priorizando la integridad financiera y los errores críticos en producción.

**Reglas generales:**
- Reutilizar la arquitectura y los patrones existentes.
- No modificar funcionalidades ajenas a estos bugs ni desarrollar funcionalidades nuevas no solicitadas aquí.
- Evitar duplicar movimientos, alterar saldos incorrectamente o generar inconsistencias entre cuentas, préstamos y transacciones.
- Verificar cálculos, validaciones y manejo de errores tanto en backend como en frontend.
- Añadir o actualizar pruebas para cada corrección.
- No asumir reglas de negocio ambiguas sin documentar o confirmar previamente antes de cambios irreversibles.

---

## 1. BUGS Y CORRECCIONES

### BUG-01. Al realizar un préstamo desde una cuenta, no se descuenta el saldo de la cuenta de origen
**Prioridad:** P0 — Crítica.

**Problema:** Al registrar un préstamo otorgado desde una cuenta de origen, el saldo de dicha cuenta no se resta correctamente.

**Requerimientos:**
- Revisar el flujo de creación/registro de préstamos y su vinculación con la cuenta de origen y la transacción generada.
- Descontar el monto del préstamo del saldo de la cuenta de origen de forma atómica/consistente.
- Evitar dobles descuentos si se reintenta o actualiza el formulario.

**Criterios de aceptación:**
- Al registrar un préstamo desde una cuenta, el saldo de la cuenta de origen disminuye exactamente por el monto prestado.
- Se genera/vincula correctamente la transacción correspondiente y el saldo persiste al recargar la app.

### BUG-02. Al registrar el cobro de una deuda/préstamo, el saldo no se suma a la cuenta de origen
**Prioridad:** P0 — Crítica.

**Problema:** Al registrar el cobro (total o parcial) de una deuda en la que el usuario prestó dinero, el monto cobrado no se suma al saldo de la cuenta de origen correspondiente.

**Requerimientos:**
- Revisar el flujo de registro de cobros de préstamos/deudas y la selección/resolución de la cuenta de destino/origen.
- Sumar el importe cobrado al saldo de la cuenta correspondiente y actualizar el estado/saldo pendiente del préstamo.
- Evitar duplicar el abono al reintentar o recargar.

**Criterios de aceptación:**
- Al registrar un cobro, el saldo de la cuenta aumenta por el importe cobrado y el saldo pendiente de la deuda disminuye acorde.
- Los cambios persisten tras recargar la aplicación.

### BUG-03. Al editar un préstamo, no se actualiza la transacción relacionada
**Prioridad:** P1 — Alta.

**Problema:** Cuando se edita la información de un préstamo existente, la transacción generada originalmente al registrar el préstamo no se actualiza para reflejar los cambios.

**Requerimientos:**
- Localizar la relación entre el préstamo y su transacción vinculada (monto, fecha, descripción/cuenta o metadatos según el modelo actual).
- Sincronizar los campos correspondientes en la transacción vinculada y recalcular de forma segura el impacto en el saldo de la cuenta asociada sin duplicar movimientos.

**Criterios de aceptación:**
- Editar un préstamo actualiza de forma consistente la transacción asociada.
- Los saldos de las cuentas involucradas reflejan correctamente la edición sin duplicados ni inconsistencias al recargar.

### BUG-04. Error 500 / Internal Server Error y fallo de fetch en la sección «Compartido» en producción
**Prioridad:** P0 — Crítica.

**Problema:** Al navegar a la sección «Compartido» en producción, la aplicación devuelve `Internal Server Error` (`500`) y se registran errores de `fetch` en la consola del navegador para los recursos/endpoints `friends`, `shared-accounts`, `peer-loans` y `shared-goals`.

**Requerimientos:**
- Inspeccionar los endpoints, controladores, consultas a BD, serialización y manejo de errores relacionados con `friends`, `shared-accounts`, `peer-loans` y `shared-goals`.
- Corregir las causas del error `500` (por ejemplo: consultas fallidas, relaciones nulas/faltantes, migraciones/esquema, variables de entorno o respuestas mal formadas) y asegurar respuestas HTTP adecuadas y manejo de errores en el frontend.

**Criterios de aceptación:**
- Acceder a la sección «Compartido» en producción no arroja `500 Internal Server Error`.
- Las peticiones a `friends`, `shared-accounts`, `peer-loans` y `shared-goals` responden correctamente sin errores de `fetch` en consola.

### BUG-05. Ajuste de contenido móvil, desborde lateral en notch (ej. iPhone 12) y botones no presionables
**Prioridad:** P1 — Alta.

**Problema:** En pantallas móviles (como iPhone 12), el contenido no se adapta bien, el menú de hamburguesa y la `navbar` superior quedan desplazados hacia los lados/área del *notch* y los botones no se pueden presionar correctamente.

**Requerimientos:**
- Revisar estilos responsivos, `viewport`, `safe-area-inset` (`env(safe-area-inset-top)`, `left`, `right`), `z-index`, `overflow` y áreas clicables (`pointer-events`, superposición de capas o márgenes negativos).
- Ajustar la `navbar` superior, el botón de menú de hamburguesa y el contenedor principal para que queden dentro del área visible y segura en dispositivos móviles.

**Criterios de aceptación:**
- En vistas móviles (incluyendo resolución de iPhone 12), la `navbar` superior y el menú de hamburguesa se ubican correctamente sin invadir el *notch* ni desbordarse.
- Todos los botones de navegación y acciones son visibles y presionables sin obstrucciones.

### BUG-06. Modo claro incorrecto en la modal de registro de cobro
**Prioridad:** P2 — Media.

**Problema:** La modal de registro de cobro no aplica o ajusta correctamente los estilos del modo claro.

**Requerimientos:**
- Inspeccionar los estilos, tokens de tema/variables CSS y clases de modo claro/oscuro en la modal de registro de cobro.
- Corregir fondos, textos, bordes, inputs y contrastes para que se vean legibles y coherentes en modo claro.

**Criterios de aceptación:**
- Al usar la aplicación en modo claro, la modal de registro de cobro muestra colores, contrastes y controles correctamente adaptados.

---

## 2. ORDEN DE IMPLEMENTACIÓN SUGERIDO
1. `BUG-04`: Error 500 y `fetch` en «Compartido» (`friends`, `shared-accounts`, `peer-loans`, `shared-goals`).
2. `BUG-01` y `BUG-02`: Descuento en préstamo y suma al cobrar deuda/préstamo.
3. `BUG-03`: Sincronización de transacción relacionada al editar un préstamo.
4. `BUG-05`: Adaptación móvil, *notch* y accesibilidad táctil en `navbar` y menú hamburguesa.
5. `BUG-06`: Ajuste de modo claro en la modal de registro de cobro.

---

## 3. VALIDACIÓN TÉCNICA OBLIGATORIA
- Revisar el flujo completo de cada bug desde la UI hasta la persistencia en base de datos.
- Comprobar cálculos de saldos, pagos parciales, ediciones y recargas de página.
- Probar vistas móviles y escritorio, así como modo claro y oscuro donde aplique.
- Ejecutar la suite de pruebas existente y agregar pruebas nuevas para los casos corregidos.

---

## 4. CIERRE, RESUMEN Y ACTUALIZACIÓN DE «ÚLTIMAS NOVEDADES» (OBLIGATORIO)

Al finalizar la implementación y validación de estas correcciones de bugs:
1. **Genera un resumen detallado de cambios realizados** (identificador del bug, causa raíz, archivos modificados, solución aplicada y pruebas/verificaciones realizadas).
2. **Actualiza la información de la sección y modal de «Últimas novedades»** en la aplicación para reflejar estas correcciones de forma clara y alineada con el formato/estructura existente de novedades.
3. **Entrega el reporte final** indicando los archivos modificados (incluyendo los de «Últimas novedades») y cualquier punto pendiente de validación.