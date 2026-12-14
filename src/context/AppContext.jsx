import { createContext, useCallback, useContext, useMemo, useReducer, useState } from 'react';
import {
  INITIAL_ACTIVIDADES,
  INITIAL_CALIFICACIONES,
  INITIAL_CITAS,
  INITIAL_CLIENTES,
  INITIAL_COTIZACIONES,
  INITIAL_MOVIMIENTOS,
  INITIAL_ODS,
  INITIAL_PRODUCTOS,
  INITIAL_RECLAMOS,
  INITIAL_RESERVAS,
  INITIAL_USERS,
  INITIAL_VEHICULOS,
} from '../data/initialData';
import { getTodayISO, padCode } from '../utils/formatters';
import { RECLAMO_NEXT_STATE } from '../utils/constants';
import {
  validateCitaData,
  validateClienteData,
  validateCotizacionData,
  validateOdsCreateData,
  validateOdsTransition,
  validateVehiculoData,
} from '../utils/validators';

const AppContext = createContext(null);

const nowTimestamp = () => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${getTodayISO()}T${hh}:${mm}`;
};

const makeId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const initialState = {
  clientes: INITIAL_CLIENTES,
  vehiculos: INITIAL_VEHICULOS,
  citas: INITIAL_CITAS,
  ods: INITIAL_ODS,
  cotizaciones: INITIAL_COTIZACIONES,
  productos: INITIAL_PRODUCTOS,
  reservas: INITIAL_RESERVAS,
  movimientos: INITIAL_MOVIMIENTOS,
  usuarios: INITIAL_USERS,
  actividades: INITIAL_ACTIVIDADES,
  reclamos: INITIAL_RECLAMOS,
  calificaciones: INITIAL_CALIFICACIONES,
  currentUserId: 'usr-1', // Starts directly logged in as Administrador on Dashboard /
  nextOdsNumber: 11,
  nextCotNumber: 6,
};

function appReducer(state, action) {
  switch (action.type) {
    case 'SET_CURRENT_USER':
      return { ...state, currentUserId: action.payload };

    case 'ADD_ACTIVIDAD':
      return {
        ...state,
        actividades: [action.payload, ...state.actividades].slice(0, 60),
      };

    // CLIENTES
    case 'ADD_CLIENTE':
      return {
        ...state,
        clientes: [action.payload, ...state.clientes],
      };
    case 'UPDATE_CLIENTE':
      return {
        ...state,
        clientes: state.clientes.map((c) => (c.id === action.payload.id ? { ...c, ...action.payload } : c)),
      };
    case 'DELETE_CLIENTE':
      return {
        ...state,
        clientes: state.clientes.filter((c) => c.id !== action.payload),
      };

    // VEHICULOS
    case 'ADD_VEHICULO':
      return {
        ...state,
        vehiculos: [action.payload, ...state.vehiculos],
      };
    case 'UPDATE_VEHICULO':
      return {
        ...state,
        vehiculos: state.vehiculos.map((v) => (v.id === action.payload.id ? { ...v, ...action.payload } : v)),
      };

    // CITAS
    case 'ADD_CITA':
      return {
        ...state,
        citas: [action.payload, ...state.citas],
      };
    case 'UPDATE_CITA':
      return {
        ...state,
        citas: state.citas.map((c) => (c.id === action.payload.id ? { ...c, ...action.payload } : c)),
      };
    case 'DELETE_CITA':
      return {
        ...state,
        citas: state.citas.filter((c) => c.id !== action.payload),
      };

    // ODS
    case 'ADD_ODS':
      return {
        ...state,
        ods: [action.payload, ...state.ods],
        nextOdsNumber: state.nextOdsNumber + 1,
      };
    case 'UPDATE_ODS':
      return {
        ...state,
        ods: state.ods.map((o) => (o.id === action.payload.id ? { ...o, ...action.payload } : o)),
      };

    // COTIZACIONES
    case 'ADD_COTIZACION':
      return {
        ...state,
        cotizaciones: [action.payload, ...state.cotizaciones],
        nextCotNumber: state.nextCotNumber + 1,
      };
    case 'UPDATE_COTIZACION':
      return {
        ...state,
        cotizaciones: state.cotizaciones.map((c) => (c.id === action.payload.id ? { ...c, ...action.payload } : c)),
      };

    // INVENTARIO
    case 'ADD_PRODUCTO':
      return {
        ...state,
        productos: [action.payload, ...state.productos],
      };
    case 'UPDATE_PRODUCTO':
      return {
        ...state,
        productos: state.productos.map((p) => (p.id === action.payload.id ? { ...p, ...action.payload } : p)),
      };
    case 'SET_INVENTARIO_BUNDLE':
      return {
        ...state,
        productos: action.payload.productos ?? state.productos,
        reservas: action.payload.reservas ?? state.reservas,
        movimientos: action.payload.movimientos ?? state.movimientos,
        cotizaciones: action.payload.cotizaciones ?? state.cotizaciones,
      };

    // USUARIOS
    case 'ADD_USUARIO':
      return {
        ...state,
        usuarios: [action.payload, ...state.usuarios],
      };
    case 'UPDATE_USUARIO':
      return {
        ...state,
        usuarios: state.usuarios.map((u) => (u.id === action.payload.id ? { ...u, ...action.payload } : u)),
      };

    // RECLAMOS
    case 'UPDATE_RECLAMO':
      return {
        ...state,
        reclamos: state.reclamos.map((r) => (r.id === action.payload.id ? { ...r, ...action.payload } : r)),
      };

    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message, type = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const currentUser = useMemo(
    () => state.usuarios.find((u) => u.id === state.currentUserId) || state.usuarios[0],
    [state.usuarios, state.currentUserId]
  );

  const pushActividad = useCallback(
    (tipo, descripcion, usuarioNombre) => {
      dispatch({
        type: 'ADD_ACTIVIDAD',
        payload: {
          id: makeId('act'),
          fecha: nowTimestamp(),
          tipo,
          descripcion,
          usuario: usuarioNombre || currentUser?.nombre || 'Sistema',
        },
      });
    },
    [currentUser]
  );

  // Switch simulated user
  const switchUser = useCallback(
    (userId) => {
      const target = state.usuarios.find((u) => u.id === userId);
      if (!target) return false;
      if (!target.activo) {
        notify('El usuario seleccionado está inactivo.', 'error');
        return false;
      }
      dispatch({ type: 'SET_CURRENT_USER', payload: userId });
      notify(`Sesión cambiada a ${target.nombre} (${target.rol})`, 'info');
      return true;
    },
    [state.usuarios, notify]
  );

  // CLIENTES CRUD
  const addCliente = useCallback(
    (data) => {
      const check = validateClienteData(data, state.clientes, null);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return null;
      }
      const nuevo = {
        ...check.normalized,
        id: makeId('cli'),
        fechaRegistro: getTodayISO(),
      };
      dispatch({ type: 'ADD_CLIENTE', payload: nuevo });
      pushActividad(
        'Cliente',
        `Nuevo cliente registrado (${nuevo.tipoPersona === 'Persona jurídica' ? nuevo.razonSocial : `${nuevo.nombres} ${nuevo.apellidos}`})`
      );
      notify('Cliente registrado correctamente.');
      return nuevo;
    },
    [state.clientes, notify, pushActividad]
  );

  const updateCliente = useCallback(
    (id, data) => {
      const check = validateClienteData(data, state.clientes, id);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return false;
      }
      dispatch({ type: 'UPDATE_CLIENTE', payload: { id, ...check.normalized } });
      notify('Datos del cliente actualizados.');
      return true;
    },
    [state.clientes, notify]
  );

  const deleteCliente = useCallback(
    (id) => {
      const tieneVehiculos = state.vehiculos.some((v) => v.clienteId === id);
      const tieneCitas = state.citas.some((c) => c.clienteId === id);
      const tieneOds = state.ods.some((o) => o.clienteId === id);
      if (tieneVehiculos || tieneCitas || tieneOds) {
        notify('No se puede eliminar: el cliente tiene vehículos, citas u ODS asociadas.', 'error');
        return false;
      }
      dispatch({ type: 'DELETE_CLIENTE', payload: id });
      notify('Cliente de prueba eliminado.');
      return true;
    },
    [state.vehiculos, state.citas, state.ods, notify]
  );

  // VEHICULOS CRUD
  const addVehiculo = useCallback(
    (data) => {
      const check = validateVehiculoData(data, state.vehiculos, state.clientes, null);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return null;
      }
      const nuevo = { ...check.normalized, id: makeId('veh') };
      dispatch({ type: 'ADD_VEHICULO', payload: nuevo });
      pushActividad(
        'Vehículo',
        `Vehículo ${nuevo.marca} ${nuevo.modelo} (${nuevo.placa}) registrado`
      );
      notify('Vehículo registrado correctamente.');
      return nuevo;
    },
    [state.vehiculos, state.clientes, notify, pushActividad]
  );

  const updateVehiculo = useCallback(
    (id, data, options = {}) => {
      const check = validateVehiculoData(data, state.vehiculos, state.clientes, id, options);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return false;
      }
      dispatch({ type: 'UPDATE_VEHICULO', payload: { id, ...check.normalized } });
      if (options.allowKmDecrease && options.justificacionKm) {
        pushActividad(
          'Vehículo',
          `Corrección justificada de kilometraje en ${check.normalized.placa}: ${options.justificacionKm}`
        );
      }
      notify('Vehículo actualizado correctamente.');
      return true;
    },
    [state.vehiculos, state.clientes, notify, pushActividad]
  );

  // CITAS CRUD
  const addCita = useCallback(
    (data) => {
      const check = validateCitaData(
        { ...data, estado: 'Pendiente' },
        state.citas,
        state.clientes,
        state.vehiculos,
        null
      );
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return null;
      }
      const nueva = { ...check.normalized, id: makeId('cit'), odsId: null };
      dispatch({ type: 'ADD_CITA', payload: nueva });
      pushActividad('Cita', `Cita programada para el ${nueva.fecha} a las ${nueva.hora}`);
      notify('Cita programada correctamente.');
      return nueva;
    },
    [state.citas, state.clientes, state.vehiculos, notify, pushActividad]
  );

  const updateCita = useCallback(
    (id, data, options = {}) => {
      const existing = state.citas.find((c) => c.id === id);
      if (!existing) {
        notify('La cita no existe.', 'error');
        return false;
      }
      if (existing.estado === 'Cancelada' || existing.estado === 'Atendida') {
        notify(`No se puede modificar una cita en estado ${existing.estado}.`, 'error');
        return false;
      }
      const merged = { ...existing, ...data };
      const check = validateCitaData(
        merged,
        state.citas,
        state.clientes,
        state.vehiculos,
        id,
        options
      );
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return false;
      }
      dispatch({ type: 'UPDATE_CITA', payload: { id, ...check.normalized } });
      if (merged.estado !== existing.estado) {
        pushActividad('Cita', `Cita de ${existing.fecha} ${existing.hora} cambió a ${merged.estado}`);
      }
      notify('Cita actualizada correctamente.');
      return true;
    },
    [state.citas, state.clientes, state.vehiculos, notify, pushActividad]
  );

  const deleteCita = useCallback(
    (id) => {
      const existing = state.citas.find((c) => c.id === id);
      if (existing?.odsId) {
        notify('No se puede eliminar una cita que ya generó una Orden de Servicio.', 'error');
        return false;
      }
      dispatch({ type: 'DELETE_CITA', payload: id });
      notify('Cita eliminada.');
      return true;
    },
    [state.citas, notify]
  );

  // ODS CRUD & WORKFLOW
  const addOds = useCallback(
    (data) => {
      const todayIso = getTodayISO();
      const check = validateOdsCreateData(data, state.clientes, state.vehiculos, todayIso);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        notify(firstErr, 'error');
        return null;
      }
      const codigo = padCode('ODS', state.nextOdsNumber);
      const nueva = {
        ...check.normalized,
        id: makeId('ods'),
        codigo,
        estado: 'Recepción',
        diagnostico: null,
        historial: [
          {
            fecha: nowTimestamp(),
            usuario: currentUser?.nombre || 'Sistema',
            accion: `Creación de orden ${codigo} en Recepción`,
          },
        ],
      };
      dispatch({ type: 'ADD_ODS', payload: nueva });
      pushActividad('ODS', `Nueva orden ${codigo} creada`);
      notify(`Orden de servicio ${codigo} creada correctamente.`);
      return nueva;
    },
    [state.clientes, state.vehiculos, state.nextOdsNumber, currentUser, notify, pushActividad]
  );

  const atenderCitaConOds = useCallback(
    (citaId, extraOdsData = {}) => {
      const cita = state.citas.find((c) => c.id === citaId);
      if (!cita) {
        notify('Cita no encontrada.', 'error');
        return null;
      }
      if (cita.odsId) {
        notify('Esta cita ya generó una Orden de Servicio. No se permiten duplicados.', 'error');
        return null;
      }
      if (cita.estado !== 'Confirmada') {
        notify(
          cita.estado === 'Pendiente'
            ? 'No se puede atender una cita Pendiente directamente. Primero debe confirmarla.'
            : `No se puede atender una cita en estado ${cita.estado}.`,
          'error'
        );
        return null;
      }

      const veh = state.vehiculos.find((v) => v.id === cita.vehiculoId);
      const todayIso = getTodayISO();
      const odsPayload = {
        clienteId: cita.clienteId,
        vehiculoId: cita.vehiculoId,
        kilometrajeIngreso: extraOdsData.kilometrajeIngreso ?? veh?.kilometraje ?? 0,
        motivoIngreso: extraOdsData.motivoIngreso || cita.motivo,
        observaciones: extraOdsData.observaciones ?? cita.observaciones ?? '',
        asesorId: extraOdsData.asesorId || currentUser?.id || '',
        tecnicoId: extraOdsData.tecnicoId || '',
        fechaRecepcion: todayIso,
        prioridad: extraOdsData.prioridad || 'Normal',
        citaId: cita.id,
      };

      const checkOds = validateOdsCreateData(
        odsPayload,
        state.clientes,
        state.vehiculos,
        todayIso
      );
      if (!checkOds.valid) {
        notify(Object.values(checkOds.errors)[0], 'error');
        return null;
      }

      const codigo = padCode('ODS', state.nextOdsNumber);
      const nuevaOds = {
        ...checkOds.normalized,
        id: makeId('ods'),
        codigo,
        estado: 'Recepción',
        diagnostico: null,
        historial: [
          {
            fecha: nowTimestamp(),
            usuario: currentUser?.nombre || 'Sistema',
            accion: `Recepción desde cita confirmada (${cita.fecha} ${cita.hora}) — ${codigo}`,
          },
        ],
      };

      dispatch({ type: 'ADD_ODS', payload: nuevaOds });
      dispatch({
        type: 'UPDATE_CITA',
        payload: { id: cita.id, estado: 'Atendida', odsId: nuevaOds.id },
      });
      pushActividad('Cita', `Cita atendida y convertida en ${codigo}`);
      notify(`Cita atendida correctamente. Se generó la orden ${codigo}.`);
      return nuevaOds;
    },
    [state.citas, state.vehiculos, state.clientes, state.nextOdsNumber, currentUser, notify, pushActividad]
  );

  const updateOds = useCallback(
    (id, data, logMessage) => {
      const existing = state.ods.find((o) => o.id === id);
      if (!existing) return false;
      if (existing.estado === 'Archivado') {
        notify(`La orden ${existing.codigo} está Archivada y no puede modificarse.`, 'error');
        return false;
      }
      const historial = [...(existing.historial || [])];
      if (logMessage) {
        historial.push({
          fecha: nowTimestamp(),
          usuario: currentUser?.nombre || 'Sistema',
          accion: logMessage,
        });
      }
      dispatch({ type: 'UPDATE_ODS', payload: { id, ...data, historial } });
      notify('Orden de servicio actualizada.');
      return true;
    },
    [state.ods, currentUser, notify]
  );

  const changeOdsEstado = useCallback(
    (id, nuevoEstado, options = {}) => {
      const existing = state.ods.find((o) => o.id === id);
      if (!existing || existing.estado === nuevoEstado) return false;

      const check = validateOdsTransition(
        existing,
        nuevoEstado,
        state.cotizaciones,
        currentUser,
        options
      );
      if (!check.valid) {
        if (!check.noop) notify(check.message, 'error');
        return false;
      }

      const motivoSuffix =
        check.isRollback && options.motivoRetroceso
          ? ` (Retroceso autorizado: ${options.motivoRetroceso})`
          : '';
      const accion = `Estado cambiado de "${existing.estado}" a "${nuevoEstado}"${motivoSuffix}`;
      const historial = [
        ...(existing.historial || []),
        {
          fecha: nowTimestamp(),
          usuario: currentUser?.nombre || 'Sistema',
          accion,
        },
      ];
      dispatch({ type: 'UPDATE_ODS', payload: { id, estado: nuevoEstado, historial } });
      pushActividad('Kanban', `${existing.codigo} movida a ${nuevoEstado}`);
      notify(`${existing.codigo} actualizada a ${nuevoEstado}.`);
      return true;
    },
    [state.ods, state.cotizaciones, currentUser, notify, pushActividad]
  );

  const assignOdsResponsables = useCallback(
    (id, asesorId, tecnicoId) => {
      const existing = state.ods.find((o) => o.id === id);
      if (!existing) return false;
      if (existing.estado === 'Archivado') {
        notify(`La orden ${existing.codigo} está Archivada y no puede modificarse.`, 'error');
        return false;
      }
      const asesor = state.usuarios.find((u) => u.id === asesorId);
      const tecnico = state.usuarios.find((u) => u.id === tecnicoId);
      const historial = [
        ...(existing.historial || []),
        {
          fecha: nowTimestamp(),
          usuario: currentUser?.nombre || 'Sistema',
          accion: `Responsables asignados — Asesor: ${asesor?.nombre || 'Sin asignar'}, Técnico: ${tecnico?.nombre || 'Sin asignar'}`,
        },
      ];
      dispatch({ type: 'UPDATE_ODS', payload: { id, asesorId, tecnicoId, historial } });
      pushActividad('ODS', `Responsables actualizados en ${existing.codigo}`);
      notify(`Responsables actualizados en ${existing.codigo}.`);
      return true;
    },
    [state.ods, state.usuarios, currentUser, notify, pushActividad]
  );

  const saveDiagnostico = useCallback(
    (odsId, diagData) => {
      const existing = state.ods.find((o) => o.id === odsId);
      if (!existing) return false;
      if (existing.estado === 'Archivado') {
        notify(`La orden ${existing.codigo} está Archivada y no puede modificarse.`, 'error');
        return false;
      }
      const historial = [
        ...(existing.historial || []),
        {
          fecha: nowTimestamp(),
          usuario: currentUser?.nombre || 'Sistema',
          accion: 'Diagnóstico técnico registrado / actualizado',
        },
      ];
      dispatch({
        type: 'UPDATE_ODS',
        payload: {
          id: odsId,
          diagnostico: {
            ...diagData,
            fechaActualizacion: getTodayISO(),
          },
          historial,
        },
      });
      pushActividad('Diagnóstico', `Diagnóstico actualizado en ${existing.codigo}`);
      notify(`Diagnóstico guardado para ${existing.codigo}.`);
      return true;
    },
    [state.ods, currentUser, notify, pushActividad]
  );

  // COTIZACIONES + INVENTORY RESERVATION RULES
  const addCotizacion = useCallback(
    (data) => {
      const check = validateCotizacionData(data, state.ods, state.productos);
      if (!check.valid) {
        const firstErr =
          check.errors.descuentoPorcentaje ||
          check.errors.impuestoPorcentaje ||
          check.errors.odsId ||
          check.errors.items ||
          'Revise los datos de la cotización.';
        notify(firstErr, 'error');
        return null;
      }
      const codigo = padCode('COT', state.nextCotNumber);
      const nueva = {
        ...check.normalized,
        id: makeId('cot'),
        codigo,
        fecha: getTodayISO(),
      };
      dispatch({ type: 'ADD_COTIZACION', payload: nueva });
      pushActividad('Cotización', `Cotización ${codigo} creada`);
      notify(`Cotización ${codigo} registrada.`);
      return nueva;
    },
    [state.ods, state.productos, state.nextCotNumber, notify, pushActividad]
  );

  const updateCotizacion = useCallback(
    (id, data) => {
      const existing = state.cotizaciones.find((c) => c.id === id);
      if (!existing) return false;
      if (existing.estado === 'Aprobada' || existing.estado === 'Rechazada') {
        notify(`No se puede editar una cotización en estado ${existing.estado}.`, 'error');
        return false;
      }
      const merged = { ...existing, ...data };
      const check = validateCotizacionData(merged, state.ods, state.productos);
      if (!check.valid) {
        const firstErr =
          check.errors.descuentoPorcentaje ||
          check.errors.impuestoPorcentaje ||
          check.errors.odsId ||
          check.errors.items ||
          'Revise los datos de la cotización.';
        notify(firstErr, 'error');
        return false;
      }
      dispatch({ type: 'UPDATE_COTIZACION', payload: { id, ...check.normalized } });
      notify('Cotización actualizada.');
      return true;
    },
    [state.cotizaciones, state.ods, state.productos, notify]
  );

  const aprobarCotizacion = useCallback(
    (cotId) => {
      const cot = state.cotizaciones.find((c) => c.id === cotId);
      if (!cot) return false;
      if (cot.estado === 'Aprobada') {
        notify('Esta cotización ya se encuentra aprobada.', 'warning');
        return false;
      }

      // Prevent duplicate reservations
      const alreadyReserved = state.reservas.some(
        (r) => r.cotizacionId === cotId && r.estado === 'Activa'
      );
      if (alreadyReserved) {
        notify('Ya existen reservas activas para esta cotización.', 'error');
        return false;
      }

      // Aggregate requested spare parts quantities per productId
      const reqByProd = {};
      for (const item of cot.repuestos || []) {
        const qty = Number(item.cantidad || 0);
        if (qty > 0 && item.productoId) {
          reqByProd[item.productoId] = (reqByProd[item.productoId] || 0) + qty;
        }
      }

      // Validate available stock
      for (const [prodId, qtyNeeded] of Object.entries(reqByProd)) {
        const prod = state.productos.find((p) => p.id === prodId);
        if (!prod) {
          notify('Uno de los repuestos de la cotización no existe en inventario.', 'error');
          return false;
        }
        const disponible = prod.stockFisico - prod.stockReservado;
        if (qtyNeeded > disponible) {
          notify(
            `Stock disponible insuficiente para "${prod.nombre}". Solicitado: ${qtyNeeded}, Disponible: ${disponible}.`,
            'error'
          );
          return false;
        }
      }

      // Reserve stock
      const updatedProductos = state.productos.map((p) => {
        const addRes = reqByProd[p.id] || 0;
        if (!addRes) return p;
        return { ...p, stockReservado: p.stockReservado + addRes };
      });

      const newReservas = Object.entries(reqByProd).map(([productoId, cantidadReservada]) => ({
        id: makeId('res'),
        cotizacionId: cot.id,
        odsId: cot.odsId,
        productoId,
        cantidadReservada,
        cantidadEntregada: 0,
        fecha: getTodayISO(),
        estado: 'Activa',
      }));

      const newMovimientos = Object.entries(reqByProd).map(([productoId, cantidad]) => ({
        id: makeId('mov'),
        tipo: 'Reserva',
        productoId,
        cantidad,
        odsId: cot.odsId,
        tecnicoId: null,
        fecha: getTodayISO(),
        nota: `Reserva automática por aprobación ${cot.codigo}`,
      }));

      const updatedCots = state.cotizaciones.map((c) =>
        c.id === cotId ? { ...c, estado: 'Aprobada' } : c
      );

      dispatch({
        type: 'SET_INVENTARIO_BUNDLE',
        payload: {
          productos: updatedProductos,
          reservas: [...newReservas, ...state.reservas],
          movimientos: [...newMovimientos, ...state.movimientos],
          cotizaciones: updatedCots,
        },
      });

      const odsObj = state.ods.find((o) => o.id === cot.odsId);
      if (odsObj) {
        const historial = [
          ...(odsObj.historial || []),
          {
            fecha: nowTimestamp(),
            usuario: currentUser?.nombre || 'Sistema',
            accion: `Cotización ${cot.codigo} aprobada (${Object.keys(reqByProd).length} repuesto(s) reservados en inventario)`,
          },
        ];
        dispatch({ type: 'UPDATE_ODS', payload: { id: odsObj.id, historial } });
      }

      pushActividad(
        'Cotización',
        `${cot.codigo} aprobada${Object.keys(reqByProd).length ? ' y stock reservado en inventario' : ''}`
      );
      notify(`Cotización ${cot.codigo} aprobada correctamente.`);
      return true;
    },
    [state.cotizaciones, state.reservas, state.productos, state.movimientos, state.ods, currentUser, notify, pushActividad]
  );

  const rechazarCotizacion = useCallback(
    (cotId) => {
      const cot = state.cotizaciones.find((c) => c.id === cotId);
      if (!cot) return false;

      // Release any active undelivered reservations linked to this quote
      const activeRes = state.reservas.filter(
        (r) => r.cotizacionId === cotId && r.estado === 'Activa'
      );

      const releaseByProd = {};
      for (const r of activeRes) {
        const pending = Math.max(0, r.cantidadReservada - r.cantidadEntregada);
        if (pending > 0) {
          releaseByProd[r.productoId] = (releaseByProd[r.productoId] || 0) + pending;
        }
      }

      const updatedProductos = state.productos.map((p) => {
        const rel = releaseByProd[p.id] || 0;
        if (!rel) return p;
        return { ...p, stockReservado: Math.max(0, p.stockReservado - rel) };
      });

      const updatedReservas = state.reservas.map((r) =>
        r.cotizacionId === cotId && r.estado === 'Activa'
          ? { ...r, estado: 'Liberada' }
          : r
      );

      const newMovimientos = Object.entries(releaseByProd).map(([productoId, cantidad]) => ({
        id: makeId('mov'),
        tipo: 'Liberación',
        productoId,
        cantidad,
        odsId: cot.odsId,
        tecnicoId: null,
        fecha: getTodayISO(),
        nota: `Liberación de reserva por rechazo/anulación de ${cot.codigo}`,
      }));

      const updatedCots = state.cotizaciones.map((c) =>
        c.id === cotId ? { ...c, estado: 'Rechazada' } : c
      );

      dispatch({
        type: 'SET_INVENTARIO_BUNDLE',
        payload: {
          productos: updatedProductos,
          reservas: updatedReservas,
          movimientos: [...newMovimientos, ...state.movimientos],
          cotizaciones: updatedCots,
        },
      });

      pushActividad('Cotización', `${cot.codigo} marcada como Rechazada`);
      notify(
        Object.keys(releaseByProd).length > 0
          ? `Cotización ${cot.codigo} rechazada y reservas liberadas.`
          : `Cotización ${cot.codigo} marcada como rechazada.`,
        'warning'
      );
      return true;
    },
    [state.cotizaciones, state.reservas, state.productos, state.movimientos, notify, pushActividad]
  );

  // INVENTARIO ACTIONS
  const addProducto = useCallback(
    (data) => {
      const codeNorm = data.codigo.trim().toUpperCase();
      if (state.productos.some((p) => p.codigo.toUpperCase() === codeNorm)) {
        notify(`Ya existe un producto con el código ${codeNorm}.`, 'error');
        return null;
      }
      const nuevo = {
        ...data,
        codigo: codeNorm,
        id: makeId('prod'),
        precio: Number(data.precio),
        stockFisico: Number(data.stockFisico),
        stockReservado: 0,
        stockMinimo: Number(data.stockMinimo),
      };
      dispatch({ type: 'ADD_PRODUCTO', payload: nuevo });
      if (nuevo.stockFisico > 0) {
        const mov = {
          id: makeId('mov'),
          tipo: 'Entrada',
          productoId: nuevo.id,
          cantidad: nuevo.stockFisico,
          odsId: null,
          tecnicoId: null,
          fecha: getTodayISO(),
          nota: 'Stock inicial al registrar producto',
        };
        dispatch({
          type: 'SET_INVENTARIO_BUNDLE',
          payload: { movimientos: [mov, ...state.movimientos] },
        });
      }
      pushActividad('Inventario', `Producto ${codeNorm} - ${nuevo.nombre} registrado`);
      notify('Producto registrado en inventario.');
      return nuevo;
    },
    [state.productos, state.movimientos, notify, pushActividad]
  );

  const updateProducto = useCallback(
    (id, data) => {
      const codeNorm = data.codigo.trim().toUpperCase();
      if (state.productos.some((p) => p.id !== id && p.codigo.toUpperCase() === codeNorm)) {
        notify(`Otro producto ya utiliza el código ${codeNorm}.`, 'error');
        return false;
      }
      dispatch({
        type: 'UPDATE_PRODUCTO',
        payload: {
          id,
          ...data,
          codigo: codeNorm,
          precio: Number(data.precio),
          stockMinimo: Number(data.stockMinimo),
        },
      });
      notify('Producto actualizado correctamente.');
      return true;
    },
    [state.productos, notify]
  );

  const registrarEntradaStock = useCallback(
    ({ productoId, cantidad, nota }) => {
      const qty = Number(cantidad);
      if (!qty || qty <= 0) {
        notify('La cantidad de entrada debe ser mayor a 0.', 'error');
        return false;
      }
      const prod = state.productos.find((p) => p.id === productoId);
      if (!prod) return false;

      const updatedProductos = state.productos.map((p) =>
        p.id === productoId ? { ...p, stockFisico: p.stockFisico + qty } : p
      );
      const mov = {
        id: makeId('mov'),
        tipo: 'Entrada',
        productoId,
        cantidad: qty,
        odsId: null,
        tecnicoId: null,
        fecha: getTodayISO(),
        nota: nota || 'Ingreso de mercadería a almacén',
      };
      dispatch({
        type: 'SET_INVENTARIO_BUNDLE',
        payload: {
          productos: updatedProductos,
          movimientos: [mov, ...state.movimientos],
        },
      });
      pushActividad('Inventario', `Entrada de +${qty} unid. de ${prod.nombre}`);
      notify(`Entrada de +${qty} unidades registrada para ${prod.nombre}.`);
      return true;
    },
    [state.productos, state.movimientos, notify, pushActividad]
  );

  const reservarStockManual = useCallback(
    ({ productoId, cantidad, odsId, nota }) => {
      const qty = Number(cantidad);
      if (!qty || qty <= 0) {
        notify('La cantidad a reservar debe ser mayor a 0.', 'error');
        return false;
      }
      const prod = state.productos.find((p) => p.id === productoId);
      if (!prod) return false;
      const disponible = prod.stockFisico - prod.stockReservado;
      if (qty > disponible) {
        notify(`Stock disponible insuficiente. Disponible: ${disponible}.`, 'error');
        return false;
      }
      const updatedProductos = state.productos.map((p) =>
        p.id === productoId ? { ...p, stockReservado: p.stockReservado + qty } : p
      );
      const newRes = {
        id: makeId('res'),
        cotizacionId: null,
        odsId: odsId || null,
        productoId,
        cantidadReservada: qty,
        cantidadEntregada: 0,
        fecha: getTodayISO(),
        estado: 'Activa',
      };
      const mov = {
        id: makeId('mov'),
        tipo: 'Reserva',
        productoId,
        cantidad: qty,
        odsId: odsId || null,
        tecnicoId: null,
        fecha: getTodayISO(),
        nota: nota || 'Reserva manual de almacén',
      };
      dispatch({
        type: 'SET_INVENTARIO_BUNDLE',
        payload: {
          productos: updatedProductos,
          reservas: [newRes, ...state.reservas],
          movimientos: [mov, ...state.movimientos],
        },
      });
      notify(`Se reservaron ${qty} unidades de ${prod.nombre}.`);
      return true;
    },
    [state.productos, state.reservas, state.movimientos, notify]
  );

  const liberarReserva = useCallback(
    (reservaId) => {
      const res = state.reservas.find((r) => r.id === reservaId);
      if (!res || res.estado !== 'Activa') return false;
      const pendiente = Math.max(0, res.cantidadReservada - res.cantidadEntregada);
      const prod = state.productos.find((p) => p.id === res.productoId);

      const updatedProductos = state.productos.map((p) =>
        p.id === res.productoId
          ? { ...p, stockReservado: Math.max(0, p.stockReservado - pendiente) }
          : p
      );
      const updatedReservas = state.reservas.map((r) =>
        r.id === reservaId ? { ...r, estado: 'Liberada' } : r
      );
      const mov = {
        id: makeId('mov'),
        tipo: 'Liberación',
        productoId: res.productoId,
        cantidad: pendiente,
        odsId: res.odsId,
        tecnicoId: null,
        fecha: getTodayISO(),
        nota: 'Liberación manual de reserva no utilizada',
      };
      dispatch({
        type: 'SET_INVENTARIO_BUNDLE',
        payload: {
          productos: updatedProductos,
          reservas: updatedReservas,
          movimientos: pendiente > 0 ? [mov, ...state.movimientos] : state.movimientos,
        },
      });
      notify(`Reserva liberada (${pendiente} unid. devueltas a disponible de ${prod?.nombre || ''}).`);
      return true;
    },
    [state.reservas, state.productos, state.movimientos, notify]
  );

  const entregarRepuesto = useCallback(
    ({ reservaId, productoId, cantidad, odsId, tecnicoId, nota }) => {
      const qty = Number(cantidad);
      if (!qty || qty <= 0) {
        notify('La cantidad a entregar debe ser mayor a 0.', 'error');
        return false;
      }
      if (!odsId || !tecnicoId) {
        notify('Debe especificar la ODS y el técnico que recibe el repuesto.', 'error');
        return false;
      }

      const prod = state.productos.find((p) => p.id === productoId);
      if (!prod) return false;

      if (qty > prod.stockFisico) {
        notify(`Stock físico insuficiente (${prod.stockFisico} disponibles físicamente).`, 'error');
        return false;
      }

      let updatedReservas = state.reservas;
      let reservedReduction = 0;

      if (reservaId) {
        const res = state.reservas.find((r) => r.id === reservaId);
        if (!res || res.estado !== 'Activa') {
          notify('La reserva seleccionada no está activa.', 'error');
          return false;
        }
        const pendiente = res.cantidadReservada - res.cantidadEntregada;
        if (qty > pendiente) {
          notify(`La entrega (${qty}) excede lo pendiente reservado (${pendiente}).`, 'error');
          return false;
        }
        reservedReduction = Math.min(qty, prod.stockReservado);
        const nuevaEntregada = res.cantidadEntregada + qty;
        const nuevoEstado = nuevaEntregada >= res.cantidadReservada ? 'Entregada' : 'Activa';
        updatedReservas = state.reservas.map((r) =>
          r.id === reservaId
            ? { ...r, cantidadEntregada: nuevaEntregada, estado: nuevoEstado }
            : r
        );
      } else {
        const disponible = prod.stockFisico - prod.stockReservado;
        if (qty > disponible) {
          notify(
            `Entrega directa supera stock disponible (${disponible}). Use una reserva activa o ingrese stock.`,
            'error'
          );
          return false;
        }
      }

      const updatedProductos = state.productos.map((p) =>
        p.id === productoId
          ? {
              ...p,
              stockFisico: p.stockFisico - qty,
              stockReservado: Math.max(0, p.stockReservado - reservedReduction),
            }
          : p
      );

      const odsObj = state.ods.find((o) => o.id === odsId);
      const tecObj = state.usuarios.find((u) => u.id === tecnicoId);

      const mov = {
        id: makeId('mov'),
        tipo: 'Salida',
        productoId,
        cantidad: qty,
        odsId,
        tecnicoId,
        fecha: getTodayISO(),
        nota:
          nota ||
          `Entrega a técnico ${tecObj?.nombre || ''} para ${odsObj?.codigo || ''}`,
      };

      dispatch({
        type: 'SET_INVENTARIO_BUNDLE',
        payload: {
          productos: updatedProductos,
          reservas: updatedReservas,
          movimientos: [mov, ...state.movimientos],
        },
      });

      if (odsObj) {
        const historial = [
          ...(odsObj.historial || []),
          {
            fecha: nowTimestamp(),
            usuario: currentUser?.nombre || 'Sistema',
            accion: `Entrega de ${qty}x ${prod.nombre} al técnico ${tecObj?.nombre || ''}`,
          },
        ];
        dispatch({ type: 'UPDATE_ODS', payload: { id: odsObj.id, historial } });
      }

      pushActividad('Inventario', `Salida de ${qty}x ${prod.nombre} para ${odsObj?.codigo || ''}`);
      notify(`Entrega de ${qty} unid. de ${prod.nombre} registrada.`);
      return true;
    },
    [state.productos, state.reservas, state.movimientos, state.ods, state.usuarios, currentUser, notify, pushActividad]
  );

  // USUARIOS
  const addUsuario = useCallback(
    (data) => {
      if (state.usuarios.some((u) => u.correo.toLowerCase() === data.correo.trim().toLowerCase())) {
        notify('Ya existe un usuario con ese correo electrónico.', 'error');
        return null;
      }
      const colors = ['#1d4ed8', '#0284c7', '#16a34a', '#ea580c', '#7c3aed', '#0f766e'];
      const nuevo = {
        ...data,
        id: makeId('usr'),
        activo: data.activo ?? true,
        avatarColor: colors[state.usuarios.length % colors.length],
      };
      dispatch({ type: 'ADD_USUARIO', payload: nuevo });
      notify(`Usuario ${nuevo.nombre} creado (${nuevo.rol}).`);
      return nuevo;
    },
    [state.usuarios, notify]
  );

  const updateUsuario = useCallback(
    (id, data) => {
      dispatch({ type: 'UPDATE_USUARIO', payload: { id, ...data } });
      notify('Usuario actualizado.');
    },
    [notify]
  );

  const toggleUsuarioActivo = useCallback(
    (id) => {
      if (id === state.currentUserId) {
        notify('No puedes desactivar al usuario activo de la sesión actual.', 'warning');
        return;
      }
      const target = state.usuarios.find((u) => u.id === id);
      if (!target) return;
      dispatch({ type: 'UPDATE_USUARIO', payload: { id, activo: !target.activo } });
      notify(`Usuario ${target.nombre} ${target.activo ? 'desactivado' : 'activado'}.`);
    },
    [state.usuarios, state.currentUserId, notify]
  );

  // RECLAMOS
  const changeReclamoEstado = useCallback(
    (id, nuevoEstado) => {
      const existing = state.reclamos.find((r) => r.id === id);
      if (!existing || existing.estado === nuevoEstado) return;
      
      if (RECLAMO_NEXT_STATE[existing.estado] !== nuevoEstado) {
        notify(
          'Cambio no permitido: el reclamo solo avanza de Pendiente a En proceso y luego a Atendido.',
          'error'
        );
        return;
      }
      dispatch({ type: 'UPDATE_RECLAMO', payload: { id, estado: nuevoEstado } });
      pushActividad('Reclamo', `${existing.codigo} cambió a ${nuevoEstado}`);
      notify(`${existing.codigo} actualizado a ${nuevoEstado}.`);
    },
    [state.reclamos, notify, pushActividad]
  );

  const value = {
    ...state,
    currentUser,
    toasts,
    notify,
    removeToast,
    switchUser,
    addCliente,
    updateCliente,
    deleteCliente,
    addVehiculo,
    updateVehiculo,
    addCita,
    updateCita,
    deleteCita,
    atenderCitaConOds,
    addOds,
    updateOds,
    changeOdsEstado,
    assignOdsResponsables,
    saveDiagnostico,
    addCotizacion,
    updateCotizacion,
    aprobarCotizacion,
    rechazarCotizacion,
    addProducto,
    updateProducto,
    registrarEntradaStock,
    reservarStockManual,
    liberarReserva,
    entregarRepuesto,
    addUsuario,
    updateUsuario,
    toggleUsuarioActivo,
    changeReclamoEstado,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe utilizarse dentro de AppProvider');
  return ctx;
}
