import { useMemo, useState } from 'react';
import {
  ClipboardList,
  Eye,
  Plus,
  Search,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  COTIZACION_STATE_BADGE,
  ODS_STATE_BADGE,
  ODS_STATES,
  PRIORITY_BADGE,
  PRIORITY_OPTIONS,
} from '../../utils/constants';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  getClienteNombre,
  getTodayISO,
} from '../../utils/formatters';
import {
  calculateCotizacionTotals,
  ODS_FORWARD_TRANSITIONS,
  validateOdsCreateData,
} from '../../utils/validators';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/modals/Modal';

export function OdsPage() {
  const {
    ods,
    clientes,
    vehiculos,
    usuarios,
    cotizaciones,
    currentUser,
    addOds,
    changeOdsEstado,
    assignOdsResponsables,
  } = useApp();

  const [search, setSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [createOpen, setCreateOpen] = useState(false);
  const [detailOdsId, setDetailOdsId] = useState(null);
  const [assignOdsObj, setAssignOdsObj] = useState(null);

  const asesores = useMemo(
    () => usuarios.filter((u) => u.activo && (u.rol === 'RECEPCIONISTA' || u.rol === 'ADMINISTRADOR')),
    [usuarios]
  );
  const tecnicos = useMemo(
    () => usuarios.filter((u) => u.activo && u.rol === 'TECNICO'),
    [usuarios]
  );

  const canManageAssignments =
    currentUser?.rol === 'ADMINISTRADOR' || currentUser?.rol === 'RECEPCIONISTA';

  const [form, setForm] = useState({
    clienteId: '',
    vehiculoId: '',
    kilometrajeIngreso: '',
    motivoIngreso: '',
    observaciones: '',
    asesorId: '',
    tecnicoId: '',
    fechaRecepcion: getTodayISO(),
    prioridad: 'Normal',
  });
  const [errors, setErrors] = useState({});

  const [assignForm, setAssignForm] = useState({ asesorId: '', tecnicoId: '' });
  const [rollbackModal, setRollbackModal] = useState(null); // { odsObj, targetEstado }
  const [rollbackReason, setRollbackReason] = useState('');
  const [rollbackError, setRollbackError] = useState('');

  const clientVehiculos = useMemo(
    () => vehiculos.filter((v) => v.clienteId === form.clienteId),
    [vehiculos, form.clienteId]
  );

  const scopedOds = useMemo(() => {
    if (currentUser?.rol === 'TECNICO') {
      return ods.filter((o) => o.tecnicoId === currentUser.id);
    }
    return ods;
  }, [ods, currentUser]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedOds.filter((o) => {
      if (filterEstado !== 'Todos' && o.estado !== filterEstado) return false;
      if (!q) return true;
      const cli = clientes.find((c) => c.id === o.clienteId);
      const veh = vehiculos.find((v) => v.id === o.vehiculoId);
      return (
        o.codigo.toLowerCase().includes(q) ||
        getClienteNombre(cli).toLowerCase().includes(q) ||
        (veh?.placa || '').toLowerCase().includes(q) ||
        o.motivoIngreso.toLowerCase().includes(q)
      );
    });
  }, [scopedOds, clientes, vehiculos, search, filterEstado]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const openCreate = () => {
    const firstCli = clientes[0]?.id || '';
    const firstVeh = vehiculos.find((v) => v.clienteId === firstCli);
    setForm({
      clienteId: firstCli,
      vehiculoId: firstVeh?.id || '',
      kilometrajeIngreso: firstVeh?.kilometraje ?? '',
      motivoIngreso: '',
      observaciones: '',
      asesorId: asesores[0]?.id || '',
      tecnicoId: tecnicos[0]?.id || '',
      fechaRecepcion: getTodayISO(),
      prioridad: 'Normal',
    });
    setErrors({});
    setCreateOpen(true);
  };

  const handleClienteChange = (clienteId) => {
    const firstVeh = vehiculos.find((v) => v.clienteId === clienteId);
    setForm((prev) => ({
      ...prev,
      clienteId,
      vehiculoId: firstVeh?.id || '',
      kilometrajeIngreso: firstVeh?.kilometraje ?? '',
    }));
  };

  const handleVehiculoChange = (vehiculoId) => {
    const veh = vehiculos.find((v) => v.id === vehiculoId);
    setForm((prev) => ({
      ...prev,
      vehiculoId,
      kilometrajeIngreso: veh?.kilometraje ?? prev.kilometrajeIngreso,
    }));
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    const check = validateOdsCreateData(form, clientes, vehiculos, getTodayISO());
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    const created = addOds(check.normalized);
    if (created) setCreateOpen(false);
  };

  const handleEstadoSelectChange = (odsItem, targetEstado) => {
    if (targetEstado === odsItem.estado) return;
    const currentIdx = ODS_STATES.indexOf(odsItem.estado);
    const targetIdx = ODS_STATES.indexOf(targetEstado);

    if (targetIdx < currentIdx && currentUser?.rol === 'ADMINISTRADOR') {
      setRollbackModal({ odsObj: odsItem, targetEstado });
      setRollbackReason('');
      setRollbackError('');
      return;
    }
    changeOdsEstado(odsItem.id, targetEstado);
  };

  const getSelectableStates = (odsItem) => {
    if (odsItem.estado === 'Archivado') return ['Archivado'];
    const currentIdx = ODS_STATES.indexOf(odsItem.estado);
    const forward = ODS_FORWARD_TRANSITIONS[odsItem.estado] || [];
    const backward =
      currentUser?.rol === 'ADMINISTRADOR' && currentIdx > 0
        ? [ODS_STATES[currentIdx - 1]]
        : [];
    return Array.from(new Set([...backward, odsItem.estado, ...forward]));
  };

  const detailOds = useMemo(
    () => ods.find((o) => o.id === detailOdsId) || null,
    [ods, detailOdsId]
  );

  const detailCli = detailOds ? clientes.find((c) => c.id === detailOds.clienteId) : null;
  const detailVeh = detailOds ? vehiculos.find((v) => v.id === detailOds.vehiculoId) : null;
  const detailAsesor = detailOds ? usuarios.find((u) => u.id === detailOds.asesorId) : null;
  const detailTecnico = detailOds ? usuarios.find((u) => u.id === detailOds.tecnicoId) : null;
  const detailCots = detailOds ? cotizaciones.filter((c) => c.odsId === detailOds.id) : [];

  const calcCotTotal = (cot) => calculateCotizacionTotals(cot).total;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Órdenes de Servicio (ODS)</h2>
          <p className="page-description">
            {currentUser?.rol === 'TECNICO'
              ? `Mostrando únicamente las órdenes asignadas a ${currentUser.nombre}`
              : 'Control centralizado de recepciones, asignaciones y seguimiento de taller'}
          </p>
        </div>
        <div className="page-actions">
          {canManageAssignments && (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Crear ODS
            </button>
          )}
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
                placeholder="Buscar por código ODS, placa, cliente o motivo..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <select
              className="form-control"
              style={{ width: 'auto', minWidth: 190 }}
              value={filterEstado}
              onChange={(e) => {
                setFilterEstado(e.target.value);
                setPage(1);
              }}
            >
              <option value="Todos">Todos los estados</option>
              {ODS_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {filtered.length} orden(es)
          </span>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No se encontraron órdenes de servicio"
            description="Ajusta los filtros o crea una nueva ODS."
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Orden</th>
                    <th>Cliente y Vehículo</th>
                    <th>Responsables</th>
                    <th>Prioridad</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((o) => {
                    const cli = clientes.find((c) => c.id === o.clienteId);
                    const veh = vehiculos.find((v) => v.id === o.vehiculoId);
                    const asesor = usuarios.find((u) => u.id === o.asesorId);
                    const tec = usuarios.find((u) => u.id === o.tecnicoId);
                    return (
                      <tr key={o.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--electric-600)' }}>
                            {o.codigo}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {formatDate(o.fechaRecepcion)}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {veh?.placa} — {veh ? `${veh.marca} ${veh.modelo}` : ''}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {getClienteNombre(cli)}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {o.motivoIngreso}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: 12.5 }}>
                            <strong>Téc:</strong> {tec?.nombre || 'Sin asignar'}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            <strong>Asesor:</strong> {asesor?.nombre || 'Sin asignar'}
                          </div>
                        </td>
                        <td>
                          <Badge variant={PRIORITY_BADGE[o.prioridad]}>{o.prioridad}</Badge>
                        </td>
                        <td>
                          <select
                            className="form-control"
                            style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                            value={o.estado}
                            disabled={o.estado === 'Archivado'}
                            onChange={(e) => handleEstadoSelectChange(o, e.target.value)}
                          >
                            {getSelectableStates(o).map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="icon-btn primary"
                              title="Consultar detalle completo"
                              onClick={() => setDetailOdsId(o.id)}
                            >
                              <Eye size={16} />
                            </button>
                            {canManageAssignments && o.estado !== 'Archivado' && (
                              <button
                                type="button"
                                className="icon-btn"
                                title="Asignar asesor y técnico"
                                onClick={() => {
                                  setAssignOdsObj(o);
                                  setAssignForm({
                                    asesorId: o.asesorId || '',
                                    tecnicoId: o.tecnicoId || '',
                                  });
                                }}
                              >
                                <UserCheck size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={filtered.length}
              pageSize={pageSize}
              currentPage={page}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Create ODS Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nueva Orden de Servicio (ODS)"
        subtitle="El código correlativo se generará automáticamente al guardar"
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="ods-create-form" className="btn btn-primary">
              Crear Orden de Servicio
            </button>
          </>
        }
      >
        <form id="ods-create-form" onSubmit={handleCreateSubmit} noValidate>
          <div className="form-section">
            <div className="form-section-title">Cliente y Vehículo</div>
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
                {errors.clienteId && <span className="form-error">{errors.clienteId}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">
                  Vehículo del cliente <span className="required">*</span>
                </label>
                <select
                  className={`form-control ${errors.vehiculoId ? 'has-error' : ''}`}
                  value={form.vehiculoId}
                  onChange={(e) => handleVehiculoChange(e.target.value)}
                  disabled={clientVehiculos.length === 0}
                >
                  {clientVehiculos.length === 0 ? (
                    <option value="">El cliente no posee vehículos</option>
                  ) : (
                    clientVehiculos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.placa} — {v.marca} {v.modelo}
                      </option>
                    ))
                  )}
                </select>
                {errors.vehiculoId && <span className="form-error">{errors.vehiculoId}</span>}
              </div>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-title">Recepción y Motivo</div>
            <div className="form-grid-3">
              <div className="form-group">
                <label className="form-label">
                  Fecha de recepción <span className="required">*</span>
                </label>
                <input
                  type="date"
                  min={getTodayISO()}
                  max={getTodayISO()}
                  className={`form-control ${errors.fechaRecepcion ? 'has-error' : ''}`}
                  value={form.fechaRecepcion}
                  onChange={(e) => setForm({ ...form, fechaRecepcion: e.target.value })}
                />
                {errors.fechaRecepcion ? (
                  <span className="form-error">{errors.fechaRecepcion}</span>
                ) : (
                  <span className="form-help">Solo recepción del día actual.</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">
                  Kilometraje de ingreso <span className="required">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className={`form-control ${errors.kilometrajeIngreso ? 'has-error' : ''}`}
                  value={form.kilometrajeIngreso}
                  onChange={(e) => setForm({ ...form, kilometrajeIngreso: e.target.value })}
                />
                {errors.kilometrajeIngreso && (
                  <span className="form-error">{errors.kilometrajeIngreso}</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Prioridad</label>
                <select
                  className="form-control"
                  value={form.prioridad}
                  onChange={(e) => setForm({ ...form, prioridad: e.target.value })}
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid" style={{ marginTop: 14 }}>
              <div className="form-group full">
                <label className="form-label">
                  Motivo de ingreso <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.motivoIngreso ? 'has-error' : ''}`}
                  placeholder="Ej. Mantenimiento 40,000 km / Revisión de frenos"
                  value={form.motivoIngreso}
                  onChange={(e) => setForm({ ...form, motivoIngreso: e.target.value })}
                />
                {errors.motivoIngreso && (
                  <span className="form-error">{errors.motivoIngreso}</span>
                )}
              </div>

              <div className="form-group full">
                <label className="form-label">Observaciones de recepción</label>
                <textarea
                  rows={2}
                  className="form-control"
                  placeholder="Inventario de pertenencias, golpes previos, comentarios del cliente..."
                  value={form.observaciones}
                  style={{
                    resize: 'none',
                    width: '100%',
                    boxSizing: 'border-box',
                  }}
                  onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="form-section" style={{ marginBottom: 0 }}>
            <div className="form-section-title">Asignación de Responsables</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Asesor responsable</label>
                <select
                  className="form-control"
                  value={form.asesorId}
                  onChange={(e) => setForm({ ...form, asesorId: e.target.value })}
                >
                  <option value="">-- Sin asignar --</option>
                  {asesores.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Técnico responsable</label>
                <select
                  className="form-control"
                  value={form.tecnicoId}
                  onChange={(e) => setForm({ ...form, tecnicoId: e.target.value })}
                >
                  <option value="">-- Sin asignar --</option>
                  {tecnicos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nombre} ({t.especialidad})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Assign Modal */}
      <Modal
        isOpen={Boolean(assignOdsObj)}
        onClose={() => setAssignOdsObj(null)}
        title={`Asignar Responsables — ${assignOdsObj?.codigo || ''}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAssignOdsObj(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                assignOdsResponsables(assignOdsObj.id, assignForm.asesorId, assignForm.tecnicoId);
                setAssignOdsObj(null);
              }}
            >
              Guardar asignación
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Asesor de servicio</label>
            <select
              className="form-control"
              value={assignForm.asesorId}
              onChange={(e) => setAssignForm((p) => ({ ...p, asesorId: e.target.value }))}
            >
              <option value="">-- Sin asignar --</option>
              {asesores.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Técnico asignado</label>
            <select
              className="form-control"
              value={assignForm.tecnicoId}
              onChange={(e) => setAssignForm((p) => ({ ...p, tecnicoId: e.target.value }))}
            >
              <option value="">-- Sin asignar --</option>
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre} ({t.especialidad})
                </option>
              ))}
            </select>
          </div>
        </div>
      </Modal>

      {/* Detail ODS Modal */}
      <Modal
        isOpen={Boolean(detailOds)}
        onClose={() => setDetailOdsId(null)}
        title={detailOds ? `Orden de Servicio ${detailOds.codigo}` : ''}
        subtitle={
          detailOds
            ? `Recepcionada el ${formatDate(detailOds.fechaRecepcion)} • Prioridad ${detailOds.prioridad}`
            : ''
        }
        size="xl"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailOdsId(null)}>
            Cerrar
          </button>
        }
      >
        {detailOds && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Badge variant={ODS_STATE_BADGE[detailOds.estado]}>{detailOds.estado}</Badge>
                <Badge variant={PRIORITY_BADGE[detailOds.prioridad]}>
                  Prioridad: {detailOds.prioridad}
                </Badge>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Cambiar estado:</span>
                <select
                  className="form-control"
                  style={{ width: 'auto' }}
                  value={detailOds.estado}
                  disabled={detailOds.estado === 'Archivado'}
                  onChange={(e) => handleEstadoSelectChange(detailOds, e.target.value)}
                >
                  {getSelectableStates(detailOds).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="detail-grid">
              <div className="detail-item">
                <div className="detail-item-label">Cliente</div>
                <div className="detail-item-value">
                  {getClienteNombre(detailCli)} ({detailCli?.telefono})
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Vehículo y Placa</div>
                <div className="detail-item-value">
                  {detailVeh?.marca} {detailVeh?.modelo} — <strong>{detailVeh?.placa}</strong> (
                  {formatNumber(detailOds.kilometrajeIngreso)} km)
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Asesor Responsable</div>
                <div className="detail-item-value">{detailAsesor?.nombre || 'Sin asignar'}</div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Técnico Asignado</div>
                <div className="detail-item-value">{detailTecnico?.nombre || 'Sin asignar'}</div>
              </div>
              <div className="detail-item" style={{ gridColumn: '1 / -1' }}>
                <div className="detail-item-label">Motivo de Ingreso y Observaciones</div>
                <div className="detail-item-value">
                  <div>{detailOds.motivoIngreso}</div>
                  {detailOds.observaciones && (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                      Obs: {detailOds.observaciones}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Diagnóstico */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 14 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Diagnóstico Técnico</h4>
              {detailOds.diagnostico ? (
                <div className="detail-grid">
                  <div className="detail-item">
                    <div className="detail-item-label">Problema Reportado</div>
                    <div className="detail-item-value">{detailOds.diagnostico.problemaReportado}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-item-label">Diagnóstico</div>
                    <div className="detail-item-value">{detailOds.diagnostico.diagnosticoTecnico}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-item-label">Trabajos Recomendados</div>
                    <div className="detail-item-value">{detailOds.diagnostico.trabajosRecomendados}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-item-label">Repuestos Necesarios</div>
                    <div className="detail-item-value">
                      {detailOds.diagnostico.repuestosNecesarios || 'Ninguno especificado'}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Aún no se ha registrado diagnóstico técnico para esta orden.
                </div>
              )}
            </div>

            {/* Cotizaciones asociadas */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 14 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
                Cotizaciones Asociadas ({detailCots.length})
              </h4>
              {detailCots.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Sin cotizaciones registradas para esta ODS.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Fecha</th>
                        <th>Ítems</th>
                        <th>Total</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailCots.map((c) => (
                        <tr key={c.id}>
                          <td><strong>{c.codigo}</strong></td>
                          <td>{formatDate(c.fecha)}</td>
                          <td>
                            {(c.servicios || []).length} serv. / {(c.repuestos || []).length} rep.
                          </td>
                          <td><strong>{formatCurrency(calcCotTotal(c))}</strong></td>
                          <td>
                            <Badge variant={COTIZACION_STATE_BADGE[c.estado]}>{c.estado}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Historial */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 14 }}>
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
                Historial de Actividades
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(detailOds.historial || []).map((h, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '7px 10px',
                      background: 'var(--bg-subtle)',
                      borderRadius: 7,
                      fontSize: 12.5,
                    }}
                  >
                    <div>
                      <strong>{h.accion}</strong>
                      <span style={{ color: 'var(--text-muted)' }}> — {h.usuario}</span>
                    </div>
                    <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDateTime(h.fecha)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Authorized Rollback Modal (Admin only) */}
      <Modal
        isOpen={Boolean(rollbackModal)}
        onClose={() => setRollbackModal(null)}
        title={`Autorizar retroceso — ${rollbackModal?.odsObj?.codigo || ''}`}
        subtitle={
          rollbackModal
            ? `Retroceder de "${rollbackModal.odsObj.estado}" a "${rollbackModal.targetEstado}"`
            : ''
        }
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRollbackModal(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-warning"
              onClick={() => {
                if (!rollbackReason.trim() || rollbackReason.trim().length < 5) {
                  setRollbackError('Ingrese un motivo de al menos 5 caracteres para autorizar el retroceso.');
                  return;
                }
                const ok = changeOdsEstado(rollbackModal.odsObj.id, rollbackModal.targetEstado, {
                  autorizadoRetroceso: true,
                  motivoRetroceso: rollbackReason.trim(),
                });
                if (ok) setRollbackModal(null);
              }}
            >
              Autorizar retroceso
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label">
            Motivo del retroceso autorizado <span className="required">*</span>
          </label>
          <textarea
            rows={3}
            className={`form-control ${rollbackError ? 'has-error' : ''}`}
            placeholder="Ej. Corrección técnica solicitada antes de entregar..."
            value={rollbackReason}
            onChange={(e) => {
              setRollbackReason(e.target.value);
              setRollbackError('');
            }}
          />
          {rollbackError && <span className="form-error">{rollbackError}</span>}
        </div>
      </Modal>
    </div>
  );
}
