import {
  CITA_STATES,
  COTIZACION_STATES,
  DOCUMENT_TYPES,
  ODS_STATES,
  PERSON_TYPES,
} from './constants';
import { getTodayISO } from './formatters';

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function normalizeDocumento(numero, tipoDocumento) {
  const clean = String(numero ?? '').replace(/\s+/g, '');
  if (tipoDocumento === 'CE' || tipoDocumento === 'Pasaporte') {
    return clean.toUpperCase();
  }
  return clean;
}

export function normalizeVin(vin) {
  return String(vin ?? '').replace(/\s+/g, '').toUpperCase();
}

export function normalizePlaca(placa) {
  return String(placa ?? '').trim().toUpperCase();
}

function hasMaxTwoDecimals(rawValue) {
  const str = String(rawValue ?? '').trim();
  return /^-?\d+(\.\d{1,2})?$/.test(str);
}

function isStrictIntegerString(rawValue) {
  const str = String(rawValue ?? '').trim();
  return /^-?\d+$/.test(str);
}

// ==========================================
// 1. CLIENTES
// ==========================================
export function validateClienteData(form, clientes = [], editingId = null) {
  const errors = {};
  const tipoPersona = form.tipoPersona;
  const tipoDocumento = form.tipoDocumento;
  const docNorm = normalizeDocumento(form.numeroDocumento, tipoDocumento);

  if (!PERSON_TYPES.includes(tipoPersona)) {
    errors.tipoPersona = 'Seleccione un tipo de persona válido.';
  }

  if (!DOCUMENT_TYPES.includes(tipoDocumento)) {
    errors.tipoDocumento = 'Seleccione un tipo de documento válido.';
  }

  if (!docNorm) {
    errors.numeroDocumento = 'Ingrese el número de documento.';
  } else if (tipoDocumento === 'DNI') {
    if (!/^\d{8}$/.test(docNorm)) {
      errors.numeroDocumento =
        'El DNI debe tener exactamente 8 dígitos numéricos.';
    }
  } else if (tipoDocumento === 'RUC') {
    if (!/^\d{11}$/.test(docNorm)) {
      errors.numeroDocumento =
        'El RUC debe tener exactamente 11 dígitos numéricos.';
    }
  } else if (tipoDocumento === 'CE') {
    if (!/^(?:\d{9}|[A-Z0-9]{6,12})$/.test(docNorm)) {
      errors.numeroDocumento =
        'El CE debe tener 9 dígitos o un formato antiguo de 6 a 12 caracteres alfanuméricos.';
    }
  } else if (tipoDocumento === 'Pasaporte') {
    if (!/^(?:\d{9}|[A-Z]\d{8}|[A-Z0-9]{6,12})$/.test(docNorm)) {
      errors.numeroDocumento =
        'El pasaporte debe tener 9 dígitos, una letra seguida de 8 dígitos o entre 6 y 12 caracteres alfanuméricos.';
    }
  }

  if (!errors.numeroDocumento) {
    const duplicado = clientes.find(
      (c) =>
        c.id !== editingId &&
        c.tipoDocumento === tipoDocumento &&
        normalizeDocumento(c.numeroDocumento, c.tipoDocumento) === docNorm
    );
    if (duplicado) {
      errors.numeroDocumento = `El ${tipoDocumento} ${docNorm} ya está registrado en otro cliente.`;
    }
  }

  const textoRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s'-]+$/;
  if (tipoPersona === 'Persona natural') {
    const nombres = String(form.nombres ?? '').trim();
    const apellidos = String(form.apellidos ?? '').trim();
    if (!nombres) {
      errors.nombres = 'Ingrese los nombres.';
    } else if (!textoRegex.test(nombres)) {
      errors.nombres = 'Los nombres no deben contener números ni caracteres especiales.';
    }
    if (!apellidos) {
      errors.apellidos = 'Ingrese los apellidos.';
    } else if (!textoRegex.test(apellidos)) {
      errors.apellidos = 'Los apellidos no deben contener números ni caracteres especiales.';
    }
  } else {
    const razon = String(form.razonSocial ?? '').trim();
    if (!razon) {
      errors.razonSocial = 'Ingrese la razón social.';
    }
  }

  const telefono = String(form.telefono ?? '').replace(/\s+/g, '');
  if (!telefono) {
    errors.telefono = 'Ingrese un teléfono de contacto.';
  } else if (!/^\d{9}$/.test(telefono)) {
    errors.telefono = 'El teléfono debe contener exactamente 9 dígitos numéricos.';
  }

  const correo = String(form.correo ?? '').trim();
  const correoRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (correo && !correoRegex.test(correo)) {
    errors.correo = 'Ingrese un correo electrónico válido.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      ...form,
      numeroDocumento: docNorm,
      nombres: tipoPersona === 'Persona natural' ? String(form.nombres ?? '').trim() : '',
      apellidos: tipoPersona === 'Persona natural' ? String(form.apellidos ?? '').trim() : '',
      razonSocial: tipoPersona === 'Persona jurídica' ? String(form.razonSocial ?? '').trim() : '',
      telefono,
      correo,
      direccion: String(form.direccion ?? '').trim(),
    },
  };
}

