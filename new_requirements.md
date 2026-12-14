# Nuevas Funcionalidades de la App Financiera

## Objetivo

Analiza el código existente de la aplicación, identifica los componentes, rutas, servicios, modelos de datos, almacenamiento/estado y patrones de UI actuales, e implementa las siguientes nuevas funcionalidades.

**Reglas generales:**
- Reutilizar la arquitectura, estilos, componentes y convenciones existentes.
- No romper funcionalidades existentes ni alterar cálculos financieros base sin respaldo y pruebas.
- Diseñar pensando en persistencia de datos, responsividad (móvil y escritorio) y compatibilidad con los temas de la app.
- Añadir o actualizar pruebas donde corresponda.
- Documentar claramente cualquier decisión de diseño o duda relevante antes de cambios estructurales mayores.

---

## 1. NUEVAS FUNCIONALIDADES

### FEAT-01. Progreso visual de pagos en las cards de la sección «Deudas» (cuotas / pagos parciales)
**Prioridad:** P1 — Alta.

**Objetivo:** Hacer más visual el progreso de pago de cada deudor en la sección «Deudas», especialmente cuando un préstamo otorgado se liquida en distintas cuotas o abonos parciales.

**Requerimientos:**
- Actualizar las cards de la sección «Deudas» para mostrar visualmente el avance del pago (por ejemplo, barra/indicador de progreso, porcentaje o monto pagado vs. monto total/pendiente, y desglose o referencia de cuotas/abonos si aplica).
- Asegurar que el cálculo del progreso maneje correctamente préstamos con un solo pago, múltiples cuotas/abonos parciales o sin pagos registrados aún.

**Criterios de aceptación:**
- Cada card en «Deudas» refleja de forma clara y visual el progreso de pago del deudor.
- El progreso se actualiza de manera consistente al registrar o editar cobros/cuotas.

### FEAT-02. Completar funcionalidades de «Compartido» (amigos, cuentas compartidas, préstamos entre amigos y objetivos en común)
**Prioridad:** P2 — Media.

**Objetivo:** Completar y consolidar los flujos de finanzas compartidas en la sección «Compartido» (`friends`, `shared-accounts`, `peer-loans` y `shared-goals`).

**Requerimientos:**
- Revisar el estado actual implementado o parcialmente implementado para amigos, cuentas compartidas, préstamos entre amigos y objetivos en común.
- Completar las vistas, formularios, acciones y endpoints/servicios necesarios para operar estos módulos de forma funcional y consistente.
- Respetar permisos/participantes, historial de movimientos o aportaciones y estados vacíos o de error controlados.

**Criterios de aceptación:**
- Los módulos de amigos, cuentas compartidas, préstamos entre amigos y objetivos en común funcionan de extremo a extremo sin errores en UI ni en API.
- Los datos y estados se persisten y actualizan correctamente al crear, consultar o modificar registros.

### FEAT-03. Personalización del perfil y menú tooltip (foto de perfil, etc.)
**Prioridad:** P2 — Media.

**Objetivo:** Agregar opciones de personalización del perfil de usuario y un menú tooltip accesible (por ejemplo, foto de perfil y datos/acciones de perfil).

**Requerimientos:**
- Implementar o completar el menú tooltip asociado al perfil/usuario en la interfaz.
- Permitir personalizar el perfil (como subir/cambiar/quitar foto de perfil y otras opciones disponibles en el modelo de usuario/preferencias).
- Persistir la configuración y reflejarla en el menú tooltip y vistas correspondientes.

**Criterios de aceptación:**
- El usuario puede abrir el menú tooltip y acceder a la personalización de su perfil.
- La foto de perfil y demás ajustes configurados se guardan y se muestran correctamente tras recargar.

### FEAT-04. Agrupación mensual de transacciones pequeñas o repetitivas en una sola transacción
**Prioridad:** P2 — Media.

**Objetivo:** Permitir agrupar transacciones pequeñas o repetitivas del mes en una sola transacción consolidada (por ejemplo, gastos hormiga como transporte/camiones, dulces pequeños, o ingresos/gastos recurrentes del mes) para reducir la cantidad de registros en la tabla y ahorrar espacio en la base de datos.

**Requerimientos:**
- Diseñar e implementar una interfaz o flujo específico (nueva vista, modal o asistente) para seleccionar o filtrar transacciones pequeñas/repetitivas dentro de un mes y consolidarlas en una única transacción resumen.
- Definir cómo se calcula el monto total consolidado, fecha/periodo, categoría/tipo (ingreso o gasto) y detalle/resumen de lo agrupado, y cómo se eliminan o archivan/reemplazan los registros individuales agrupados para ahorrar espacio en BD.
- Incluir confirmación previa antes de consolidar para evitar pérdidas accidentales de detalle.

**Criterios de aceptación:**
- El usuario puede identificar y agrupar transacciones pequeñas o repetitivas del mes en una sola transacción.
- La tabla y la base de datos reflejan la consolidación reduciendo el número de registros individuales según lo agrupado, manteniendo coherencia en totales y saldos.

