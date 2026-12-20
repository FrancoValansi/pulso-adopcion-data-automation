# Pulso de Adopción | Data Automation & Analytics

Proyecto práctico de automatización y análisis de datos desarrollado para procesar los resultados de una encuesta mensual sobre adopción de herramientas digitales.

La solución integra procesos de limpieza, normalización y validación de datos mediante Google Apps Script, junto con un dashboard interactivo en Looker Studio para visualizar indicadores y facilitar el análisis de la información.

> **Nota:** El proyecto utiliza datos simulados con fines demostrativos.

## Objetivos

- Automatizar la limpieza y el procesamiento de datos.
- Detectar registros duplicados e inconsistencias.
- Validar campos y formatos de información.
- Registrar incidencias y mantener la trazabilidad de los procesos.
- Generar una base depurada para su posterior análisis.
- Desarrollar un dashboard interactivo con indicadores clave.

## Tecnologías utilizadas

| Tecnología | Aplicación |
|---|---|
| JavaScript | Lógica de procesamiento y automatización |
| Google Apps Script | Ejecución de procesos y controles de calidad |
| Google Sheets | Almacenamiento y organización de datos |
| Looker Studio | Visualización y análisis de información |

## Arquitectura y funcionamiento

El procesamiento se organiza en distintas etapas y hojas de trabajo:

1. **Raw_Data:** conserva los datos originales importados desde el CSV.
2. **Normalización:** estandariza formatos, espacios y determinados valores de texto.
3. **Area_Mapping:** permite definir equivalencias entre distintas denominaciones de áreas y aplicarlas durante el procesamiento.
4. **Validación:** identifica campos obligatorios vacíos, fechas inválidas y formatos numéricos incorrectos.
5. **Detección de duplicados:** identifica registros repetidos mediante `ID_Respuesta` y aplica criterios de resolución.
6. **Clean_Data:** almacena los registros procesados y preparados para el análisis.
7. **QA_Log:** mantiene un registro histórico de las incidencias detectadas y las acciones realizadas.
8. **Summary:** presenta un resumen de los resultados de cada ejecución.

El proceso completo se coordina mediante la función principal `diagnosticarDatos()`.

## Dashboard | Looker Studio

El tablero está organizado en dos páginas:

### 1. Resumen ejecutivo

- Cantidad de respuestas únicas.
- Promedios de adopción, capacitación y puntuación de la plataforma.
- Adopción promedio por área y sede.
- Distribución de respuestas por seniority.
- Módulos principales utilizados.

![Resumen ejecutivo](dashboard/resumen-ejecutivo.png)

### 2. Impacto operativo y experiencia

- Horas ahorradas por área.
- Tickets de soporte por área.
- Capacitación promedio por área.
- Comentarios de los participantes.

![Impacto operativo](dashboard/impacto-operativo.png)

El dashboard incluye filtros interactivos por sede, área, seniority, modalidad y período.

**Acceso al dashboard:** [Abrir en Looker Studio](PEGAR_AQUI_EL_ENLACE_DEL_DASHBOARD)

## Calidad y trazabilidad de datos

Se priorizó una estrategia de normalización conservadora para evitar modificaciones arbitrarias de la información.

Entre los principales criterios implementados se encuentran:

- Conservación de los datos originales.
- Validación de campos obligatorios y formatos.
- Mapeo de áreas mediante una tabla de equivalencias.
- Detección y tratamiento de duplicados.
- Conservación de valores potencialmente atípicos cuando no existen reglas de negocio documentadas.
- Registro histórico de incidencias y resultados de procesamiento.

Para conocer en detalle las reglas y decisiones adoptadas durante el desarrollo, consultar la documentación:

[Ver criterios de limpieza y validación](documentation/criterios.md).

## Estructura del repositorio

```text
pulso-adopcion-data-automation/
│
├── apps-script/
│   └── diagnosticarDatos.gs
│
├── documentation/
│   └── criterios.md
│
├── dashboard/
│   ├── resumen-ejecutivo.png
│   └── impacto-operativo.png
│
└── README.md
```

## Posibles mejoras futuras

- Automatizar la importación periódica de archivos CSV.
- Incorporar nuevas reglas de validación según las definiciones del negocio.
- Implementar alertas ante incidencias relevantes.
- Ampliar los indicadores y controles de calidad.
- Incorporar nuevas funcionalidades de análisis.

## Autor

**Franco Valansi**

Proyecto práctico de Data Analytics & Automation.

**Tecnologías:** JavaScript · Google Apps Script · Google Sheets · Looker Studio
