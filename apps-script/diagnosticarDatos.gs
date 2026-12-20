function diagnosticarDatos() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Obtener la pestaña original.
  const rawSheet = ss.getSheetByName("Raw_Data");

  if (!rawSheet) {
    throw new Error("No se encontró la pestaña Raw_Data.");
  }

  // 2. Leer los datos originales.
  const data = rawSheet.getDataRange().getValues();

  if (data.length < 2) {
    throw new Error("No hay registros para analizar.");
  }

  const headers = data[0].map(header =>
    String(header).trim()
  );

  const rows = data.slice(1);

  // 3. Definir y verificar el esquema.
  const schema = definirEsquema();

  const structureResult = verificarEstructura(
    headers,
    schema
  );

  // 4. Identificar la ejecución.
  const idEjecucion = Utilities.getUuid();
  const fechaHora = new Date();

  // 5. Normalizar datos.
  const normalizationResult = normalizarDatos(
    headers,
    rows
  );

  const normalizedRows = normalizationResult.rows;
  const normalizationIssues = normalizationResult.incidencias;

  // 6. Validar fechas.
  const dateResult = validarFechas(
    headers,
    normalizedRows
  );

  const dateValidatedRows = dateResult.rows;
  const dateIssues = dateResult.incidencias;

  // 7. Validar números.
  const numberResult = validarNumeros(
    headers,
    dateValidatedRows
  );

  const numberValidatedRows = numberResult.rows;
  const numberIssues = numberResult.incidencias;

  // 8. Preparar y aplicar equivalencias de áreas.
  prepararAreaMapping(
    headers,
    numberValidatedRows
  );

  const mappingApplication = aplicarAreaMapping(
    headers,
    numberValidatedRows
  );

  // 9. Detectar campos obligatorios vacíos.
  const missingFieldIssues =
    detectarCamposObligatoriosVacios(
      headers,
      numberValidatedRows
    );

  // 10. Resolver duplicados.
  // Se ejecuta incluso si hay equivalencias pendientes,
  // porque la detección de duplicados es independiente.
  const duplicateInputRows = mappingApplication.applied
    ? mappingApplication.rows
    : numberValidatedRows;

  const duplicateResult = resolverDuplicados(
    headers,
    duplicateInputRows
  );

  const duplicateIssues = duplicateResult.incidencias;

  // 11. Unificar todas las incidencias.
  const allIssues = [
    ...normalizationIssues,
    ...dateIssues,
    ...numberIssues,
    ...mappingApplication.incidencias,
    ...missingFieldIssues,
    ...duplicateIssues
  ];

  // 12. Registrar incidencias en QA_Log.
  registrarIncidenciasQA(
    allIssues,
    idEjecucion,
    fechaHora
  );

  // 13. Preparar Clean_Data.
  let cleanRows = [];

  if (mappingApplication.applied) {

    // Identificar las filas con problemas pendientes.
    const pendingRows = new Set(
      allIssues
        .filter(issue => issue.estado === "Pendiente")
        .map(issue => issue.fila)
    );

    // Excluir registros pendientes.
    cleanRows = duplicateResult.rows.filter(
      (row, index) =>
        !pendingRows.has(
          duplicateResult.rowNumbers[index]
        )
    );

    // Generar los datos limpios.
    generarCleanData(
      headers,
      cleanRows
    );

  } else {

    // Evitar conservar resultados de ejecuciones anteriores.
    const cleanSheet = ss.getSheetByName("Clean_Data");

    if (cleanSheet) {
      cleanSheet.clearContents();
    }
  }

  // 14. Generar informe.
  generarSummary(
    ss,
    headers,
    rows,
    schema,
    {
      idEjecucion: idEjecucion,
      fechaHora: fechaHora,
      cleanRows: cleanRows,
      allIssues: allIssues,
      duplicateResult: duplicateResult,
      mappingApplication: mappingApplication
    }
  );

  // 15. Informar el resultado.
  let message;

  if (!mappingApplication.applied) {

    message =
      "Diagnóstico completado, pero no se generó Clean_Data.\n\n" +
      "Hay " + mappingApplication.pendingCount +
      " equivalencias de áreas pendientes.";

  } else {

    message =
      "Proceso completado correctamente.\n\n" +
      "Registros originales: " + rows.length + "\n" +
      "Registros en Clean_Data: " + cleanRows.length + "\n" +
      "Registros excluidos: " +
      (rows.length - cleanRows.length);

  }

  console.log(message);
}


