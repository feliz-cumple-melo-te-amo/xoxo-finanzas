export type ChangeKind = 'fix' | 'feature'

export interface ChangeItem {
  id: string
  kind: ChangeKind
  title: string
  description: string
}

export interface Release {
  version: string
  date: string
  title: string
  summary: string
  items: ChangeItem[]
}

/** Versión pública de la aplicación. */
export const APP_VERSION = '3.0'

/** Versión actual de las notas. Al cambiarla, la modal de novedades vuelve a mostrarse. */
export const CHANGELOG_VERSION = APP_VERSION

export const CHANGELOG: Release[] = [
  {
    version: APP_VERSION,
    date: '2026-12-14',
    title: 'Versión 3.0: control más claro',
    summary:
      'Nuevas formas de organizar tus movimientos y mejoras críticas en saldos, cobros y Compartido.',
    items: [
      {
        id: 'FEAT-04-AUTO',
        kind: 'feature',
        title: 'Movimientos repetidos se agrupan solos',
        description:
          'Las transacciones iguales del mismo mes se combinan automáticamente y puedes desactivar esta opción en Configuración.',
      },
      {
        id: 'FEAT-04-DATES-HISTORY',
        kind: 'feature',
        title: 'Historial completo de cada agrupación',
        description:
          'Consulta todas las fechas incluidas en un movimiento agrupado y conserva los saldos correctos al editarlo o eliminarlo.',
      },
      {
        id: 'FEAT-05-FIXED-EXPENSES',
        kind: 'feature',
        title: 'Gastos Rápidos con un solo toque',
        description:
          'Crea accesos rápidos con monto, categoría y cuenta para registrar gastos frecuentes al instante.',
      },
      {
        id: 'FIX-LOAN-COLLECT-BALANCE',
        kind: 'fix',
        title: 'Saldos de préstamos y cobros corregidos',
        description:
          'Otorgar un préstamo descuenta la cuenta, mientras cobrar suma el importe y reduce el pendiente sin cobros mayores al saldo.',
      },
      {
        id: 'FIX-SHARED-MOBILE',
        kind: 'fix',
        title: 'Compartido estable y móvil mejorado',
        description:
          'Se resolvió el error 500 en finanzas compartidas y se mejoraron las áreas seguras y colores en móviles.',
      },
    ],
  },
  {
    version: '2.1',
    date: '2026-12-14',
    title: 'Versión 2.1: tu dashboard, tus reglas',
    summary:
      'Esta versión añade progreso visual de cobros, perfil con foto, botones de gastos rápidos, actividad por cuenta, agrupación mensual de movimientos y una pantalla inicial personalizable.',
    items: [
      {
        id: 'FEAT-01-PAYMENT-PROGRESS',
        kind: 'feature',
        title: 'Progreso de pagos en Deudas',
        description:
          'Cada préstamo por cobrar y cada deuda muestra una barra con el porcentaje y monto pagado, lo que falta y cuántos abonos se han registrado, incluyendo la fecha del último. Se actualiza al cobrar o editar.',
      },
      {
        id: 'FEAT-03-PROFILE',
        kind: 'feature',
        title: 'Perfil con foto y menú rápido',
        description:
          'Toca tu avatar en la barra superior para abrir un menú con tus datos y accesos al perfil y al cierre de sesión. En Configuración puedes subir, cambiar o quitar tu foto; se guarda y aparece al recargar.',
      },
      {
        id: 'FEAT-05-FIXED-EXPENSES',
        kind: 'feature',
        title: 'Botones de Gastos Rápidos',
        description:
          'Crea botones grandes como “Café”, “Cigarro” o “Transporte” con monto, categoría y cuenta. Un toque registra el movimiento del día al instante. Puedes editarlos, reordenarlos o eliminarlos desde Administrar.',
      },
      {
        id: 'FEAT-06-ACCOUNT-ACTIVITY',
        kind: 'feature',
        title: 'Actividad por cuenta',
        description:
          'La nueva gráfica de cash flow por cuenta muestra cuántos movimientos concentra cada cuenta en el periodo, con tooltip de ingresos, gastos y flujo neto. Se adapta al rango de meses seleccionado.',
      },
      {
        id: 'FEAT-04-CONSOLIDATE',
        kind: 'feature',
        title: 'Agrupación mensual de movimientos',
        description:
          'Desde Transacciones puedes seleccionar gastos o ingresos pequeños y repetitivos de un mismo mes, cuenta y tipo, y convertirlos en un único movimiento resumen con confirmación previa. Los saldos se conservan.',
      },
      {
        id: 'FEAT-07-DASHBOARD-LAYOUT',
        kind: 'feature',
        title: 'Pantalla inicial personalizable',
        description:
          'Con “Personalizar inicio” puedes reordenar y ocultar el asistente de IA, el resumen, gastos rápidos, recordatorios, presupuesto, selector de periodo, gráficas, movimientos recientes y metas. Tu diseño se conserva al volver a entrar y puedes restablecerlo.',
      },
      {
        id: 'FEAT-02-SHARED',
        kind: 'feature',
        title: 'Compartido completo',
        description:
          'Los módulos de Amigos, Cuentas compartidas, Préstamos entre amigos y Metas en común quedaron conectados de extremo a extremo, con permisos, aportaciones, historial, estados vacíos y datos persistidos.',
      },
    ],
  },
  {
    version: '2.0',
    date: '2026-12-14',
    title: 'Versión 2.0: saldos correctos y experiencia estable',
    summary:
      'La versión 2.0 corrige los saldos de préstamos y cobros, estabiliza la sección Compartido y mejora el uso en móvil y en modo claro.',
    items: [
      {
        id: 'FIX-LOAN-BALANCE',
        kind: 'fix',
        title: 'Los préstamos descuentan de tu cuenta',
        description:
          'Al registrar un préstamo otorgado, el monto se descuenta de la cuenta de origen y el movimiento queda vinculado al préstamo.',
      },
      {
        id: 'FIX-COLLECT-BALANCE',
        kind: 'fix',
        title: 'Los cobros suman a tu cuenta',
        description:
          'Al registrar un cobro (total o parcial), el importe se suma a la cuenta elegida y el saldo pendiente del préstamo disminuye. Ya no se permiten cobros mayores a lo pendiente.',
      },
      {
        id: 'FIX-EDIT-LOAN',
        kind: 'fix',
        title: 'Editar un préstamo actualiza su movimiento',
        description:
          'Al cambiar el monto, la fecha, la persona o la cuenta de un préstamo, la transacción vinculada se sincroniza y los saldos se recalculan sin duplicados.',
      },
      {
        id: 'FIX-SHARED-SECTION',
        kind: 'fix',
        title: 'Sección Compartido estable',
        description:
          'Se completó el esquema de finanzas compartidas en producción y las tablas se crean automáticamente al iniciar, evitando el error 500 en Amigos, Cuentas, Préstamos y Metas.',
      },
      {
        id: 'FIX-MOBILE-NOTCH',
        kind: 'fix',
        title: 'Móvil a salvo del notch',
        description:
          'La barra superior, el menú lateral y el contenido respetan las áreas seguras (notch y esquinas); los botones vuelven a ser visibles y presionables en iPhone y pantallas similares.',
      },
      {
        id: 'FIX-LIGHT-MODAL',
        kind: 'fix',
        title: 'Modal de cobro en modo claro',
        description:
          'La modal de registro de cobro usa colores del tema para notas y errores, con buen contraste tanto en modo claro como oscuro.',
      },
      {
        id: 'FIX-MSI-REMINDERS',
        kind: 'fix',
        title: 'Recordatorios de tarjetas con MSI',
        description:
          'Las tarjetas con compras a meses muestran su recordatorio de pago aunque no tengan otros gastos en el periodo, y desaparece al pagar la mensualidad correspondiente.',
      },
    ],
  },
]