// ==========================================
// 2. VEHÍCULOS
// ==========================================
export function validateVehiculoData(
  form,
  vehiculos = [],
  clientes = [],
  editingId = null,
  options = {}
) {
  const errors = {};
  const currentYear = new Date().getFullYear();
  const placaNorm = normalizePlaca(form.placa);
  const vinNorm = normalizeVin(form.vin);
  const existing = editingId ? vehiculos.find((v) => v.id === editingId) : null;

  if (!form.clienteId || !clientes.some((c) => c.id === form.clienteId)) {
    errors.clienteId = 'Seleccione un cliente propietario existente.';
  }

  const placaRegex = /^[A-Z0-9]{3}-[A-Z0-9]{3}$/;
  if (!placaNorm) {
    errors.placa = 'Ingrese la placa del vehículo.';
  } else if (!placaRegex.test(placaNorm)) {
    errors.placa = 'Formato de placa inválido. Utilice el formato ABC-123.';
  } else if (vehiculos.some((v) => v.id !== editingId && normalizePlaca(v.placa) === placaNorm)) {
    errors.placa = `Ya existe un vehículo registrado con la placa ${placaNorm}.`;
  }

  if (!String(form.marca ?? '').trim()) {
    errors.marca = 'Ingrese la marca del vehículo.';
  }
  if (!String(form.modelo ?? '').trim()) {
    errors.modelo = 'Ingrese el modelo del vehículo.';
  }

  // Año: entero de 4 dígitos, desde 2000 hasta el año actual
  const añoRaw = String(form.año ?? '').trim();
  const añoNum = Number(añoRaw);
  if (!añoRaw) {
    errors.año = 'Ingrese el año de fabricación.';
  } else if (!/^\d{4}$/.test(añoRaw) || !Number.isInteger(añoNum)) {
    errors.año = 'El año debe ser un número entero de 4 dígitos.';
  } else if (añoNum < 2000) {
    errors.año = 'El año de fabricación permitido es desde el año 2000 en adelante.';
  } else if (añoNum > currentYear) {
    errors.año = `No se permiten años futuros. El año máximo permitido es ${currentYear}.`;
  }

  // Kilometraje: entero >= 0, sin decimales, sin letras, sin límite superior fijo
  const kmRaw = String(form.kilometraje ?? '').trim();
  const kmNum = Number(kmRaw);
  if (kmRaw === '') {
    errors.kilometraje = 'Ingrese el kilometraje del vehículo.';
  } else if (!isStrictIntegerString(kmRaw) || !Number.isSafeInteger(kmNum)) {
    errors.kilometraje = 'El kilometraje debe ser un número entero válido sin decimales ni letras.';
  } else if (kmNum < 0) {
    errors.kilometraje = 'El kilometraje no puede ser negativo.';
  } else if (
    existing &&
    kmNum < Number(existing.kilometraje) &&
    !(options.allowKmDecrease && String(options.justificacionKm ?? '').trim().length >= 5)
  ) {
    errors.kilometraje = `El kilometraje nuevo (${kmNum} km) no puede ser menor al registrado anteriormente (${existing.kilometraje} km) sin una corrección justificada.`;
  }

  // VIN / Número de chasis
  const existingVinNorm = existing ? normalizeVin(existing.vin) : '';
  const isLegacyUnchangedIncompleteVin =
    Boolean(existing) &&
    Boolean(existingVinNorm) &&
    vinNorm === existingVinNorm &&
    !/^[A-HJ-NPR-Z0-9]{17}$/.test(existingVinNorm);

  if (vinNorm) {
    if (!isLegacyUnchangedIncompleteVin) {
      if (/[IOQ]/.test(vinNorm)) {
        errors.vin = 'El VIN estándar no permite las letras I, O ni Q.';
      } else if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vinNorm)) {
        errors.vin = 'El VIN estándar debe tener exactamente 17 caracteres alfanuméricos válidos.';
      }
    }

    if (!errors.vin) {
      const vinDuplicado = vehiculos.find(
        (v) => v.id !== editingId && normalizeVin(v.vin) === vinNorm
      );
      if (vinDuplicado) {
        errors.vin = `El VIN / Chasis ${vinNorm} ya está registrado en otro vehículo (${vinDuplicado.placa}).`;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      clienteId: form.clienteId,
      placa: placaNorm,
      marca: String(form.marca ?? '').trim(),
      modelo: String(form.modelo ?? '').trim(),
      año: añoNum,
      color: String(form.color ?? '').trim() || 'No especificado',
      vin: vinNorm,
      kilometraje: kmNum,
    },
  };
}