function definirEsquema() {
  return {
    expectedHeaders: [
      "ID_Respuesta",
      "Fecha",
      "Sede",
      "Area",
      "Seniority",
      "Modalidad",
      "Modulo_Principal",
      "Adopcion",
      "Capacitacion",
      "NPS_Plataforma",
      "Horas_Ahorradas",
      "Tickets_Soporte",
      "Comentario"
    ],

    requiredColumns: [
      "ID_Respuesta",
      "Fecha",
      "Sede",
      "Area",
      "Seniority",
      "Modalidad",
      "Modulo_Principal",
      "Adopcion",
      "Capacitacion",
      "NPS_Plataforma",
      "Horas_Ahorradas",
      "Tickets_Soporte"
    ],

    columnTypes: {
      ID_Respuesta: "texto",
      Fecha: "fecha",
      Sede: "texto",
      Area: "texto",
      Seniority: "texto",
      Modalidad: "texto",
      Modulo_Principal: "texto",
      Adopcion: "numero",
      Capacitacion: "numero",
      NPS_Plataforma: "numero",
      Horas_Ahorradas: "decimal",
      Tickets_Soporte: "entero",
      Comentario: "texto"
    },

    categoricalColumns: [
      "Sede",
      "Area",
      "Seniority",
      "Modalidad",
      "Modulo_Principal"
    ],

    numericColumns: [
      "Adopcion",
      "Capacitacion",
      "NPS_Plataforma",
      "Horas_Ahorradas",
      "Tickets_Soporte"
    ]
  };
}


function verificarEstructura(headers, schema) {

  // 1. Buscar columnas faltantes.
  const missingHeaders = schema.expectedHeaders.filter(
    header => !headers.includes(header)
  );

  // 2. Buscar encabezados duplicados.
  const duplicatedHeaders = headers.filter(
    (header, index) => headers.indexOf(header) !== index
  );

  // 3. Detener el proceso si faltan columnas.
  if (missingHeaders.length > 0) {
    throw new Error(
      "Faltan columnas: " + missingHeaders.join(", ")
    );
  }

  // 4. Detener el proceso si hay encabezados duplicados.
  if (duplicatedHeaders.length > 0) {
    const uniqueDuplicates = [...new Set(duplicatedHeaders)];

    throw new Error(
      "Hay encabezados duplicados: " +
      uniqueDuplicates.join(", ")
    );
  }

  // 5. Identificar columnas no contempladas.
  const unexpectedHeaders = headers.filter(
    header => !schema.expectedHeaders.includes(header)
  );

  // 6. Devolver el resultado.
  return {
    valid: true,
    unexpectedHeaders: unexpectedHeaders
  };
}

function prepararQALog() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let sheet = ss.getSheetByName("QA_Log");

  if (!sheet) {
    sheet = ss.insertSheet("QA_Log");
  }

  const headers = [
    "ID_Ejecucion",
    "Fecha_Hora",
    "Fila_Origen",
    "Columna",
    "Valor_Original",
    "Tipo_Incidencia",
    "Valor_Resultante",
    "Estado"
  ];

  // Crear encabezados solamente si la hoja está vacía.
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length)
      .setValues([headers]);

    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold");

    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }

  return sheet;
}

function registrarIncidenciasQA(incidencias, idEjecucion, fechaHora) {
  if (incidencias.length === 0) return;

  const sheet = prepararQALog();

  const rows = incidencias.map(incidencia => [
    idEjecucion,
    fechaHora,
    incidencia.fila,
    incidencia.columna,
    incidencia.valorOriginal,
    incidencia.tipo,
    incidencia.valorResultante,
    incidencia.estado
  ]);

  const startRow = sheet.getLastRow() + 1;

  sheet.getRange(
    startRow,
    1,
    rows.length,
    rows[0].length
  ).setValues(rows);
}

