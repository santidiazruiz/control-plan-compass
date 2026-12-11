# CONTROL — Siguiente etapa

## Fuente y estado

Los bloques 1 a 4 de `LOVABLE_PROMPT.md` ya tienen sus pantallas implementadas. El apartado «Prompts siguientes» identifica como próximos trabajos los conteos físicos y los arqueos de caja, ambos dependientes de una migración 003. El PRD los enumera como RF-13 y RF-14; su numeración de etapas difiere de la secuencia de bloques implementados.

El archivo entregado contiene únicamente las migraciones 001 y 002. La consulta de las tablas públicas de Lovable Cloud confirmó que no existen registros específicos de conteos ni arqueos. No se puede guardar su historial usando solamente las vistas de stock y saldos.

## Alcance propuesto

- Inventario: registrar un conteo por depósito con cantidades físicas por producto y comparar con el stock teórico leído de la vista existente.
- Finanzas: registrar un arqueo por cuenta de tipo caja, comparar el importe físico con el saldo teórico leído de la vista existente.
- Conservar el valor teórico de la comparación junto al resultado para que las diferencias históricas no cambien con los movimientos posteriores.
- Reportes: consultar los conteos, arqueos y sus diferencias; reutilizar la exportación CSV y los permisos existentes.
- Mantener la separación entre empresas y la trazabilidad. Registrar un conteo o arqueo no debe alterar por sí solo el stock, el saldo ni los movimientos originales.

Estos detalles son una propuesta de implementación del alcance del documento, no reglas comerciales adicionales. No se definen tolerancias ni alertas de diferencias porque el PRD las deja pendientes de decisión.

## Condición previa

Se solicitó autorización explícita para ampliar la base. Hasta obtenerla, no se crearán tablas, políticas, funciones ni triggers, ni formularios que aparenten guardar conteos o arqueos sin un registro persistente.

Tras la autorización, definir y aplicar una migración nueva con cabeceras y detalles de conteos y registros de arqueos; incluir aislamiento por empresa, permisos y auditoría. Después actualizar los tipos generados e implementar las pantallas.

## Verificación prevista

- Diferencia física menos teórica, incluyendo igualdad, faltantes y sobrantes.
- Cantidades e importes físicos válidos, incluido cero.
- Guardado completo del conteo sin registros parciales.
- Conservación de la comparación histórica tras nuevos movimientos.
- Lectura y escritura según permisos; ausencia de datos cruzados entre empresas.
- Recorridos de creación y consulta en computadora y celular con una cuenta autorizada.

## Fuera de esta etapa

Reglas de alerta configurables, asignación de responsables, adjuntos, emails automáticos, PDF, integraciones y hardware. También siguen pendientes las verificaciones reales de etapas anteriores indicadas en `roadmap.md`.