// ==========================================
// 3. ÓRDENES DE SERVICIO (ODS)
// ==========================================
export const ODS_FORWARD_TRANSITIONS = {
  Recepción: ['Diagnóstico'],
  Diagnóstico: ['Repuestos', 'Aprobación'],
  Repuestos: ['Aprobación', 'Reparación'],
  Aprobación: ['Repuestos', 'Reparación'],
  Reparación: ['Control de Calidad'],
  'Control de Calidad': ['Entrega'],
  Entrega: ['Archivado'],
  Archivado: [],
};

export function validateOdsCreateData(form, clientes = [], vehiculos = [], todayIso = getTodayISO()) {
  const errors = {};

  if (!form.clienteId || !clientes.some((c) => c.id === form.clienteId)) {
    errors.clienteId = 'Seleccione un cliente válido.';
  }

  const veh = vehiculos.find((v) => v.id === form.vehiculoId);
  if (!form.vehiculoId || !veh) {
    errors.vehiculoId = 'Seleccione un vehículo válido del cliente.';
  } else if (form.clienteId && veh.clienteId !== form.clienteId) {
    errors.vehiculoId = 'El vehículo seleccionado no pertenece al cliente indicado.';
  }

  const fecha = String(form.fechaRecepcion ?? '').trim();
  if (!fecha) {
    errors.fechaRecepcion = 'La fecha de recepción es obligatoria.';
  } else if (fecha > todayIso) {
    errors.fechaRecepcion = `No se permiten fechas futuras. La recepción física solo puede registrarse con la fecha del día actual (${todayIso}).`;
  } else if (fecha !== todayIso) {
    errors.fechaRecepcion = `La fecha de recepción debe corresponder al día actual (${todayIso}).`;
  }

  const kmRaw = String(form.kilometrajeIngreso ?? '').trim();
  const kmNum = Number(kmRaw);
  if (kmRaw === '') {
    errors.kilometrajeIngreso = 'Ingrese el kilometraje de ingreso.';
  } else if (!isStrictIntegerString(kmRaw) || !Number.isSafeInteger(kmNum) || kmNum < 0) {
    errors.kilometrajeIngreso = 'El kilometraje de ingreso debe ser un número entero no negativo.';
  }

  if (!String(form.motivoIngreso ?? '').trim()) {
    errors.motivoIngreso = 'Ingrese el motivo de ingreso.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      ...form,
      fechaRecepcion: fecha,
      kilometrajeIngreso: kmNum,
      motivoIngreso: String(form.motivoIngreso ?? '').trim(),
      observaciones: String(form.observaciones ?? '').trim(),
    },
  };
}

