# Criterios de Limpieza y Validación de Datos

## 1. Objetivo

Documentar las reglas y decisiones aplicadas durante el procesamiento de los datos de la encuesta "Pulso de Adopción", con el objetivo de garantizar consistencia, trazabilidad y confiabilidad en la información utilizada para el análisis.

## 2. Conservación de los datos originales

- La hoja `Raw_Data` conserva los registros originales sin modificaciones.
- Los procesos de limpieza y validación se ejecutan sobre los datos obtenidos de la fuente original.
- La información procesada se almacena en `Clean_Data`.
- En cada ejecución, `Clean_Data` se actualiza con los resultados del procesamiento.

## 3. Normalización de datos

Se aplican transformaciones orientadas a mejorar la consistencia de los registros:

- Eliminación de espacios innecesarios.
- Normalización de formatos de fechas.
- Estandarización de determinados valores de texto.
- **Mapeo de áreas:** se prepara una tabla de equivalencias (`Area_Mapping`) que permite definir correspondencias entre distintas denominaciones de una misma área. Luego, esas equivalencias se aplican durante el proceso de normalización.

Se prioriza una normalización conservadora para evitar modificar información cuyo significado no esté confirmado.

## 4. Validación de campos

Se realizan controles sobre los campos de la encuesta para identificar:

- Campos obligatorios vacíos.
- Fechas con formatos inválidos.
- Valores numéricos con formatos incorrectos.
- Datos que requieren revisión antes de ser utilizados en el análisis.

El campo `Comentario` se considera opcional, mientras que los demás campos definidos en el esquema deben cumplir los requisitos de integridad establecidos.

Para `Tickets_Soporte`, se requiere un valor entero. Los valores decimales no se redondean automáticamente.

## 5. Tratamiento de valores atípicos e inconsistencias

- No se establecen rangos arbitrarios para las escalas de adopción, capacitación o puntuación de la plataforma.
- Los valores potencialmente atípicos se conservan cuando no existen reglas de negocio documentadas que justifiquen su modificación o eliminación.
- No se realizan correcciones automáticas de caracteres mal codificados cuando no es posible determinar con certeza el valor original.
- Los registros con información dudosa se identifican para su revisión.

## 6. Detección y tratamiento de duplicados

La identificación de duplicados utiliza `ID_Respuesta` como criterio principal.

Se contemplan los siguientes escenarios:

- **Registros idénticos:** se conserva una única copia y se registran las copias descartadas.
- **Mismo identificador con información diferente:** se prioriza el registro más reciente cuando la fecha permite determinarlo de manera inequívoca.
- **Casos ambiguos:** cuando no es posible establecer cuál registro debe prevalecer, se deja el grupo pendiente de revisión.

Este criterio evita descartar información potencialmente válida sin una justificación suficiente.

## 7. Registro de calidad de datos (QA Log)

La hoja `QA_Log` mantiene un historial acumulativo de las incidencias detectadas durante las ejecuciones.

Se registran datos como:

- Identificador de ejecución.
- Fecha de procesamiento.
- Número de fila.
- Campo afectado.
- Valor detectado.
- Acción aplicada.
- Resultado del procesamiento.

Esto permite realizar un seguimiento de los controles y las decisiones tomadas durante la limpieza.

## 8. Generación del resumen

La hoja `Summary` presenta los principales resultados de cada ejecución, permitiendo consultar información general sobre los registros procesados y las incidencias identificadas.

El resumen se actualiza en cada ejecución para reflejar el último procesamiento.

## 9. Criterios para el análisis y visualización

El dashboard de Looker Studio utiliza `Clean_Data` como fuente de información.

Se diferencian las métricas según su naturaleza:

- Los indicadores de adopción, capacitación y puntuación de la plataforma se presentan como promedios.
- Las horas ahorradas y los tickets de soporte se analizan mediante sumas.
- Los comentarios se utilizan como información cualitativa complementaria.

La puntuación promedio de la plataforma no se interpreta como un indicador NPS calculado mediante la metodología tradicional, ya que no se aplicó esa fórmula.

## 10. Mejoras futuras

Entre las posibles mejoras se consideran:

- Incorporar rangos y reglas de validación confirmados por el negocio.
- Ampliar las equivalencias de áreas según nuevos casos identificados.
- Incorporar alertas automáticas ante incidencias relevantes.
- Mejorar los controles sobre registros duplicados y valores inconsistentes.
- Automatizar la importación periódica de archivos de origen.