function normalizarDatos(headers, rows) {
  const categoricalColumns = [
    "Sede",
    "Area",
    "Seniority",
    "Modalidad",
    "Modulo_Principal"
  ];

  const acronyms = {
    "crm": "CRM"
  };

  const normalizedRows = [];
  const incidencias = [];

  rows.forEach((row, rowIndex) => {
    const normalizedRow = row.map((value, colIndex) => {
      // Solo procesamos valores de texto.
      if (typeof value !== "string") {
        return value;
      }

      const column = headers[colIndex];
      let normalizedValue = value;

      // Eliminamos espacios externos y repetidos.
      normalizedValue = normalizedValue
        .trim()
        .replace(/\s+/g, " ");

      // Capitalizamos únicamente las columnas categóricas.
      if (categoricalColumns.includes(column)) {
        normalizedValue = normalizedValue
          .toLocaleLowerCase("es-AR")
          .replace(/(^|\s)(\p{L})/gu, (match, space, letter) =>
            space + letter.toLocaleUpperCase("es-AR")
          );

        // Restauramos las siglas conocidas.
        normalizedValue = normalizedValue.replace(
          /\bcrm\b/gi,
          acronyms.crm
        );
      }

      // Registramos únicamente los valores modificados.
      if (normalizedValue !== value) {
        incidencias.push({
          fila: rowIndex + 2,
          columna: column,
          valorOriginal: value,
          tipo: "Normalización de formato",
          valorResultante: normalizedValue,
          estado: "Corregido"
        });
      }

      return normalizedValue;
    });

    normalizedRows.push(normalizedRow);
  });

  return {
    rows: normalizedRows,
    incidencias: incidencias
  };
}

function prepararAreaMapping(headers, normalizedRows) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const areaIndex = headers.indexOf("Area");

  if (areaIndex === -1) {
    throw new Error("No se encontró la columna Area.");
  }

  let sheet = ss.getSheetByName("Area_Mapping");

  if (!sheet) {
    sheet = ss.insertSheet("Area_Mapping");
  }

  // 1. Recuperar las equivalencias existentes.
  const existingMappings = new Map();

  if (sheet.getLastRow() > 1) {
    const existingRows = sheet.getRange(
      2, 1, sheet.getLastRow() - 1, 2
    ).getValues();

    existingRows.forEach(row => {
      const original = String(row[0]).trim();
      const standardized = String(row[1]).trim();

      if (original !== "") {
        existingMappings.set(original, standardized);
      }
    });
  }

  // 2. Obtener las áreas presentes en los datos actuales.
  const uniqueAreas = new Set();

  normalizedRows.forEach(row => {
    const value = row[areaIndex];

    if (value !== "" && value !== null) {
      uniqueAreas.add(String(value).trim());
    }
  });

  // 3. Combinar categorías anteriores y nuevas.
  const allAreas = new Set([
    ...existingMappings.keys(),
    ...uniqueAreas
  ]);

  const newRows = [...allAreas]
    .sort()
    .map(value => [
      value,
      existingMappings.get(value) || ""
    ]);

  // 4. Actualizar la tabla sin eliminar equivalencias.
  sheet.clearContents();

  const output = [
    ["Valor_Original", "Valor_Estandarizado"],
    ...newRows
  ];

  sheet.getRange(
    1, 1, output.length, 2
  ).setValues(output);

  sheet.getRange(1, 1, 1, 2)
    .setFontWeight("bold");

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, 2);

  // 5. Contar equivalencias pendientes.
  const pendingCount = newRows.filter(row =>
    row[1] === ""
  ).length;

  return {
    sheet: sheet,
    pendingCount: pendingCount
  };
}

