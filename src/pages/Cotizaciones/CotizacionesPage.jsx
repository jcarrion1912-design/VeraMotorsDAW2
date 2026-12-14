import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  Eye,
  FileDown,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { COTIZACION_STATE_BADGE, COTIZACION_STATES } from '../../utils/constants';
import { formatCurrency, formatDate, getClienteNombre } from '../../utils/formatters';
import {
  calculateCotizacionTotals,
  validateCotizacionData,
} from '../../utils/validators';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/modals/Modal';

export function CotizacionesPage() {
  const {
    cotizaciones,
    ods,
    clientes,
    vehiculos,
    productos,
    addCotizacion,
    updateCotizacion,
    aprobarCotizacion,
    rechazarCotizacion,
  } = useApp();

  const [search, setSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [detailCotId, setDetailCotId] = useState(null);

  const [form, setForm] = useState({
    odsId: '',
    estado: 'Pendiente de aprobación',
    descuentoPorcentaje: 0,
    impuestoPorcentaje: 18,
    observaciones: '',
    servicios: [{ id: 's-1', descripcion: '', cantidad: 1, precioUnitario: 0 }],
    repuestos: [],
  });
  const [errors, setErrors] = useState({});

  const calcTotals = (cot) => calculateCotizacionTotals(cot);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cotizaciones.filter((c) => {
      if (filterEstado !== 'Todos' && c.estado !== filterEstado) return false;
      if (!q) return true;
      const odsObj = ods.find((o) => o.id === c.odsId);
      const cli = odsObj ? clientes.find((x) => x.id === odsObj.clienteId) : null;
      const veh = odsObj ? vehiculos.find((v) => v.id === odsObj.vehiculoId) : null;
      return (
        c.codigo.toLowerCase().includes(q) ||
        (odsObj?.codigo || '').toLowerCase().includes(q) ||
        (veh?.placa || '').toLowerCase().includes(q) ||
        getClienteNombre(cli).toLowerCase().includes(q)
      );
    });
  }, [cotizaciones, ods, clientes, vehiculos, search, filterEstado]);

  const openCreate = () => {
    const firstOds = ods.find((o) => o.estado !== 'Archivado') || ods[0];
    setEditingId(null);
    setForm({
      odsId: firstOds?.id || '',
      estado: 'Pendiente de aprobación',
      descuentoPorcentaje: 0,
      impuestoPorcentaje: 18,
      observaciones: '',
      servicios: [{ id: `s-${Date.now()}`, descripcion: '', cantidad: 1, precioUnitario: 120 }],
      repuestos: [],
    });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (cot) => {
    setEditingId(cot.id);
    setForm({
      odsId: cot.odsId,
      estado: cot.estado,
      descuentoPorcentaje: cot.descuentoPorcentaje,
      impuestoPorcentaje: cot.impuestoPorcentaje,
      observaciones: cot.observaciones || '',
      servicios: (cot.servicios || []).map((s) => ({ ...s })),
      repuestos: (cot.repuestos || []).map((r) => ({ ...r })),
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const check = validateCotizacionData(form, ods, productos);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    if (editingId) {
      const ok = updateCotizacion(editingId, check.normalized);
      if (ok) setFormOpen(false);
    } else {
      const created = addCotizacion(check.normalized);
      if (created) setFormOpen(false);
    }
  };

  const formCheck = useMemo(
    () => validateCotizacionData(form, ods, productos),
    [form, ods, productos]
  );
  const formTotals = formCheck.totals;
  const detailCot = useMemo(
    () => cotizaciones.find((c) => c.id === detailCotId) || null,
    [cotizaciones, detailCotId]
  );

  const descargarCotizacionPdf = () => {
    if (!detailCot) return;

    const odsObj = ods.find((o) => o.id === detailCot.odsId);
    const cli = odsObj ? clientes.find((x) => x.id === odsObj.clienteId) : null;
    const veh = odsObj ? vehiculos.find((v) => v.id === odsObj.vehiculoId) : null;
    const totals = calcTotals(detailCot);

    const doc = new jsPDF();

    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('COTIZACIÓN', 14, 20);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Código: ${detailCot.codigo}`, 14, 30);
    doc.text(`Fecha: ${formatDate(detailCot.fecha)}`, 14, 37);
    doc.text(`Estado: ${detailCot.estado}`, 14, 44);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('DATOS GENERALES', 14, 57);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Cliente: ${getClienteNombre(cli)}`, 14, 66);
    doc.text(`Orden de servicio: ${odsObj?.codigo || '—'}`, 14, 73);
    doc.text(`Vehículo: ${veh ? `${veh.marca} ${veh.modelo}` : '—'}`, 14, 80);
    doc.text(`Placa: ${veh?.placa || '—'}`, 14, 87);

    const filas = [
      ...(detailCot.servicios || []).map((s) => [
        'Servicio',
        s.descripcion,
        s.cantidad,
        formatCurrency(s.precioUnitario),
        formatCurrency(Number(s.cantidad) * Number(s.precioUnitario)),
      ]),
      ...(detailCot.repuestos || []).map((r) => {
        const prod = productos.find((p) => p.id === r.productoId);

        return [
          'Repuesto',
          prod ? `${prod.codigo} - ${prod.nombre}` : r.productoId,
          r.cantidad,
          formatCurrency(r.precioUnitario),
          formatCurrency(Number(r.cantidad) * Number(r.precioUnitario)),
        ];
      }),
    ];

    autoTable(doc, {
      startY: 97,
      head: [['Tipo', 'Descripción', 'Cant.', 'P. Unitario', 'Importe']],
      body: filas,
      theme: 'grid',
      headStyles: {
        fillColor: [25, 55, 95],
        textColor: 255,
        fontStyle: 'bold',
      },
      styles: {
        fontSize: 9,
        cellPadding: 3,
      },
      columnStyles: {
        0: { cellWidth: 23 },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 17, halign: 'center' },
        3: { cellWidth: 30, halign: 'right' },
        4: { cellWidth: 30, halign: 'right' },
      },
    });

    let finalY = doc.lastAutoTable.finalY + 12;

    if (finalY > 235) {
      doc.addPage();
      finalY = 20;
    }

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Subtotal: ${formatCurrency(totals.subtotal)}`, 135, finalY);
    doc.text(`Descuento (${detailCot.descuentoPorcentaje}%): - ${formatCurrency(totals.descuento)}`, 135, finalY + 7);
    doc.text(`Impuesto (${detailCot.impuestoPorcentaje}%): ${formatCurrency(totals.impuesto)}`, 135, finalY + 14);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(`TOTAL: ${formatCurrency(totals.total)}`, 135, finalY + 25);

    finalY += 38;

    if (detailCot.observaciones?.trim()) {
      if (finalY > 260) {
        doc.addPage();
        finalY = 20;
      }
    }

    doc.save(`${detailCot.codigo || 'cotizacion'}.pdf`);
  };


  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Cotizaciones y Presupuestos</h2>
          <p className="page-description">
            Elaboración de presupuestos por ODS con reserva automática de repuestos al aprobar
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Nueva Cotización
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
                placeholder="Buscar por código COT, ODS, placa o cliente..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="form-control"
              style={{ width: 'auto', minWidth: 200 }}
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
            >
              <option value="Todos">Todos los estados</option>
              {COTIZACION_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {filtered.length} cotización(es)
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="No se encontraron cotizaciones"
            description="Crea una nueva cotización vinculada a una Orden de Servicio."
          />
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cotización</th>
                  <th>ODS / Vehículo</th>
                  <th>Cliente</th>
                  <th>Detalle</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const odsObj = ods.find((o) => o.id === c.odsId);
                  const cli = odsObj ? clientes.find((x) => x.id === odsObj.clienteId) : null;
                  const veh = odsObj ? vehiculos.find((v) => v.id === odsObj.vehiculoId) : null;
                  const totals = calcTotals(c);

                  return (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--electric-600)' }}>
                          {c.codigo}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {formatDate(c.fecha)}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{odsObj?.codigo || '—'}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {veh?.placa} • {veh ? `${veh.marca} ${veh.modelo}` : ''}
                        </div>
                      </td>
                      <td>{getClienteNombre(cli)}</td>
                      <td style={{ fontSize: 12.5 }}>
                        {(c.servicios || []).length} servicio(s) / {(c.repuestos || []).length} repuesto(s)
                      </td>
                      <td>
                        <strong>{formatCurrency(totals.total)}</strong>
                      </td>
                      <td>
                        <Badge variant={COTIZACION_STATE_BADGE[c.estado]}>{c.estado}</Badge>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="icon-btn primary"
                            title="Ver detalle y aprobar/rechazar"
                            onClick={() => setDetailCotId(c.id)}
                          >
                            <Eye size={16} />
                          </button>
                          {(c.estado === 'Borrador' || c.estado === 'Pendiente de aprobación') && (
                            <button
                              type="button"
                              className="icon-btn"
                              title="Editar cotización"
                              onClick={() => openEdit(c)}
                            >
                              <Edit2 size={15} />
                            </button>
                          )}
                          {(c.estado === 'Borrador' || c.estado === 'Pendiente de aprobación') && (
                            <button
                              type="button"
                              className="icon-btn success"
                              title="Simular aprobación del cliente"
                              onClick={() => aprobarCotizacion(c.id)}
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          )}
                          {c.estado !== 'Rechazada' && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="Simular rechazo / anulación"
                              onClick={() => rechazarCotizacion(c.id)}
                            >
                              <XCircle size={15} />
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
        )}
      </div>

      {/* Create / Edit Quote Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Editar Cotización' : 'Nueva Cotización'}
        subtitle="Incluye servicios de mano de obra y repuestos vinculados al inventario"
        size="xl"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </button>
            <button type="submit" form="cot-form" className="btn btn-primary">
              {editingId ? 'Guardar cambios' : 'Crear cotización'}
            </button>
          </>
        }
      >
        <form id="cot-form" onSubmit={handleSave} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {errors.items && <div className="alert-banner danger">{errors.items}</div>}

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">
                Orden de Servicio (ODS) <span className="required">*</span>
              </label>
              <select
                className={`form-control ${errors.odsId ? 'has-error' : ''}`}
                value={form.odsId}
                onChange={(e) => setForm({ ...form, odsId: e.target.value })}
              >
                <option value="">-- Seleccione ODS --</option>
                {ods.map((o) => {
                  const veh = vehiculos.find((v) => v.id === o.vehiculoId);
                  return (
                    <option key={o.id} value={o.id}>
                      {o.codigo} — {veh?.placa} ({o.estado})
                    </option>
                  );
                })}
              </select>
              {errors.odsId && <span className="form-error">{errors.odsId}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">
                Descuento (%) <span className="required">*</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                className={`form-control ${errors.descuentoPorcentaje ? 'has-error' : ''}`}
                value={form.descuentoPorcentaje}
                onChange={(e) => {
                  setForm({ ...form, descuentoPorcentaje: e.target.value });
                  setErrors((prev) => ({ ...prev, descuentoPorcentaje: '' }));
                }}
              />
              {errors.descuentoPorcentaje && (
                <span className="form-error">{errors.descuentoPorcentaje}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Impuesto configurable (%) <span className="required">*</span>
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.01"
                className={`form-control ${errors.impuestoPorcentaje ? 'has-error' : ''}`}
                value={form.impuestoPorcentaje}
                onChange={(e) => {
                  setForm({ ...form, impuestoPorcentaje: e.target.value });
                  setErrors((prev) => ({ ...prev, impuestoPorcentaje: '' }));
                }}
              />
              {errors.impuestoPorcentaje && (
                <span className="form-error">{errors.impuestoPorcentaje}</span>
              )}
            </div>
          </div>

          {/* Servicios */}
          <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5 }}>Servicios / Mano de Obra</strong>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    servicios: [
                      ...p.servicios,
                      { id: `s-${Date.now()}`, descripcion: '', cantidad: 1, precioUnitario: 0 },
                    ],
                  }))
                }
              >
                <Plus size={14} /> Agregar servicio
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {form.servicios.map((srv, idx) => {
                const rowErr = errors.servicioErrors?.[idx] || {};
                return (
                  <div key={srv.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 120px 34px', gap: 8, alignItems: 'center' }}>
                      <input
                        type="text"
                        className={`form-control ${rowErr.descripcion ? 'has-error' : ''}`}
                        placeholder="Descripción del servicio..."
                        value={srv.descripcion}
                        onChange={(e) => {
                          const next = [...form.servicios];
                          next[idx].descripcion = e.target.value;
                          setForm({ ...form, servicios: next });
                        }}
                      />
                      <input
                        type="number"
                        min="1"
                        step="1"
                        className={`form-control ${rowErr.cantidad ? 'has-error' : ''}`}
                        placeholder="Cant."
                        value={srv.cantidad}
                        onChange={(e) => {
                          const next = [...form.servicios];
                          next[idx].cantidad = e.target.value;
                          setForm({ ...form, servicios: next });
                        }}
                      />
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className={`form-control ${rowErr.precioUnitario ? 'has-error' : ''}`}
                        placeholder="Precio"
                        value={srv.precioUnitario}
                        onChange={(e) => {
                          const next = [...form.servicios];
                          next[idx].precioUnitario = e.target.value;
                          setForm({ ...form, servicios: next });
                        }}
                      />
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            servicios: p.servicios.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {(rowErr.descripcion || rowErr.cantidad || rowErr.precioUnitario) && (
                      <span className="form-error">
                        {[rowErr.descripcion, rowErr.cantidad, rowErr.precioUnitario]
                          .filter(Boolean)
                          .join(' • ')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Repuestos */}
          <div style={{ border: '1px solid var(--border-light)', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5 }}>Repuestos (del Inventario)</strong>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const firstProd = productos[0];
                  setForm((p) => ({
                    ...p,
                    repuestos: [
                      ...p.repuestos,
                      {
                        id: `r-${Date.now()}`,
                        productoId: firstProd?.id || '',
                        cantidad: 1,
                        precioUnitario: firstProd?.precio || 0,
                      },
                    ],
                  }));
                }}
              >
                <Plus size={14} /> Agregar repuesto
              </button>
            </div>
            {form.repuestos.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Sin repuestos agregados en esta cotización.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {form.repuestos.map((rep, idx) => {
                  const rowErr = errors.repuestoErrors?.[idx] || {};
                  return (
                    <div key={rep.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 120px 34px', gap: 8, alignItems: 'center' }}>
                        <select
                          className={`form-control ${rowErr.productoId ? 'has-error' : ''}`}
                          value={rep.productoId}
                          onChange={(e) => {
                            const prod = productos.find((p) => p.id === e.target.value);
                            const next = [...form.repuestos];
                            next[idx].productoId = e.target.value;
                            next[idx].precioUnitario = prod?.precio || 0;
                            setForm({ ...form, repuestos: next });
                          }}
                        >
                          {productos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.codigo} — {p.nombre} (Disp: {p.stockFisico - p.stockReservado})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className={`form-control ${rowErr.cantidad ? 'has-error' : ''}`}
                          value={rep.cantidad}
                          onChange={(e) => {
                            const next = [...form.repuestos];
                            next[idx].cantidad = e.target.value;
                            setForm({ ...form, repuestos: next });
                          }}
                        />
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          className={`form-control ${rowErr.precioUnitario ? 'has-error' : ''}`}
                          value={rep.precioUnitario}
                          onChange={(e) => {
                            const next = [...form.repuestos];
                            next[idx].precioUnitario = e.target.value;
                            setForm({ ...form, repuestos: next });
                          }}
                        />
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              repuestos: p.repuestos.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {(rowErr.productoId || rowErr.cantidad || rowErr.precioUnitario) && (
                        <span className="form-error">
                          {[rowErr.productoId, rowErr.cantidad, rowErr.precioUnitario]
                            .filter(Boolean)
                            .join(' • ')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Estado inicial</label>
              <select
                className="form-control"
                value={form.estado}
                onChange={(e) => setForm({ ...form, estado: e.target.value })}
              >
                <option value="Borrador">Borrador</option>
                <option value="Pendiente de aprobación">Pendiente de aprobación</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Observaciones</label>
              <input
                type="text"
                className="form-control"
                value={form.observaciones}
                onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
              />
            </div>
          </div>

          {/* Summary Box */}
          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-light)',
              borderRadius: 10,
              padding: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 12.5, color: 'var(--red-600)', maxWidth: 340 }}>
              {(formCheck.errors.descuentoPorcentaje ||
                formCheck.errors.impuestoPorcentaje ||
                formCheck.errors.servicioErrors ||
                formCheck.errors.repuestoErrors) &&
                'Corrija los montos o porcentajes inválidos para calcular el presupuesto exacto.'}
            </div>
            <div style={{ width: 290, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Subtotal:</span>
                <span>{formatCurrency(formTotals.subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>
                  Descuento ({formCheck.errors.descuentoPorcentaje ? 'inválido' : `${formCheck.normalized.descuentoPorcentaje}%`}):
                </span>
                <span>- {formatCurrency(formTotals.descuento)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Base imponible:</span>
                <span>{formatCurrency(formTotals.base)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>
                  IGV ({formCheck.errors.impuestoPorcentaje ? 'inválido' : `${formCheck.normalized.impuestoPorcentaje}%`}):
                </span>
                <span>{formatCurrency(formTotals.impuesto)}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: '1px solid var(--border-medium)',
                  paddingTop: 6,
                  marginTop: 4,
                  fontSize: 15,
                  fontWeight: 800,
                }}
              >
                <span>Total estimado:</span>
                <span style={{ color: 'var(--electric-600)' }}>{formatCurrency(formTotals.total)}</span>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Detail & Approval Simulation Modal */}
      <Modal
        isOpen={Boolean(detailCot)}
        onClose={() => setDetailCotId(null)}
        title={detailCot ? `Detalle de Cotización ${detailCot.codigo}` : ''}
        subtitle={detailCot ? `Fecha: ${formatDate(detailCot.fecha)}` : ''}
        size="lg"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {detailCot && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={descargarCotizacionPdf}
                >
                  <FileDown size={15} /> Descargar PDF
                </button>
              )}
              {detailCot &&
                (detailCot.estado === 'Borrador' ||
                  detailCot.estado === 'Pendiente de aprobación') && (
                  <button
                    type="button"
                    className="btn btn-success"
                    onClick={() => aprobarCotizacion(detailCot.id)}
                  >
                    <CheckCircle2 size={15} /> Simular Aprobación del Cliente
                  </button>
                )}
              {detailCot && detailCot.estado !== 'Rechazada' && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => rechazarCotizacion(detailCot.id)}
                >
                  <XCircle size={15} /> {detailCot.estado === 'Aprobada' ? 'Anular y Liberar Reserva' : 'Simular Rechazo'}
                </button>
              )}
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setDetailCotId(null)}>
              Cerrar
            </button>
          </div>
        }
      >
        {detailCot && (() => {
          const odsObj = ods.find((o) => o.id === detailCot.odsId);
          const cli = odsObj ? clientes.find((x) => x.id === odsObj.clienteId) : null;
          const veh = odsObj ? vehiculos.find((v) => v.id === odsObj.vehiculoId) : null;
          const totals = calcTotals(detailCot);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="alert-banner info">
                <div>
                  <strong>Regla de Inventario:</strong> Al aprobar una cotización que incluye repuestos, el sistema reserva automáticamente las unidades en almacén (aumentando <em>Stock Reservado</em> sin descontar todavía <em>Stock Físico</em>). Si se anula/rechaza antes de entregar, la reserva se libera.
                </div>
              </div>

              <div className="detail-grid">
                <div className="detail-item">
                  <div className="detail-item-label">Orden de Servicio</div>
                  <div className="detail-item-value">
                    {odsObj?.codigo} — {veh?.placa} ({veh?.marca} {veh?.modelo})
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-item-label">Cliente / Estado</div>
                  <div className="detail-item-value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>{getClienteNombre(cli)}</span>
                    <Badge variant={COTIZACION_STATE_BADGE[detailCot.estado]}>
                      {detailCot.estado}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="table-responsive" style={{ border: '1px solid var(--border-light)', borderRadius: 8 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Descripción</th>
                      <th>Cant.</th>
                      <th>P. Unitario</th>
                      <th>Importe</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detailCot.servicios || []).map((s) => (
                      <tr key={s.id}>
                        <td><Badge variant="badge-blue">Servicio</Badge></td>
                        <td>{s.descripcion}</td>
                        <td>{s.cantidad}</td>
                        <td>{formatCurrency(s.precioUnitario)}</td>
                        <td><strong>{formatCurrency(s.cantidad * s.precioUnitario)}</strong></td>
                      </tr>
                    ))}
                    {(detailCot.repuestos || []).map((r) => {
                      const prod = productos.find((p) => p.id === r.productoId);
                      return (
                        <tr key={r.id}>
                          <td><Badge variant="badge-orange">Repuesto</Badge></td>
                          <td>{prod ? `${prod.codigo} — ${prod.nombre}` : r.productoId}</td>
                          <td>{r.cantidad}</td>
                          <td>{formatCurrency(r.precioUnitario)}</td>
                          <td><strong>{formatCurrency(r.cantidad * r.precioUnitario)}</strong></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', maxWidth: 380 }}>
                  <strong>Observaciones:</strong> {detailCot.observaciones || 'Ninguna'}
                </div>
                <div style={{ width: 260, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Subtotal:</span>
                    <span>{formatCurrency(totals.subtotal)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Descuento ({detailCot.descuentoPorcentaje}%):</span>
                    <span>- {formatCurrency(totals.descuento)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Impuesto ({detailCot.impuestoPorcentaje}%):</span>
                    <span>{formatCurrency(totals.impuesto)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 15.5, borderTop: '1px solid var(--border-medium)', paddingTop: 6 }}>
                    <span>Total:</span>
                    <span style={{ color: 'var(--electric-600)' }}>{formatCurrency(totals.total)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