export function validateOdsTransition(
  odsItem,
  nuevoEstado,
  cotizaciones = [],
  currentUser = null,
  options = {}
) {
  if (!odsItem) {
    return { valid: false, message: 'Orden de servicio no encontrada.' };
  }
  if (!ODS_STATES.includes(nuevoEstado)) {
    return { valid: false, message: `El estado "${nuevoEstado}" no es válido.` };
  }
  if (odsItem.estado === nuevoEstado) {
    return { valid: false, message: 'La orden ya se encuentra en ese estado.', noop: true };
  }
  if (odsItem.estado === 'Archivado') {
    return {
      valid: false,
      message: `La orden ${odsItem.codigo} está Archivada y no puede modificarse.`,
    };
  }

  const currentIdx = ODS_STATES.indexOf(odsItem.estado);
  const nextIdx = ODS_STATES.indexOf(nuevoEstado);

  // Retroceso de estado
  if (nextIdx < currentIdx) {
    if (currentUser?.rol !== 'ADMINISTRADOR' || !options.autorizadoRetroceso) {
      return {
        valid: false,
        message:
          'No se permite retroceder de estado sin una operación autorizada por un Administrador.',
      };
    }
    if (currentIdx - nextIdx > 1) {
      return {
        valid: false,
        message: 'Un retroceso autorizado solo puede realizarse de una etapa a la vez.',
      };
    }
    return { valid: true, isRollback: true };
  }

  // Avance: verificar etapas permitidas (sin saltos arbitrarios)
  const permitidos = ODS_FORWARD_TRANSITIONS[odsItem.estado] || [];
  if (!permitidos.includes(nuevoEstado)) {
    return {
      valid: false,
      message: `No se puede saltar de "${odsItem.estado}" a "${nuevoEstado}". Etapas válidas: ${permitidos.join(' o ') || 'ninguna'}.`,
    };
  }

  // Regla: al salir de Diagnóstico debe existir diagnóstico técnico registrado
  if (odsItem.estado === 'Diagnóstico' && !odsItem.diagnostico) {
    return {
      valid: false,
      message: `Debe registrar el diagnóstico técnico de ${odsItem.codigo} antes de avanzar a ${nuevoEstado}.`,
    };
  }

  // Regla: pasar a Reparación requiere cotización aprobada
  if (nuevoEstado === 'Reparación') {
    const tieneCotAprobada = cotizaciones.some(
      (c) => c.odsId === odsItem.id && c.estado === 'Aprobada'
    );
    if (!tieneCotAprobada) {
      return {
        valid: false,
        message: `No se puede pasar ${odsItem.codigo} a Reparación sin una cotización aprobada.`,
      };
    }
  }

  // Regla: pasar a Entrega solo es posible desde Control de Calidad (ya garantizado por ODS_FORWARD_TRANSITIONS)
  return { valid: true, isRollback: false };
}

// ==========================================
// 4. COTIZACIONES
// ==========================================
export function calculateCotizacionTotals(cot) {
  const subServ = (cot?.servicios || []).reduce((acc, s) => {
    const qty = Number(s.cantidad);
    const price = Number(s.precioUnitario);
    if (!Number.isFinite(qty) || !Number.isFinite(price) || qty < 0 || price < 0) return acc;
    return acc + qty * price;
  }, 0);

  const subRep = (cot?.repuestos || []).reduce((acc, r) => {
    const qty = Number(r.cantidad);
    const price = Number(r.precioUnitario);
    if (!Number.isFinite(qty) || !Number.isFinite(price) || qty < 0 || price < 0) return acc;
    return acc + qty * price;
  }, 0);

  const subtotal = round2(subServ + subRep);
  const descRaw = Number(cot?.descuentoPorcentaje);
  const descPct = Number.isFinite(descRaw) ? Math.min(100, Math.max(0, descRaw)) : 0;
  const igvRaw = Number(cot?.impuestoPorcentaje);
  const igvPct = Number.isFinite(igvRaw) ? Math.min(100, Math.max(0, igvRaw)) : 0;

  const descuento = round2(subtotal * (descPct / 100));
  const base = round2(Math.max(0, subtotal - descuento));
  const impuesto = round2(base * (igvPct / 100));
  const total = round2(Math.max(0, base + impuesto));

  return {
    subServ: round2(subServ),
    subRep: round2(subRep),
    subtotal,
    descuento,
    base,
    impuesto,
    total,
  };
}