function aplicarAreaMapping(headers, normalizedRows) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const areaIndex = headers.indexOf("Area");

  if (areaIndex === -1) {
    throw new Error("No se encontró la columna Area.");
  }

  const sheet = ss.getSheetByName("Area_Mapping");

  // 1. Verificar que exista la tabla.
  if (!sheet || sheet.getLastRow() < 2) {
    return {
      applied: false,
      rows: normalizedRows,
      incidencias: [],
      pendingCount: 1
    };
  }

  // 2. Leer las equivalencias.
  const mappingRows = sheet.getRange(
    2, 1, sheet.getLastRow() - 1, 2
  ).getValues();

  const mappings = new Map();

  mappingRows.forEach(row => {
    const original = String(row[0]).trim();
    const standardized = String(row[1]).trim();

    if (original !== "") {
      mappings.set(original, standardized);
    }
  });

  // 3. Comprobar que todas las áreas tengan equivalencia.
  const uniqueAreas = new Set();

  normalizedRows.forEach(row => {
    const value = row[areaIndex];

    if (value !== "" && value !== null) {
      uniqueAreas.add(String(value).trim());
    }
  });

  const pendingAreas = [...uniqueAreas].filter(area =>
    !mappings.has(area) || mappings.get(area) === ""
  );

  if (pendingAreas.length > 0) {
    return {
      applied: false,
      rows: normalizedRows,
      incidencias: [],
      pendingCount: pendingAreas.length
    };
  }

  // 4. Aplicar las equivalencias.
  const incidencias = [];

  const mappedRows = normalizedRows.map((row, rowIndex) => {
    const mappedRow = [...row];

    const originalValue = String(row[areaIndex]).trim();
    const standardizedValue = mappings.get(originalValue);

    if (originalValue !== standardizedValue) {
      incidencias.push({
        fila: rowIndex + 2,
        columna: "Area",
        valorOriginal: originalValue,
        tipo: "Estandarización de categoría",
        valorResultante: standardizedValue,
        estado: "Corregido"
      });
    }

    mappedRow[areaIndex] = standardizedValue;

    return mappedRow;
  });

  return {
    applied: true,
    rows: mappedRows,
    incidencias: incidencias,
    pendingCount: 0
  };
}

function detectarCamposObligatoriosVacios(headers, rows) {
  const requiredColumns = [
    "ID_Respuesta",
    "Fecha",
    "Sede",
    "Area",
    "Seniority",
    "Modalidad",
    "Modulo_Principal",
    "Adopcion",
    "Capacitacion",
    "NPS_Plataforma",
    "Horas_Ahorradas",
    "Tickets_Soporte"
  ];

  const incidencias = [];

  rows.forEach((row, rowIndex) => {
    requiredColumns.forEach(column => {
      const columnIndex = headers.indexOf(column);

      // Si el encabezado no existe, no analizamos esa columna.
      if (columnIndex === -1) return;

      const value = row[columnIndex];

      const isEmpty =
        value === "" ||
        value === null ||
        (typeof value === "string" && value.trim() === "");

      if (isEmpty) {
        incidencias.push({
          fila: rowIndex + 2,
          columna: column,
          valorOriginal: value,
          tipo: "Campo obligatorio vacío",
          valorResultante: "",
          estado: "Pendiente"
        });
      }
    });
  });

  return incidencias;
}

function validarFechas(headers, rows) {
  const dateIndex = headers.indexOf("Fecha");

  if (dateIndex === -1) {
    throw new Error("No se encontró la columna Fecha.");
  }

  const validatedRows = rows.map(row => [...row]);
  const incidencias = [];

  rows.forEach((row, rowIndex) => {
    const value = row[dateIndex];

    if (value === "" || value === null) return;

    // Si ya es una fecha válida, no necesita conversión.
    if (value instanceof Date && !isNaN(value.getTime())) {
      return;
    }

    if (typeof value === "string") {
      const dateText = value.trim();

      let match;
      let year;
      let month;
      let day;

      // Formato ISO: YYYY-MM-DD.
      match = dateText.match(/^(\d{4})-(\d{2})-(\d{2})$/);

      if (match) {
        year = Number(match[1]);
        month = Number(match[2]);
        day = Number(match[3]);
      } else {
        // Formato argentino: DD/MM/YYYY.
        match = dateText.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

        if (match) {
          day = Number(match[1]);
          month = Number(match[2]);
          year = Number(match[3]);
        }
      }

      if (match) {
        const date = new Date(year, month - 1, day);

        const isValid =
          date.getFullYear() === year &&
          date.getMonth() === month - 1 &&
          date.getDate() === day;

        if (isValid) {
          validatedRows[rowIndex][dateIndex] = date;

          incidencias.push({
            fila: rowIndex + 2,
            columna: "Fecha",
            valorOriginal: value,
            tipo: "Conversión de texto a fecha",
            valorResultante: date,
            estado: "Corregido"
          });

          return;
        }
      }
    }

    // Formato desconocido o fecha inexistente.
    incidencias.push({
      fila: rowIndex + 2,
      columna: "Fecha",
      valorOriginal: value,
      tipo: "Fecha inválida o formato no reconocido",
      valorResultante: "",
      estado: "Pendiente"
    });
  });

  return {
    rows: validatedRows,
    incidencias: incidencias
  };
}

