import { useMemo, useState } from 'react';
import {
  Building2,
  Car,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DOCUMENT_TYPES, ODS_STATE_BADGE, PERSON_TYPES } from '../../utils/constants';
import { formatDate, getClienteNombre } from '../../utils/formatters';
import { validateClienteData } from '../../utils/validators';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/modals/Modal';

const emptyForm = {
  tipoPersona: 'Persona natural',
  tipoDocumento: 'DNI',
  numeroDocumento: '',
  nombres: '',
  apellidos: '',
  razonSocial: '',
  telefono: '',
  correo: '',
  direccion: '',
};

export function ClientesPage() {
  const {
    clientes,
    vehiculos,
    citas,
    ods,
    addCliente,
    updateCliente,
    deleteCliente,
  } = useApp();

  const [search, setSearch] = useState('');
  const [filterTipo, setFilterTipo] = useState('Todos');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});

  const [detailCliente, setDetailCliente] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientes.filter((c) => {
      if (filterTipo !== 'Todos' && c.tipoPersona !== filterTipo) return false;
      if (!q) return true;
      const nombre = getClienteNombre(c).toLowerCase();
      return (
        nombre.includes(q) ||
        c.numeroDocumento.toLowerCase().includes(q) ||
        c.telefono.toLowerCase().includes(q)
      );
    });
  }, [clientes, search, filterTipo]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (cli) => {
    setEditingId(cli.id);
    setForm({
      tipoPersona: cli.tipoPersona,
      tipoDocumento: cli.tipoDocumento,
      numeroDocumento: cli.numeroDocumento,
      nombres: cli.nombres || '',
      apellidos: cli.apellidos || '',
      razonSocial: cli.razonSocial || '',
      telefono: cli.telefono || '',
      correo: cli.correo || '',
      direccion: cli.direccion || '',
    });
    setErrors({});
    setFormOpen(true);
  };


  const handleSave = (e) => {
    e.preventDefault();
    const check = validateClienteData(form, clientes, editingId);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    if (editingId) {
      const ok = updateCliente(editingId, check.normalized);
      if (ok) setFormOpen(false);
    } else {
      const created = addCliente(check.normalized);
      if (created) setFormOpen(false);
    }
  };

  const hasOperations = (clienteId) => {
    return (
      vehiculos.some((v) => v.clienteId === clienteId) ||
      citas.some((c) => c.clienteId === clienteId) ||
      ods.some((o) => o.clienteId === clienteId)
    );
  };

  const detailVehiculos = detailCliente
    ? vehiculos.filter((v) => v.clienteId === detailCliente.id)
    : [];
  const detailOds = detailCliente
    ? ods.filter((o) => o.clienteId === detailCliente.id)
    : [];



  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Gestión de Clientes</h2>
          <p className="page-description">
            Registro de personas naturales y empresas propietarias de vehículos
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Registrar Cliente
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
                placeholder="Buscar por nombre, documento o teléfono..."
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
              value={filterTipo}
              onChange={(e) => {
                setFilterTipo(e.target.value);
                setPage(1);
              }}
            >
              <option value="Todos">Todos los tipos</option>
              {PERSON_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Total: <strong>{filtered.length}</strong> cliente(s)
          </span>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No se encontraron clientes"
            description="Prueba con otro término de búsqueda o registra un nuevo cliente."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                <Plus size={14} /> Nuevo cliente
              </button>
            }
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cliente / Razón Social</th>
                    <th>Tipo</th>
                    <th>Documento</th>
                    <th>Contacto</th>
                    <th>Vehículos</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((c) => {
                    const countVeh = vehiculos.filter((v) => v.clienteId === c.id).length;
                    const linked = hasOperations(c.id);
                    return (
                      <tr key={c.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 8,
                                background:
                                  c.tipoPersona === 'Persona jurídica' ? '#e0e7ff' : '#eff6ff',
                                color:
                                  c.tipoPersona === 'Persona jurídica' ? '#1e3a8a' : '#2563eb',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {c.tipoPersona === 'Persona jurídica' ? (
                                <Building2 size={16} />
                              ) : (
                                <User size={16} />
                              )}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{getClienteNombre(c)}</div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {c.direccion || 'Sin dirección'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge
                            variant={
                              c.tipoPersona === 'Persona jurídica' ? 'badge-navy' : 'badge-blue'
                            }
                          >
                            {c.tipoPersona}
                          </Badge>
                        </td>
                        <td>
                          <span style={{ fontWeight: 600 }}>{c.tipoDocumento}</span>{' '}
                          <span>{c.numeroDocumento}</span>
                        </td>
                        <td>
                          <div>{c.telefono}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {c.correo || '—'}
                          </div>
                        </td>
                        <td>
                          <Badge variant={countVeh > 0 ? 'badge-green' : 'badge-slate'}>
                            <Car size={12} /> {countVeh} unidad{countVeh === 1 ? '' : 'es'}
                          </Badge>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="icon-btn primary"
                              title="Consultar detalle"
                              onClick={() => setDetailCliente(c)}
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Editar cliente"
                              onClick={() => openEdit(c)}
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title={
                                linked
                                  ? 'No eliminable: tiene vehículos, citas u ODS asociadas'
                                  : 'Eliminar cliente de prueba'
                              }
                              onClick={() => {
                                if (linked) {
                                  deleteCliente(c.id);
                                } else {
                                  setConfirmDelete(c);
                                }
                              }}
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
            <Pagination
              totalItems={filtered.length}
              pageSize={pageSize}
              currentPage={page}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Editar Cliente' : 'Registrar Nuevo Cliente'}
        subtitle="Complete los datos de identificación y contacto del propietario"
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="cliente-form" className="btn btn-primary">
              {editingId ? 'Guardar cambios' : 'Registrar cliente'}
            </button>
          </>
        }
      >
        <form id="cliente-form" onSubmit={handleSave} noValidate>
          <div className="form-section">
            <div className="form-section-title">Identificación</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">
                  Tipo de persona <span className="required">*</span>
                </label>
                <select
                  className="form-control"
                  value={form.tipoPersona}
                  onChange={(e) => {
                    const tp = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      tipoPersona: tp,
                      tipoDocumento: tp === 'Persona jurídica' ? 'RUC' : 'DNI',
                    }));
                    setErrors({});
                  }}
                >
                  {PERSON_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Tipo de documento <span className="required">*</span>
                </label>
                <select
                  className="form-control"
                  value={form.tipoDocumento}
                  onChange={(e) => setForm({ ...form, tipoDocumento: e.target.value })}
                >
                  {DOCUMENT_TYPES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group full">
                <label className="form-label">
                  Número de documento <span className="required">*</span>
                </label>

                <input
                  type="text"
                  className={`form-control ${errors.numeroDocumento ? 'has-error' : ''}`}
                  placeholder={
                    form.tipoDocumento === 'RUC'
                      ? '11 dígitos'
                      : form.tipoDocumento === 'DNI'
                        ? '8 dígitos numéricos'
                        : form.tipoDocumento === 'CE'
                          ? '9 dígitos o formato antiguo'
                          : form.tipoDocumento === 'Pasaporte'
                            ? '9 dígitos o formato alfanumérico'
                            : 'Número de documento'
                  }
                  value={form.numeroDocumento}
                  maxLength={
                    form.tipoDocumento === 'RUC'
                      ? 11
                      : form.tipoDocumento === 'DNI'
                        ? 8
                        : 12
                  }
                  onChange={(e) => {
                    const valor = e.target.value.toUpperCase();

                    setForm({ ...form, numeroDocumento: valor });
                    setErrors((prev) => ({ ...prev, numeroDocumento: '' }));
                  }}
                />

                {errors.numeroDocumento && (
                  <span className="form-error">{errors.numeroDocumento}</span>
                )}
              </div>

              {form.tipoPersona === 'Persona natural' ? (
                <>
                  <div className="form-group">
                    <label className="form-label">
                      Nombres <span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-control ${errors.nombres ? 'has-error' : ''}`}
                      value={form.nombres}
                      onChange={(e) => setForm({ ...form, nombres: e.target.value })}
                    />
                    {errors.nombres && <span className="form-error">{errors.nombres}</span>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      Apellidos <span className="required">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-control ${errors.apellidos ? 'has-error' : ''}`}
                      value={form.apellidos}
                      onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
                    />
                    {errors.apellidos && <span className="form-error">{errors.apellidos}</span>}
                  </div>
                </>
              ) : (
                <div className="form-group full">
                  <label className="form-label">
                    Razón social <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className={`form-control ${errors.razonSocial ? 'has-error' : ''}`}
                    placeholder="Ej. Transportes del Pacífico S.A.C."
                    value={form.razonSocial}
                    onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                  />
                  {errors.razonSocial && <span className="form-error">{errors.razonSocial}</span>}
                </div>
              )}
            </div>
          </div>

          <div className="form-section" style={{ marginBottom: 0 }}>
            <div className="form-section-title">Datos de Contacto</div>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">
                  Teléfono <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`form-control ${errors.telefono ? 'has-error' : ''}`}
                  placeholder="999 000 111"
                  value={form.telefono}
                  maxLength={9}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                />
                {errors.telefono && <span className="form-error">{errors.telefono}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">Correo electrónico</label>
                <input
                  type="email"
                  className={`form-control ${errors.correo ? 'has-error' : ''}`}
                  placeholder="cliente@correo.com"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                />
                {errors.correo && <span className="form-error">{errors.correo}</span>}
              </div>

              <div className="form-group full">
                <label className="form-label">Dirección</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Av. / Calle / Distrito"
                  value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(detailCliente)}
        onClose={() => setDetailCliente(null)}
        title={detailCliente ? getClienteNombre(detailCliente) : ''}
        subtitle={
          detailCliente
            ? `${detailCliente.tipoPersona} • ${detailCliente.tipoDocumento} ${detailCliente.numeroDocumento}`
            : ''
        }
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailCliente(null)}>
            Cerrar
          </button>
        }
      >
        {detailCliente && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="detail-grid">
              <div className="detail-item">
                <div className="detail-item-label">Teléfono</div>
                <div className="detail-item-value">{detailCliente.telefono}</div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Correo</div>
                <div className="detail-item-value">{detailCliente.correo || 'No registrado'}</div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Dirección</div>
                <div className="detail-item-value">{detailCliente.direccion || 'No registrada'}</div>
              </div>
              <div className="detail-item">
                <div className="detail-item-label">Fecha de registro</div>
                <div className="detail-item-value">{formatDate(detailCliente.fechaRegistro)}</div>
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
                Vehículos del cliente ({detailVehiculos.length})
              </h4>
              {detailVehiculos.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Este cliente aún no tiene vehículos asociados.
                </div>
              ) : (
                <div className="table-responsive" style={{ border: '1px solid var(--border-light)', borderRadius: 8 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Placa</th>
                        <th>Marca / Modelo</th>
                        <th>Año</th>
                        <th>Kilometraje</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailVehiculos.map((v) => (
                        <tr key={v.id}>
                          <td><strong>{v.placa}</strong></td>
                          <td>{v.marca} {v.modelo} ({v.color})</td>
                          <td>{v.año}</td>
                          <td>{Number(v.kilometraje).toLocaleString()} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
                Órdenes de servicio ({detailOds.length})
              </h4>
              {detailOds.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  No registra órdenes de servicio todavía.
                </div>
              ) : (
                <div className="table-responsive" style={{ border: '1px solid var(--border-light)', borderRadius: 8 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Fecha</th>
                        <th>Motivo</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOds.map((o) => (
                        <tr key={o.id}>
                          <td><strong>{o.codigo}</strong></td>
                          <td>{formatDate(o.fechaRecepcion)}</td>
                          <td>{o.motivoIngreso}</td>
                          <td>
                            <Badge variant={ODS_STATE_BADGE[o.estado]}>{o.estado}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Confirmar eliminación"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                deleteCliente(confirmDelete.id);
                setConfirmDelete(null);
              }}
            >
              Eliminar cliente
            </button>
          </>
        }
      >
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
          ¿Deseas eliminar al cliente <strong>{getClienteNombre(confirmDelete)}</strong>? Esta acción solo aplica a registros de prueba sin operaciones relacionadas.
        </p>
      </Modal>
    </div>
  );
}
