
import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  ClipboardPlus,
  Edit2,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CITA_STATE_BADGE, CITA_STATES } from '../../utils/constants';
import {
  formatDate,
  getClienteNombre,
  getTodayISO,
} from '../../utils/formatters';
import {
  CITA_TRANSITIONS,
  getMaxCitaDateISO,
  validateCitaData,
} from '../../utils/validators';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/modals/Modal';

const emptyForm = {
  clienteId: '',
  vehiculoId: '',
  fecha: getTodayISO(),
  hora: '09:00',
  motivo: '',
  observaciones: '',
  estado: 'Pendiente',
};

export function CitasPage() {
  const {
    citas,
    clientes,
    vehiculos,
    ods,
    addCita,
    updateCita,
    deleteCita,
    atenderCitaConOds,
    notify,
  } = useApp();

  const [viewMode, setViewMode] = useState('tabla');
  const [search, setSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  const [confirmacionEstado, setConfirmacionEstado] = useState(null);

  const clientVehiculos = useMemo(
    () => vehiculos.filter((v) => v.clienteId === form.clienteId),
    [vehiculos, form.clienteId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return [...citas]
      .filter((c) => {
        if (filterEstado !== 'Todos' && c.estado !== filterEstado) return false;
        if (!q) return true;

        const cli = clientes.find((x) => x.id === c.clienteId);
        const veh = vehiculos.find((v) => v.id === c.vehiculoId);

        return (
          getClienteNombre(cli).toLowerCase().includes(q) ||
          (veh?.placa || '').toLowerCase().includes(q) ||
          c.motivo.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        `${b.fecha}${b.hora}`.localeCompare(`${a.fecha}${a.hora}`)
      );
  }, [citas, clientes, vehiculos, search, filterEstado]);

  const groupedByDate = useMemo(() => {
    const map = {};

    [...filtered]
      .sort((a, b) =>
        `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`)
      )
      .forEach((c) => {
        if (!map[c.fecha]) map[c.fecha] = [];
        map[c.fecha].push(c);
      });

    return Object.entries(map).sort(([d1], [d2]) => d1.localeCompare(d2));
  }, [filtered]);

  const openCreate = () => {
    const firstCli = clientes[0]?.id || '';
    const firstVeh = vehiculos.find((v) => v.clienteId === firstCli)?.id || '';

    setEditingId(null);
    setForm({
      ...emptyForm,
      clienteId: firstCli,
      vehiculoId: firstVeh,
      fecha: getTodayISO(),
      estado: 'Pendiente',
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (cita) => {
    if (cita.estado === 'Cancelada' || cita.estado === 'Atendida') {
      notify(`No se puede editar una cita en estado ${cita.estado}.`, 'warning');
      return;
    }
    setEditingId(cita.id);
    setForm({
      clienteId: cita.clienteId,
      vehiculoId: cita.vehiculoId,
      fecha: cita.fecha,
      hora: cita.hora,
      motivo: cita.motivo,
      observaciones: cita.observaciones || '',
      estado: cita.estado,
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleClienteChange = (clienteId) => {
    const firstVeh = vehiculos.find((v) => v.clienteId === clienteId)?.id || '';

    setForm((prev) => ({
      ...prev,
      clienteId,
      vehiculoId: firstVeh,
    }));
  };

  const handleEstadoChange = (cita, nuevoEstado) => {
    const estadosPermitidos = CITA_TRANSITIONS[cita.estado] || [];

    if (!estadosPermitidos.includes(nuevoEstado)) {
      notify(`Transición no permitida de ${cita.estado} a ${nuevoEstado}.`, 'error');
      return;
    }

    if (nuevoEstado === 'Atendida' && cita.odsId) {
      notify('Esta cita ya tiene una orden de servicio asociada.', 'warning');
      return;
    }

    setConfirmacionEstado({
      cita,
      nuevoEstado,
      origen: 'tabla',
    });
  };

  const handleFormEstadoChange = (nuevoEstado) => {
    if (!editingId) return;

    const citaOriginal = citas.find((c) => c.id === editingId);
    if (!citaOriginal) return;

    const estadosPermitidos = CITA_TRANSITIONS[citaOriginal.estado] || [];
    if (!estadosPermitidos.includes(nuevoEstado)) return;

    if (nuevoEstado === 'Atendida' && !citaOriginal.odsId) {
      notify(
        'Para marcar como Atendida debe registrar una atención real usando el botón "Atender / Generar ODS".',
        'warning'
      );
      return;
    }

    setConfirmacionEstado({
      cita: citaOriginal,
      nuevoEstado,
      origen: 'formulario',
    });
  };

  const confirmarCambioEstado = () => {
    if (!confirmacionEstado) return;

    const { cita, nuevoEstado, origen } = confirmacionEstado;

    if (origen === 'tabla') {
      if (nuevoEstado === 'Atendida') {
        atenderCitaConOds(cita.id);
      } else {
        updateCita(cita.id, { estado: nuevoEstado });
      }
    } else {
      setForm((prev) => ({
        ...prev,
        estado: nuevoEstado,
      }));
    }

    setConfirmacionEstado(null);
  };

  const cancelarCambioEstado = () => {
    setConfirmacionEstado(null);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const check = validateCitaData(form, citas, clientes, vehiculos, editingId);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    if (editingId) {
      const ok = updateCita(editingId, check.normalized);
      if (ok) setFormOpen(false);
    } else {
      const created = addCita(check.normalized);
      if (created) setFormOpen(false);
    }
  };

  const citaConfirmacion = confirmacionEstado?.cita;
  const clienteConfirmacion = clientes.find(
    (c) => c.id === citaConfirmacion?.clienteId
  );
  const vehiculoConfirmacion = vehiculos.find(
    (v) => v.id === citaConfirmacion?.vehiculoId
  );

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Programación de Citas</h2>
          <p className="page-description">
            Agenda de recepción y atención programada por cliente y vehículo
          </p>
        </div>

        <div className="page-actions">
          <div className="tabs-bar">
            <button
              type="button"
              className={`tab-btn ${viewMode === 'tabla' ? 'active' : ''}`}
              onClick={() => setViewMode('tabla')}
            >
              <List size={14} /> Tabla
            </button>

            <button
              type="button"
              className={`tab-btn ${viewMode === 'calendario' ? 'active' : ''}`}
              onClick={() => setViewMode('calendario')}
            >
              <Calendar size={14} /> Calendario
            </button>
          </div>

          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Programar Cita
          </button>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-filters">
            <div className="search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                className="form-control"
                placeholder="Buscar por cliente, placa o motivo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="form-control"
              style={{ width: 'auto', minWidth: 180 }}
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
            >
              <option value="Todos">Todos los estados</option>
              {CITA_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {filtered.length} cita(s)
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No hay citas con los filtros actuales"
            description="Registra una nueva cita o limpia los filtros de búsqueda."
          />
        ) : viewMode === 'tabla' ? (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha y Hora</th>
                  <th>Cliente</th>
                  <th>Vehículo</th>
                  <th>Motivo / Observaciones</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((c) => {
                  const cli = clientes.find((x) => x.id === c.clienteId);
                  const veh = vehiculos.find((v) => v.id === c.vehiculoId);
                  const linkedOds = c.odsId ? ods.find((o) => o.id === c.odsId) : null;
                  const estadosPermitidos = CITA_TRANSITIONS[c.estado] || [];
                  const isTerminal = c.estado === 'Cancelada' || c.estado === 'Atendida';

                  return (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>
                          {formatDate(c.fecha)}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--electric-600)',
                            fontWeight: 600,
                          }}
                        >
                          {c.hora} hrs
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {getClienteNombre(cli)}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-muted)',
                          }}
                        >
                          {cli?.telefono}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {veh?.placa || '—'}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-muted)',
                          }}
                        >
                          {veh ? `${veh.marca} ${veh.modelo}` : ''}
                        </div>
                      </td>

                      <td style={{ maxWidth: 300 }}>
                        <div style={{ fontWeight: 500 }}>{c.motivo}</div>
                        {c.observaciones && (
                          <div
                            style={{
                              fontSize: 11.5,
                              color: 'var(--text-muted)',
                            }}
                          >
                            {c.observaciones}
                          </div>
                        )}
                        {linkedOds && (
                          <div style={{ marginTop: 4 }}>
                            <Badge variant="badge-green">{linkedOds.codigo}</Badge>
                          </div>
                        )}
                      </td>

                      <td>
                        <select
                          className="form-control"
                          style={{
                            width: 'auto',
                            padding: '4px 8px',
                            fontSize: 12,
                          }}
                          value={c.estado}
                          disabled={estadosPermitidos.length === 0}
                          onChange={(e) =>
                            handleEstadoChange(c, e.target.value)
                          }
                        >
                          <option value={c.estado}>{c.estado}</option>

                          {estadosPermitidos.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>
                        <div className="table-actions">
                          {c.estado === 'Confirmada' && !c.odsId && (
                            <button
                              type="button"
                              className="icon-btn success"
                              title="Atender cita y generar ODS"
                              onClick={() => handleEstadoChange(c, 'Atendida')}
                            >
                              <ClipboardPlus size={15} />
                            </button>
                          )}

                          <button
                            type="button"
                            className="icon-btn"
                            disabled={isTerminal}
                            title={isTerminal ? `Cita ${c.estado}: no modificable` : 'Editar cita'}
                            onClick={() => openEdit(c)}
                          >
                            <Edit2 size={15} />
                          </button>

                          <button
                            type="button"
                            className="icon-btn danger"
                            disabled={Boolean(c.odsId)}
                            title={c.odsId ? 'Tiene una ODS generada' : 'Eliminar cita'}
                            onClick={() => deleteCita(c.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card-body">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                gap: 14,
              }}
            >
              {groupedByDate.map(([fecha, items]) => (
                <div
                  key={fecha}
                  style={{
                    border: '1px solid var(--border-light)',
                    borderRadius: 12,
                    background: 'var(--bg-subtle)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      padding: '10px 14px',
                      background:
                        fecha === getTodayISO()
                          ? 'var(--electric-500)'
                          : '#0f1e36',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    <span>
                      {formatDate(fecha)} {fecha === getTodayISO() ? '• HOY' : ''}
                    </span>
                    <span>{items.length} cita(s)</span>
                  </div>

                  <div
                    style={{
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    {items.map((c) => {
                      const cli = clientes.find((x) => x.id === c.clienteId);
                      const veh = vehiculos.find((v) => v.id === c.vehiculoId);

                      return (
                        <div
                          key={c.id}
                          style={{
                            background: '#ffffff',
                            border: '1px solid var(--border-light)',
                            borderRadius: 8,
                            padding: 10,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginBottom: 4,
                            }}
                          >
                            <strong
                              style={{
                                fontSize: 13,
                                color: 'var(--electric-600)',
                              }}
                            >
                              {c.hora} hrs • {veh?.placa}
                            </strong>
                            <Badge variant={CITA_STATE_BADGE[c.estado]}>
                              {c.estado}
                            </Badge>
                          </div>

                          <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                            {getClienteNombre(cli)}
                          </div>

                          <div
                            style={{
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                              marginTop: 2,
                            }}
                          >
                            {c.motivo}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Editar Cita' : 'Programar Nueva Cita'}
        subtitle="Seleccione el cliente y uno de sus vehículos registrados"
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormOpen(false)}
            >
              Cancelar
            </button>

            <button
              type="submit"
              form="cita-form"
              className="btn btn-primary"
            >
              {editingId ? 'Guardar cambios' : 'Registrar cita'}
            </button>
          </>
        }
      >
        <form id="cita-form" onSubmit={handleSave} noValidate>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">
                Cliente <span className="required">*</span>
              </label>

              <select
                className={`form-control ${errors.clienteId ? 'has-error' : ''}`}
                value={form.clienteId}
                onChange={(e) => handleClienteChange(e.target.value)}
              >
                <option value="">-- Seleccione cliente --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClienteNombre(c)}
                  </option>
                ))}
              </select>

              {errors.clienteId && (
                <span className="form-error">{errors.clienteId}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Vehículo del cliente <span className="required">*</span>
              </label>

              <select
                className={`form-control ${errors.vehiculoId ? 'has-error' : ''}`}
                value={form.vehiculoId}
                onChange={(e) =>
                  setForm({ ...form, vehiculoId: e.target.value })
                }
                disabled={clientVehiculos.length === 0}
              >
                {clientVehiculos.length === 0 ? (
                  <option value="">
                    El cliente no tiene vehículos registrados
                  </option>
                ) : (
                  clientVehiculos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.placa} — {v.marca} {v.modelo}
                    </option>
                  ))
                )}
              </select>

              {errors.vehiculoId && (
                <span className="form-error">{errors.vehiculoId}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Fecha <span className="required">*</span>
              </label>

              <input
                type="date"
                min={getTodayISO()}
                max={getMaxCitaDateISO()}
                className={`form-control ${errors.fecha ? 'has-error' : ''}`}
                value={form.fecha}
                onChange={(e) =>
                  setForm({ ...form, fecha: e.target.value })
                }
              />

              {errors.fecha && (
                <span className="form-error">{errors.fecha}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Hora <span className="required">*</span>
              </label>

              <input
                type="time"
                min="08:00"
                className={`form-control ${errors.hora ? 'has-error' : ''}`}
                value={form.hora}
                onChange={(e) =>
                  setForm({ ...form, hora: e.target.value })
                }
              />

              {errors.hora && (
                <span className="form-error">{errors.hora}</span>
              )}
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Cada cita reserva 1 hora. El último horario de inicio es a las 5:00 p. m.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Estado</label>

              {editingId ? (
                <select
                  className={`form-control ${errors.estado ? 'has-error' : ''}`}
                  value={form.estado}
                  disabled={
                    (CITA_TRANSITIONS[
                      citas.find((c) => c.id === editingId)?.estado
                    ] || []).filter((st) => st !== 'Atendida').length === 0
                  }
                  onChange={(e) => handleFormEstadoChange(e.target.value)}
                >
                  <option value={form.estado}>{form.estado}</option>

                  {(CITA_TRANSITIONS[
                    citas.find((c) => c.id === editingId)?.estado
                  ] || [])
                    .filter((st) => st !== form.estado && st !== 'Atendida')
                    .map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                </select>
              ) : (
                <input
                  type="text"
                  className="form-control"
                  value="Pendiente"
                  disabled
                />
              )}

              {errors.estado && (
                <span className="form-error">{errors.estado}</span>
              )}
            </div>

            <div className="form-group full">
              <label className="form-label">
                Motivo de la cita <span className="required">*</span>
              </label>

              <input
                type="text"
                className={`form-control ${errors.motivo ? 'has-error' : ''}`}
                placeholder="Ej. Mantenimiento preventivo 30,000 km"
                value={form.motivo}
                onChange={(e) =>
                  setForm({ ...form, motivo: e.target.value })
                }
              />

              {errors.motivo && (
                <span className="form-error">{errors.motivo}</span>
              )}
            </div>

            <div className="form-group full">
              <label className="form-label">Observaciones</label>

              <textarea
                rows={3}
                className="form-control"
                placeholder="Comentarios adicionales del cliente..."
                value={form.observaciones}
                style={{
                  resize: 'none',
                  width: '100%',
                  boxSizing: 'border-box',
                }}
                onChange={(e) =>
                  setForm({ ...form, observaciones: e.target.value })
                }
              />
            </div>
          </div>
        </form>
      </Modal>

      {confirmacionEstado && (
        <Modal
          isOpen={true}
          onClose={cancelarCambioEstado}
          title="Confirmar cambio de estado"
          subtitle="Verifica los detalles antes de continuar."
          size="md"
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={cancelarCambioEstado}
              >
                Cancelar
              </button>

              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmarCambioEstado}
              >
                Confirmar cambio
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 14,
                borderRadius: 10,
                background: 'var(--bg-subtle)',
              }}
            >
              <AlertCircle size={25} color="var(--electric-600)" />

              <div>
                <strong style={{ fontSize: 13 }}>
                  ¿Estás seguro de realizar este cambio?
                </strong>

                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                  }}
                >
                  {confirmacionEstado.nuevoEstado === 'Atendida'
                    ? 'Al marcar la cita como Atendida se registrará la recepción física generando automáticamente una Orden de Servicio (ODS) del día actual.'
                    : 'Esta acción actualizará el estado de la cita.'}
                </p>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 12px', fontSize: 13 }}>
                Detalles de la cita
              </h4>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 14,
                }}
              >
                <div>
                  <span className="form-label">Cliente</span>
                  <strong style={{ display: 'block', fontSize: 13 }}>
                    {getClienteNombre(clienteConfirmacion)}
                  </strong>
                </div>

                <div>
                  <span className="form-label">Vehículo</span>
                  <strong style={{ display: 'block', fontSize: 13 }}>
                    {vehiculoConfirmacion
                      ? `${vehiculoConfirmacion.marca} ${vehiculoConfirmacion.modelo}`
                      : 'No registrado'}
                  </strong>
                </div>

                <div>
                  <span className="form-label">Placa</span>
                  <strong style={{ display: 'block', fontSize: 13 }}>
                    {vehiculoConfirmacion?.placa || 'No registrada'}
                  </strong>
                </div>

                <div>
                  <span className="form-label">Fecha y hora</span>
                  <strong style={{ display: 'block', fontSize: 13 }}>
                    {formatDate(citaConfirmacion.fecha)} - {citaConfirmacion.hora}
                  </strong>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <span className="form-label">Motivo</span>
                  <strong style={{ display: 'block', fontSize: 13 }}>
                    {citaConfirmacion.motivo}
                  </strong>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <span className="form-label">Observaciones</span>
                  <span style={{ display: 'block', fontSize: 13 }}>
                    {citaConfirmacion.observaciones || 'Sin observaciones'}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: 14,
                border: '1px solid var(--border-light)',
                borderRadius: 10,
              }}
            >
              <div>
                <span className="form-label">Estado actual</span>
                <Badge variant={CITA_STATE_BADGE[citaConfirmacion.estado]}>
                  {citaConfirmacion.estado}
                </Badge>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span className="form-label">Nuevo estado</span>
                <Badge
                  variant={CITA_STATE_BADGE[confirmacionEstado.nuevoEstado]}
                >
                  {confirmacionEstado.nuevoEstado}
                </Badge>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