function validarNumeros(headers, rows) {
  const numericColumns = [
    "Adopcion",
    "Capacitacion",
    "NPS_Plataforma",
    "Horas_Ahorradas",
    "Tickets_Soporte"
  ];

  const validatedRows = rows.map(row => [...row]);
  const incidencias = [];

  numericColumns.forEach(column => {
    const columnIndex = headers.indexOf(column);

    if (columnIndex === -1) {
      throw new Error(
        `No se encontró la columna ${column}.`
      );
    }

    rows.forEach((row, rowIndex) => {
      const value = row[columnIndex];

      // Los campos vacíos se controlan por separado.
      if (
        value === "" ||
        value === null ||
        (typeof value === "string" && value.trim() === "")
      ) {
        return;
      }

      let numericValue = value;

      // Convertir textos numéricos a números.
      if (typeof value === "string") {
        numericValue = Number(value.trim());
      }

      // Comprobar que sea un número válido.
      if (
        typeof numericValue !== "number" ||
        !Number.isFinite(numericValue)
      ) {
        incidencias.push({
          fila: rowIndex + 2,
          columna: column,
          valorOriginal: value,
          tipo: "Valor numérico inválido",
          valorResultante: "",
          estado: "Pendiente"
        });

        return;
      }

      // Tickets_Soporte debe ser entero.
      if (
        column === "Tickets_Soporte" &&
        !Number.isInteger(numericValue)
      ) {
        incidencias.push({
          fila: rowIndex + 2,
          columna: column,
          valorOriginal: value,
          tipo: "Se esperaba un número entero",
          valorResultante: "",
          estado: "Pendiente"
        });

        return;
      }

      // Guardar la conversión si el valor era texto.
      if (typeof value === "string") {
        validatedRows[rowIndex][columnIndex] = numericValue;

        incidencias.push({
          fila: rowIndex + 2,
          columna: column,
          valorOriginal: value,
          tipo: "Conversión de texto a número",
          valorResultante: numericValue,
          estado: "Corregido"
        });
      }
    });
  });

  return {
    rows: validatedRows,
    incidencias: incidencias
  };
}

function detectarIDsDuplicados(headers, rows) {
  const idIndex = headers.indexOf("ID_Respuesta");

  const incidencias = [];
  const idsEncontrados = new Map();

  // Si no existe el encabezado, no podemos realizar el control.
  if (idIndex === -1) return incidencias;

  rows.forEach((row, rowIndex) => {
    const id = String(row[idIndex]).trim();

    // No consideramos los IDs vacíos.
    if (id === "") return;

    // Representación de toda la fila para poder compararla.
    const rowSignature = JSON.stringify(
      row.map(value =>
        value instanceof Date ? value.toISOString() : value
      )
    );

    if (!idsEncontrados.has(id)) {
      idsEncontrados.set(id, new Set([rowSignature]));
      return;
    }

    const signatures = idsEncontrados.get(id);

    const isExactDuplicate = signatures.has(rowSignature);

    incidencias.push({
      fila: rowIndex + 2,
      columna: "ID_Respuesta",
      valorOriginal: row[idIndex],
      tipo: isExactDuplicate
        ? "Duplicado exacto"
        : "ID duplicado con diferencias",
      valorResultante: "",
      estado: "Pendiente"
    });

    signatures.add(rowSignature);
  });

  return incidencias;
}

