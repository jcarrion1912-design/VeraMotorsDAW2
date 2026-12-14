import { useMemo, useState } from 'react';
import { Car, Edit2, Eye, Plus, Search, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ODS_STATE_BADGE } from '../../utils/constants';
import { formatDate, formatNumber, getClienteNombre } from '../../utils/formatters';
import { validateVehiculoData } from '../../utils/validators';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/modals/Modal';

const CURRENT_YEAR = new Date().getFullYear();

const emptyForm = {
  clienteId: '',
  placa: '',
  marca: '',
  modelo: '',
  año: CURRENT_YEAR,
  color: '',
  vin: '',
  kilometraje: '',
};

export function VehiculosPage() {
  const {
    vehiculos,
    clientes,
    ods,
    usuarios,
    currentUser,
    addVehiculo,
    updateVehiculo,
  } = useApp();

  const [search, setSearch] = useState('');
  const [filterMarca, setFilterMarca] = useState('Todas');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [allowKmDecrease, setAllowKmDecrease] = useState(false);
  const [justificacionKm, setJustificacionKm] = useState('');

  const [detailVehiculo, setDetailVehiculo] = useState(null);

  const marcas = useMemo(() => {
    const set = new Set(vehiculos.map((v) => v.marca).filter(Boolean));
    return Array.from(set).sort();
  }, [vehiculos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehiculos.filter((v) => {
      if (filterMarca !== 'Todas' && v.marca !== filterMarca) return false;
      if (!q) return true;
      const owner = clientes.find((c) => c.id === v.clienteId);
      const ownerName = getClienteNombre(owner).toLowerCase();
      return (
        v.placa.toLowerCase().includes(q) ||
        v.marca.toLowerCase().includes(q) ||
        v.modelo.toLowerCase().includes(q) ||
        ownerName.includes(q)
      );
    });
  }, [vehiculos, clientes, search, filterMarca]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      clienteId: clientes[0]?.id || '',
    });
    setAllowKmDecrease(false);
    setJustificacionKm('');
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (veh) => {
    setEditingId(veh.id);
    setForm({
      clienteId: veh.clienteId,
      placa: veh.placa,
      marca: veh.marca,
      modelo: veh.modelo,
      año: veh.año,
      color: veh.color,
      vin: veh.vin || '',
      kilometraje: veh.kilometraje,
    });
    setAllowKmDecrease(false);
    setJustificacionKm('');
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const kmOptions = { allowKmDecrease, justificacionKm };
    const check = validateVehiculoData(form, vehiculos, clientes, editingId, kmOptions);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    if (editingId) {
      const ok = updateVehiculo(editingId, check.normalized, kmOptions);
      if (ok) setFormOpen(false);
    } else {
      const created = addVehiculo(check.normalized);
      if (created) setFormOpen(false);
    }
  };

  const editingVeh = editingId ? vehiculos.find((v) => v.id === editingId) : null;
  const isKmLowerOnEdit =
    Boolean(editingVeh) &&
    form.kilometraje !== '' &&
    /^\d+$/.test(String(form.kilometraje).trim()) &&
    Number(form.kilometraje) < Number(editingVeh.kilometraje);

  const detailOwner = detailVehiculo
    ? clientes.find((c) => c.id === detailVehiculo.clienteId)
    : null;
  const detailOds = detailVehiculo
    ? ods.filter((o) => o.vehiculoId === detailVehiculo.id)
    : [];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Gestión de Vehículos</h2>
          <p className="page-description">
            Un mismo cliente puede tener múltiples unidades asociadas a su historial
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Registrar Vehículo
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
                placeholder="Buscar por placa, marca, modelo o propietario..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <select
              className="form-control"
              style={{ width: 'auto', minWidth: 170 }}
              value={filterMarca}
              onChange={(e) => {
                setFilterMarca(e.target.value);
                setPage(1);
              }}
            >
              <option value="Todas">Todas las marcas</option>
              {marcas.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Total: <strong>{filtered.length}</strong> vehículo(s)
          </span>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            icon={Car}
            title="No se encontraron vehículos"
            description="Ajusta los filtros o registra una nueva unidad vinculada a un cliente."
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Placa</th>
                    <th>Vehículo</th>
                    <th>Propietario</th>
                    <th>Año / Color</th>
                    <th>Kilometraje</th>
                    <th>ODS</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((v) => {
                    const owner = clientes.find((c) => c.id === v.clienteId);
                    const odsCount = ods.filter((o) => o.vehiculoId === v.id).length;
                    return (
                      <tr key={v.id}>
                        <td>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '3px 9px',
                              borderRadius: 6,
                              background: '#0f1e36',
                              color: '#ffffff',
                              fontWeight: 700,
                              fontSize: 12.5,
                              letterSpacing: '0.04em',
                            }}
                          >
                            {v.placa}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {v.marca} {v.modelo}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            VIN: {v.vin || 'No registrado'}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <User size={14} color="#64748b" />
                            <span style={{ fontWeight: 500 }}>{getClienteNombre(owner)}</span>
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {owner?.tipoDocumento}: {owner?.numeroDocumento}
                          </div>
                        </td>
                        <td>
                          <div>{v.año}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{v.color}</div>
                        </td>
                        <td>{formatNumber(v.kilometraje)} km</td>
                        <td>
                          <Badge variant={odsCount > 0 ? 'badge-blue' : 'badge-slate'}>
                            {odsCount} ODS
                          </Badge>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="icon-btn primary"
                              title="Consultar vehículo e historial"
                              onClick={() => setDetailVehiculo(v)}
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Editar vehículo"
                              onClick={() => openEdit(v)}
                            >
                              <Edit2 size={15} />
                            </button>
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

      {/* Form Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Editar Vehículo' : 'Registrar Nuevo Vehículo'}
        subtitle="Asocie la unidad a un cliente previamente registrado"
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="vehiculo-form" className="btn btn-primary">
              {editingId ? 'Guardar cambios' : 'Registrar vehículo'}
            </button>
          </>
        }
      >
        <form id="vehiculo-form" onSubmit={handleSave} noValidate>
          <div className="form-section">
            <div className="form-section-title">Propietario</div>
            <div className="form-group">
              <label className="form-label">
                Cliente propietario <span className="required">*</span>
              </label>
              <select
                className={`form-control ${errors.clienteId ? 'has-error' : ''}`}
                value={form.clienteId}
                onChange={(e) => setForm({ ...form, clienteId: e.target.value })}
              >
                <option value="">-- Seleccione un cliente existente --</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getClienteNombre(c)} ({c.tipoDocumento} {c.numeroDocumento})
                  </option>
                ))}
              </select>
              {errors.clienteId && <span className="form-error">{errors.clienteId}</span>}
              <span className="form-help">
                Un cliente puede tener múltiples vehículos asociados sin duplicar su registro.
              </span>
            </div>
          </div>

          <div className="form-section" style={{ marginBottom: 0 }}>
            <div className="form-section-title">Datos de la Unidad</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">
                  Placa <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.placa ? 'has-error' : ''}`}
                  placeholder="ABC-123"
                  value={form.placa}
                  maxLength={7}
                  onChange={(e) => {
                    const caracteres = e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, '')
                      .slice(0, 6);

                    const placa = caracteres.length > 3
                      ? `${caracteres.slice(0, 3)}-${caracteres.slice(3)}`
                      : caracteres;

                    setForm({ ...form, placa });
                  }}
                />
                {errors.placa && <span className="form-error">{errors.placa}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">
                  Marca <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.marca ? 'has-error' : ''}`}
                  placeholder="Toyota, Hyundai, Kia..."
                  value={form.marca}
                  onChange={(e) => setForm({ ...form, marca: e.target.value })}
                />
                {errors.marca && <span className="form-error">{errors.marca}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">
                  Modelo <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.modelo ? 'has-error' : ''}`}
                  placeholder="Hilux, Tucson, Corolla..."
                  value={form.modelo}
                  onChange={(e) => setForm({ ...form, modelo: e.target.value })}
                />
                {errors.modelo && <span className="form-error">{errors.modelo}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">
                  Año <span className="required">*</span>
                </label>
                <input
                  type="number"
                  min="2000"
                  max={CURRENT_YEAR}
                  step="1"
                  className={`form-control ${errors.año ? 'has-error' : ''}`}
                  value={form.año}
                  onChange={(e) => {
                    setForm({ ...form, año: e.target.value });
                    setErrors((prev) => ({ ...prev, año: '' }));
                  }}
                />
                {errors.año ? (
                  <span className="form-error">{errors.año}</span>
                ) : (
                  <span className="form-help">Desde 2000 hasta {CURRENT_YEAR}.</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Color</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Blanco, Plata, Azul..."
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Kilometraje actual <span className="required">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className={`form-control ${errors.kilometraje ? 'has-error' : ''}`}
                  placeholder="45000"
                  value={form.kilometraje}
                  onChange={(e) => {
                    setForm({ ...form, kilometraje: e.target.value });
                    setErrors((prev) => ({ ...prev, kilometraje: '' }));
                  }}
                />
                {errors.kilometraje && <span className="form-error">{errors.kilometraje}</span>}
              </div>

              {isKmLowerOnEdit && currentUser?.rol === 'ADMINISTRADOR' && (
                <div className="form-group full" style={{ background: 'var(--orange-50)', padding: 10, borderRadius: 8, border: '1px solid #fed7aa' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={allowKmDecrease}
                      onChange={(e) => setAllowKmDecrease(e.target.checked)}
                    />
                    Autorizar corrección de kilometraje inferior al registrado ({editingVeh.kilometraje} km)
                  </label>
                  {allowKmDecrease && (
                    <input
                      type="text"
                      className="form-control"
                      style={{ marginTop: 8 }}
                      placeholder="Justificación de la corrección (mín. 5 caracteres)..."
                      value={justificacionKm}
                      onChange={(e) => setJustificacionKm(e.target.value)}
                    />
                  )}
                </div>
              )}

              <div className="form-group full">
                <label className="form-label">Número VIN / Chasis</label>
                <input
                  type="text"
                  className={`form-control ${errors.vin ? 'has-error' : ''}`}
                  placeholder="Ejemplo: 1HGCM82633A123456"
                  value={form.vin}
                  maxLength={17}
                  onChange={(e) => {
                    const vin = e.target.value.replace(/\s+/g, '').toUpperCase().slice(0, 17);
                    setForm({ ...form, vin });
                    setErrors((prev) => ({ ...prev, vin: '' }));
                  }}
                />
                {errors.vin && <span className="form-error">{errors.vin}</span>}
                <span className="form-help">
                  Ingrese 17 caracteres únicos. No se permiten las letras I, O y Q.
                </span>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(detailVehiculo)}
        onClose={() => setDetailVehiculo(null)}
        title={
          detailVehiculo
            ? `${detailVehiculo.marca} ${detailVehiculo.modelo} — ${detailVehiculo.placa}`
            : ''
        }
        subtitle="Ficha técnica del vehículo e historial de órdenes de servicio"
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailVehiculo(null)}>
            Cerrar
          </button>
        }
      >
        {detailVehiculo && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="detail-grid">
              <div className="detail-item">
                <div className="detail-item-label">Propietario</div>
                <div className="detail-item-value">{getClienteNombre(detailOwner)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Contacto propietario</div>
                <div className="detail-item-value">
                  {detailOwner?.telefono} • {detailOwner?.correo || 'Sin correo'}
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Año / Color</div>
                <div className="detail-item-value">
                  {detailVehiculo.año} • {detailVehiculo.color}
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Kilometraje / VIN</div>
                <div className="detail-item-value">
                  {formatNumber(detailVehiculo.kilometraje)} km • {detailVehiculo.vin || '—'}
                </div>
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
                Historial de ODS asociadas ({detailOds.length})
              </h4>
              {detailOds.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Esta unidad no registra órdenes de servicio todavía.
                </div>
              ) : (
                <div className="table-responsive" style={{ border: '1px solid var(--border-light)', borderRadius: 8 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Orden</th>
                        <th>Recepción</th>
                        <th>Motivo</th>
                        <th>Técnico</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOds.map((o) => {
                        const tec = usuarios.find((u) => u.id === o.tecnicoId);
                        return (
                          <tr key={o.id}>
                            <td><strong>{o.codigo}</strong></td>
                            <td>{formatDate(o.fechaRecepcion)}</td>
                            <td>{o.motivoIngreso}</td>
                            <td>{tec?.nombre || 'Sin asignar'}</td>
                            <td>
                              <Badge variant={ODS_STATE_BADGE[o.estado]}>{o.estado}</Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