export function validateCotizacionData(form, odsList = [], productos = []) {
  const errors = {};
  const MAX_MONTO = 9999999.99;

  if (!form.odsId || !odsList.some((o) => o.id === form.odsId)) {
    errors.odsId = 'Seleccione una orden de servicio válida.';
  }

  // Validar descuento (%)
  const descRaw = String(form.descuentoPorcentaje ?? '').trim();
  const descNum = Number(descRaw);
  if (descRaw === '') {
    errors.descuentoPorcentaje = 'El porcentaje de descuento es obligatorio (use 0 si no aplica).';
  } else if (!Number.isFinite(descNum) || Number.isNaN(descNum)) {
    errors.descuentoPorcentaje = 'Ingrese un valor numérico válido para el descuento.';
  } else if (descNum < 0) {
    errors.descuentoPorcentaje = 'El descuento no puede ser negativo.';
  } else if (descNum > 100) {
    errors.descuentoPorcentaje = 'El descuento no puede superar el 100%.';
  } else if (!hasMaxTwoDecimals(descRaw)) {
    errors.descuentoPorcentaje = 'El descuento admite como máximo 2 decimales.';
  }

  // Validar impuesto / IGV (%)
  const igvRaw = String(form.impuestoPorcentaje ?? '').trim();
  const igvNum = Number(igvRaw);
  if (igvRaw === '') {
    errors.impuestoPorcentaje = 'El porcentaje de IGV es obligatorio.';
  } else if (!Number.isFinite(igvNum) || Number.isNaN(igvNum)) {
    errors.impuestoPorcentaje = 'Ingrese un valor numérico válido para el impuesto.';
  } else if (igvNum < 0 || igvNum > 50) {
    errors.impuestoPorcentaje = 'El impuesto debe estar entre 0% y 50%.';
  } else if (!hasMaxTwoDecimals(igvRaw)) {
    errors.impuestoPorcentaje = 'El impuesto admite como máximo 2 decimales.';
  }

  // Validar servicios
  const servicios = form.servicios || [];
  const repuestos = form.repuestos || [];
  const servicioErrors = {};
  const repuestoErrors = {};

  if (servicios.length === 0 && repuestos.length === 0) {
    errors.items = 'Agregue al menos un servicio o un repuesto a la cotización.';
  }

  servicios.forEach((srv, idx) => {
    const rowErr = {};
    if (!String(srv.descripcion ?? '').trim()) {
      rowErr.descripcion = 'Describa el servicio.';
    }
    const cantRaw = String(srv.cantidad ?? '').trim();
    const cantNum = Number(cantRaw);
    if (cantRaw === '' || !isStrictIntegerString(cantRaw) || cantNum <= 0) {
      rowErr.cantidad = 'Cantidad entera > 0.';
    }

    const precioRaw = String(srv.precioUnitario ?? '').trim();
    const precioNum = Number(precioRaw);
    if (
      precioRaw === '' ||
      !Number.isFinite(precioNum) ||
      Number.isNaN(precioNum) ||
      precioNum <= 0
    ) {
      rowErr.precioUnitario = 'El precio debe ser mayor a S/ 0.00.';
    } else if (precioNum > MAX_MONTO) {
      rowErr.precioUnitario = 'El precio excede el límite permitido.';
    } else if (!hasMaxTwoDecimals(precioRaw)) {
      rowErr.precioUnitario = 'Máximo 2 decimales.';
    }

    if (Object.keys(rowErr).length > 0) {
      servicioErrors[idx] = rowErr;
    }
  });

  repuestos.forEach((rep, idx) => {
    const rowErr = {};
    if (!rep.productoId || !productos.some((p) => p.id === rep.productoId)) {
      rowErr.productoId = 'Seleccione un repuesto válido.';
    }

    const cantRaw = String(rep.cantidad ?? '').trim();
    const cantNum = Number(cantRaw);
    if (cantRaw === '' || !isStrictIntegerString(cantRaw) || cantNum <= 0) {
      rowErr.cantidad = 'Cantidad entera > 0.';
    }

    const precioRaw = String(rep.precioUnitario ?? '').trim();
    const precioNum = Number(precioRaw);
    if (
      precioRaw === '' ||
      !Number.isFinite(precioNum) ||
      Number.isNaN(precioNum) ||
      precioNum <= 0
    ) {
      rowErr.precioUnitario = 'El precio debe ser mayor a S/ 0.00.';
    } else if (precioNum > MAX_MONTO) {
      rowErr.precioUnitario = 'El precio excede el límite permitido.';
    } else if (!hasMaxTwoDecimals(precioRaw)) {
      rowErr.precioUnitario = 'Máximo 2 decimales.';
    }

    if (Object.keys(rowErr).length > 0) {
      repuestoErrors[idx] = rowErr;
    }
  });

  if (Object.keys(servicioErrors).length > 0) {
    errors.servicioErrors = servicioErrors;
    errors.items = errors.items || 'Revise las cantidades y precios en la sección de servicios.';
  }
  if (Object.keys(repuestoErrors).length > 0) {
    errors.repuestoErrors = repuestoErrors;
    errors.items = errors.items || 'Revise las cantidades y precios en la sección de repuestos.';
  }

  const estadoFinal = COTIZACION_STATES.includes(form.estado)
    ? form.estado
    : 'Pendiente de aprobación';

  const normalized = {
    ...form,
    estado: estadoFinal,
    descuentoPorcentaje: Number.isFinite(descNum) ? round2(descNum) : 0,
    impuestoPorcentaje: Number.isFinite(igvNum) ? round2(igvNum) : 0,
    observaciones: String(form.observaciones ?? '').trim(),
    servicios: servicios.map((s) => ({
      ...s,
      descripcion: String(s.descripcion ?? '').trim(),
      cantidad: Number(s.cantidad),
      precioUnitario: round2(s.precioUnitario),
    })),
    repuestos: repuestos.map((r) => ({
      ...r,
      cantidad: Number(r.cantidad),
      precioUnitario: round2(r.precioUnitario),
    })),
  };

  const totals = calculateCotizacionTotals(normalized);
  if (totals.total < 0 || !Number.isFinite(totals.total)) {
    errors.items = 'El total calculado no es válido.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized,
    totals,
  };
}