function resolverDuplicados(headers, rows) {

  const idIndex = headers.indexOf("ID_Respuesta");
  const dateIndex = headers.indexOf("Fecha");

  if (idIndex === -1 || dateIndex === -1) {
    throw new Error(
      "No se encontraron las columnas ID_Respuesta o Fecha."
    );
  }

  const incidencias = [];
  const duplicateGroups = [];
  const grupos = new Map();
  const filasConservar = [];

  // 1. Agrupar registros por ID.
  rows.forEach((row, rowIndex) => {

    const id = String(row[idIndex]).trim();

    // Los registros sin ID continúan para que otras
    // validaciones puedan identificarlos.
    if (id === "") {
      filasConservar.push({
        row: row,
        fila: rowIndex + 2
      });
      return;
    }

    if (!grupos.has(id)) {
      grupos.set(id, []);
    }

    grupos.get(id).push({
      row: row,
      fila: rowIndex + 2
    });
  });

  // 2. Función para comparar registros completos.
  const obtenerFirma = row =>
    JSON.stringify(
      row.map(value =>
        value instanceof Date
          ? value.toISOString()
          : value
      )
    );

  // 3. Analizar cada grupo de IDs.
  grupos.forEach((grupo, id) => {

    // Si aparece una sola vez, conservarlo.
    if (grupo.length === 1) {
      filasConservar.push(grupo[0]);
      return;
    }

    // Registrar el grupo duplicado.
    duplicateGroups.push({
      id: id,
      occurrences: grupo.length
    });

    const firmas = new Set(
      grupo.map(item => obtenerFirma(item.row))
    );

    // 4. Si todos los registros son idénticos.
    if (firmas.size === 1) {
    // Conservar una única copia del registro.
    filasConservar.push(grupo[0]);

    // Registrar solamente los registros duplicados descartados.
    grupo.slice(1).forEach(item => {
      incidencias.push({
        fila: item.fila,
        columna: "ID_Respuesta",
        valorOriginal: id,
        tipo: "Registro duplicado eliminado",
        valorResultante: "Registro descartado",
        estado: "Descartado"
      });
    });

    return;
  }


    // 5. Comprobar que todas las fechas sean válidas.
    const fechasValidas = grupo.every(item => {
      const fecha = item.row[dateIndex];

      return fecha instanceof Date &&
        !isNaN(fecha.getTime());
    });

    if (!fechasValidas) {

      grupo.forEach(item => {
        incidencias.push({
          fila: item.fila,
          columna: "ID_Respuesta",
          valorOriginal: id,
          tipo: "Duplicado con fechas no comparables",
          valorResultante: "Requiere revisión",
          estado: "Pendiente"
        });
      });

      return;
    }

    // 6. Encontrar la fecha más reciente.
    const fechaMasReciente = Math.max(
      ...grupo.map(item =>
        item.row[dateIndex].getTime()
      )
    );

    const registrosRecientes = grupo.filter(item =>
      item.row[dateIndex].getTime() === fechaMasReciente
    );

    const firmasRecientes = new Set(
      registrosRecientes.map(item =>
        obtenerFirma(item.row)
      )
    );

    // 7. Si hay registros diferentes en la fecha más reciente.
    if (firmasRecientes.size > 1) {

      grupo.forEach(item => {
        incidencias.push({
          fila: item.fila,
          columna: "ID_Respuesta",
          valorOriginal: id,
          tipo: "Duplicado con misma fecha y datos diferentes",
          valorResultante: "Requiere revisión",
          estado: "Pendiente"
        });
      });

      return;
    }

    // 8. Conservar una versión más reciente.
    const registroElegido = registrosRecientes[0];

    filasConservar.push(registroElegido);

    incidencias.push({
      fila: registroElegido.fila,
      columna: "ID_Respuesta",
      valorOriginal: id,
      tipo: "Registro más reciente seleccionado",
      valorResultante: "Registro conservado",
      estado: "Conservado"
    });

    // 9. Descartar las versiones anteriores.
    grupo.forEach(item => {

      if (item !== registroElegido) {
        incidencias.push({
          fila: item.fila,
          columna: "ID_Respuesta",
          valorOriginal: id,
          tipo: "Versión anterior descartada",
          valorResultante: "Registro más reciente seleccionado",
          estado: "Descartado"
        });
      }

    });

  });

  // 10. Devolver resultados.
  return {
    rows: filasConservar.map(item => item.row),
    rowNumbers: filasConservar.map(item => item.fila),
    incidencias: incidencias,
    duplicateGroups: duplicateGroups
  };
}

function generarCleanData(headers, rows) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let sheet = ss.getSheetByName("Clean_Data");

  if (!sheet) {
    sheet = ss.insertSheet("Clean_Data");
  }

  // Limpiar el resultado de la ejecución anterior.
  sheet.clearContents();

  const output = [
    headers,
    ...rows
  ];

  sheet.getRange(
    1,
    1,
    output.length,
    headers.length
  ).setValues(output);

  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight("bold");

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, headers.length);
}