### FEAT-05. Botones grandes personalizables de «Gastos Fijos» (acceso rápido con precarga) en la pantalla inicial
**Prioridad:** P2 — Media.

**Objetivo:** Agregar en la pantalla inicial botones grandes y personalizables por el usuario tipo «Gastos Fijos» que, con un solo clic, registren una transacción con los datos precargados de dicho gasto (por ejemplo, un botón «Cigarro» que precargue descripción, monto, fecha, clasificación/categoría, cuenta, etc.).

**Requerimientos:**
- Permitir crear, editar, reordenar o eliminar botones grandes de «Gastos Fijos» configurados por el usuario (con nombre visible, icono/color si aplica y valores por defecto de la transacción: descripción, monto, tipo/clasificación, cuenta, etc., tomando la fecha actual al registrar o según se configure).
- Al hacer clic en un botón de «Gasto Fijo» en la pantalla inicial, registrar la transacción con la información precargada (y/o permitir confirmación rápida si así conviene al flujo, priorizando la inmediatez del clic) y actualizar saldos y listados.

**Criterios de aceptación:**
- La pantalla inicial muestra botones grandes de «Gastos Fijos» configurables por el usuario.
- Hacer clic en un botón precarga y registra la transacción con los campos por defecto configurados, actualizando los datos de la app.

### FEAT-06. Gráfica o desglose de cash flow mensual por cuenta (actividad / cantidad de movimientos)
**Prioridad:** P2 — Media.

**Objetivo:** Agregar una nueva gráfica o dividir/ampliar las gráficas existentes de *cash flow* mensual para visualizar qué cuentas tienen más movimientos o mayor actividad.

**Requerimientos:**
- Analizar las gráficas actuales de *cash flow* mensual y proponer/implementar la solución más clara (por ejemplo, gráfica dedicada o serie/desglose por cuenta mostrando cantidad de movimientos y/o flujo por cuenta en el mes).
- Asegurar etiquetas legibles, *tooltips* informativos y actualización dinámica según el mes o filtros seleccionados.

**Criterios de aceptación:**
- Es posible identificar visualmente qué cuentas concentran más movimientos dentro del análisis mensual de *cash flow*.
- La visualización es responsiva y consistente con los datos de transacciones.

### FEAT-07. Pantalla inicial totalmente personalizable (orden de elementos, gráficas, información y funciones)
**Prioridad:** P2 — Media.

**Objetivo:** Hacer que la pantalla inicial sea personalizable por el usuario, permitiendo cambiar el orden de los elementos/widgets/gráficas y elegir qué información y funciones quiere priorizar o mostrar primero.

**Requerimientos:**
- Permitir reordenar bloques/widgets/gráficas de la pantalla inicial y configurar qué secciones/funciones están visibles o priorizadas.
- Persistir la configuración de layout del usuario (en backend/BD o almacenamiento persistente del proyecto) y proveer una opción para restablecer el orden por defecto.

**Criterios de aceptación:**
- El usuario puede reorganizar y personalizar qué elementos, gráficas y funciones aparecen en la pantalla inicial y en qué orden.
- La disposición personalizada se conserva al recargar o volver a entrar a la aplicación.

---

## 2. ORDEN DE IMPLEMENTACIÓN SUGERIDO
1. `FEAT-01`: Progreso visual de pagos en cards de «Deudas».
2. `FEAT-03`: Personalización del perfil y menú tooltip.
3. `FEAT-05`: Botones grandes personalizables de «Gastos Fijos» en la pantalla inicial.
4. `FEAT-06`: Gráfica o división de *cash flow* mensual por cuenta.
5. `FEAT-04`: Agrupación mensual de transacciones pequeñas o repetitivas.
6. `FEAT-07`: Pantalla inicial personalizable (orden, gráficas, información y funciones).
7. `FEAT-02`: Completar funcionalidades de «Compartido».

---

## 3. VALIDACIÓN TÉCNICA OBLIGATORIA
- Verificar cada funcionalidad en vistas móviles y de escritorio.
- Comprobar persistencia de datos, estados vacíos, límites y coherencia con saldos y transacciones.
- Ejecutar pruebas existentes y añadir pruebas nuevas para las funcionalidades implementadas.

---

## 4. CIERRE, RESUMEN Y ACTUALIZACIÓN DE «ÚLTIMAS NOVEDADES» (OBLIGATORIO)

Al finalizar la implementación y validación de estas nuevas funcionalidades:
1. **Genera un resumen detallado de cambios realizados** (identificador de la funcionalidad, archivos/componentes/endpoints/modelos creados o modificados, comportamiento implementado y pruebas ejecutadas).
2. **Actualiza la información de la sección y modal de «Últimas novedades»** en la aplicación para incluir estas nuevas funcionalidades de forma clara y coherente con el diseño y estructura existentes de novedades.
3. **Entrega el reporte final** detallando los cambios realizados, la actualización aplicada en la sección y modal de «Últimas novedades», y cualquier decisión pendiente.