// ==========================================
// 5. CITAS
// ==========================================
export const CITA_TRANSITIONS = {
  Pendiente: ['Confirmada'],
  Confirmada: ['Atendida', 'Cancelada'],
  Atendida: [],
  Cancelada: [],
};

export function getMaxCitaDateISO() {
  const today = new Date();
  const year = today.getFullYear();
  const nextMonth = today.getMonth() + 1;
  const lastDayNextMonth = new Date(year, nextMonth + 1, 0).getDate();
  const day = Math.min(today.getDate(), lastDayNextMonth);
  const maxDate = new Date(year, nextMonth, day);

  const yyyy = maxDate.getFullYear();
  const mm = String(maxDate.getMonth() + 1).padStart(2, '0');
  const dd = String(maxDate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function validateCitaTransition(
  citaActual,
  nuevoEstado,
  options = {}
) {
  if (!citaActual) {
    return { valid: false, message: 'Cita no encontrada.' };
  }
  if (!CITA_STATES.includes(nuevoEstado)) {
    return { valid: false, message: `El estado "${nuevoEstado}" no es válido para una cita.` };
  }
  if (citaActual.estado === nuevoEstado) {
    return { valid: false, message: 'La cita ya se encuentra en ese estado.', noop: true };
  }
  if (citaActual.estado === 'Cancelada') {
    return {
      valid: false,
      message: 'No se puede modificar una cita cancelada.',
    };
  }
  if (citaActual.estado === 'Atendida') {
    return {
      valid: false,
      message: 'No se puede modificar una cita que ya fue atendida.',
    };
  }

  const permitidos = CITA_TRANSITIONS[citaActual.estado] || [];
  if (!permitidos.includes(nuevoEstado)) {
    if (citaActual.estado === 'Pendiente' && nuevoEstado === 'Atendida') {
      return {
        valid: false,
        message:
          'No se puede pasar una cita de Pendiente directamente a Atendida. Primero debe confirmarla.',
      };
    }
    return {
      valid: false,
      message: `Transición no permitida de "${citaActual.estado}" a "${nuevoEstado}".`,
    };
  }

  if (nuevoEstado === 'Atendida' && !options.odsId && !citaActual.odsId) {
    return {
      valid: false,
      message:
        'Para marcar la cita como Atendida debe existir una atención real registrada (Orden de Servicio asociada).',
    };
  }

  return { valid: true };
}

export function validateCitaData(
  form,
  citas = [],
  clientes = [],
  vehiculos = [],
  editingId = null,
  options = {}
) {
  const errors = {};
  const hoy = getTodayISO();
  const maxFecha = getMaxCitaDateISO();
  const existing = editingId ? citas.find((c) => c.id === editingId) : null;

  if (existing && (existing.estado === 'Cancelada' || existing.estado === 'Atendida')) {
    errors.estado = `No se puede modificar una cita en estado ${existing.estado}.`;
    return { valid: false, errors, normalized: form };
  }

  if (!form.clienteId || !clientes.some((c) => c.id === form.clienteId)) {
    errors.clienteId = 'Seleccione un cliente válido.';
  }

  const veh = vehiculos.find((v) => v.id === form.vehiculoId);
  if (!form.vehiculoId || !veh) {
    errors.vehiculoId = 'Seleccione un vehículo válido.';
  } else if (form.clienteId && veh.clienteId !== form.clienteId) {
    errors.vehiculoId = 'El vehículo seleccionado no pertenece al cliente indicado.';
  }

  const fecha = String(form.fecha ?? '').trim();
  if (!fecha) {
    errors.fecha = 'Ingrese la fecha de la cita.';
  } else if (fecha < hoy) {
    errors.fecha = 'No puede registrar una cita en una fecha anterior a hoy.';
  } else if (fecha > maxFecha) {
    errors.fecha = 'Solo puede programar citas dentro del próximo mes.';
  }

  const hora = String(form.hora ?? '').trim();
  if (!hora) {
    errors.hora = 'Ingrese la hora de la cita.';
  } else if (hora < '08:00' || hora > '17:00') {
    errors.hora = 'El horario disponible es de 08:00 a 17:00.';
  }

  if (!String(form.motivo ?? '').trim()) {
    errors.motivo = 'Ingrese el motivo de la cita.';
  }

  if (fecha && hora && hora >= '08:00' && hora <= '17:00') {
    const citasMismoHorario = citas.filter(
      (c) =>
        c.id !== editingId &&
        c.fecha === fecha &&
        c.hora === hora &&
        c.estado !== 'Cancelada'
    );
    if (citasMismoHorario.some((c) => c.clienteId === form.clienteId)) {
      errors.hora = 'Este cliente ya tiene una cita registrada en esa fecha y hora.';
    } else if (citasMismoHorario.length >= 4) {
      errors.hora = 'Ese horario ya alcanzó el límite de 4 citas simultáneas.';
    }
  }

  const targetEstado = editingId ? form.estado : 'Pendiente';
  if (!CITA_STATES.includes(targetEstado)) {
    errors.estado = 'Seleccione un estado válido para la cita.';
  } else if (existing && targetEstado !== existing.estado) {
    const transCheck = validateCitaTransition(existing, targetEstado, options);
    if (!transCheck.valid) {
      errors.estado = transCheck.message;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      ...form,
      estado: targetEstado,
      fecha,
      hora,
      motivo: String(form.motivo ?? '').trim(),
      observaciones: String(form.observaciones ?? '').trim(),
    },
  };
}