function generarSummary(ss, headers, rawRows, schema, results) {

  const EMPTY_VALUE = "—";
  const reportWidth = 6;

  const {
    idEjecucion,
    fechaHora,
    cleanRows,
    allIssues,
    duplicateResult,
    mappingApplication
  } = results;

  // 1. Contabilizar las incidencias por estado.
  const correctedCount = allIssues.filter(
    issue => issue.estado === "Corregido"
  ).length;

  const pendingCount = allIssues.filter(
    issue => issue.estado === "Pendiente"
  ).length;

  const discardedCount = allIssues.filter(
    issue => issue.estado === "Descartado"
  ).length;

  const retainedCount = allIssues.filter(
    issue => issue.estado === "Conservado"
  ).length;

  // 2. Calcular cantidades generales.
  const originalCount = rawRows.length;
  const cleanCount = cleanRows.length;
  const excludedCount = originalCount - cleanCount;

  const duplicateGroups = duplicateResult.duplicateGroups || [];

  // 3. Crear el informe.
  const report = [
    ["INFORME DE CALIDAD DE DATOS", EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Fecha de ejecución", fechaHora, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["ID de ejecución", idEjecucion, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],

    [EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],

    ["RESULTADO DEL PROCESAMIENTO", EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Registros originales", originalCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Registros en Clean_Data", cleanCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Registros excluidos", excludedCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Incidencias corregidas", correctedCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Incidencias pendientes", pendingCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Registros descartados por duplicidad", discardedCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Registros seleccionados por duplicidad", retainedCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Grupos de IDs duplicados", duplicateGroups.length, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["Equivalencias de áreas pendientes", mappingApplication.pendingCount, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],

    [EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],

    ["CALIDAD DE LOS DATOS ORIGINALES", EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE],
    ["COLUMNA", "VACÍOS", "NO VACÍOS", "VALORES ÚNICOS", "MÍNIMO", "MÁXIMO"]
  ];

  // 4. Analizar cada columna del archivo original.
  headers.forEach((header, index) => {

    const values = rawRows.map(row => row[index]);

    const nonEmpty = values.filter(value =>
      value !== "" &&
      value !== null &&
      !(typeof value === "string" && value.trim() === "")
    );

    const emptyCount = values.length - nonEmpty.length;

    const uniqueCount = new Set(
      nonEmpty.map(value => String(value).trim())
    ).size;

    let min = EMPTY_VALUE;
    let max = EMPTY_VALUE;

    if (schema.numericColumns.includes(header)) {

      const numbers = nonEmpty.filter(value =>
        typeof value === "number" && Number.isFinite(value)
      );

      if (numbers.length > 0) {
        min = Math.min(...numbers);
        max = Math.max(...numbers);
      }
    }

    report.push([
      header,
      emptyCount,
      nonEmpty.length,
      uniqueCount,
      min,
      max
    ]);
  });

  // 5. Mostrar el detalle de IDs duplicados.
  report.push([
    EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE,
    EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE
  ]);

  report.push([
    "DETALLE DE IDS DUPLICADOS",
    EMPTY_VALUE, EMPTY_VALUE,
    EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE
  ]);

  report.push([
    "ID",
    "OCURRENCIAS",
    EMPTY_VALUE, EMPTY_VALUE,
    EMPTY_VALUE, EMPTY_VALUE
  ]);

  if (duplicateGroups.length > 0) {

    duplicateGroups.forEach(group => {
      report.push([
        group.id,
        group.occurrences,
        EMPTY_VALUE, EMPTY_VALUE,
        EMPTY_VALUE, EMPTY_VALUE
      ]);
    });

  } else {

    report.push([
      "No se encontraron IDs duplicados",
      EMPTY_VALUE, EMPTY_VALUE,
      EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE
    ]);
  }

  // 6. Crear o actualizar Summary.
  let summarySheet = ss.getSheetByName("Summary");

  if (!summarySheet) {
    summarySheet = ss.insertSheet("Summary");
  }

  summarySheet.clearContents();

  summarySheet.getRange(
    1,
    1,
    report.length,
    reportWidth
  ).setValues(report);

  summarySheet.getRange(1, 1, report.length, reportWidth)
    .setVerticalAlignment("middle");

  summarySheet.autoResizeColumns(1, reportWidth);
}
