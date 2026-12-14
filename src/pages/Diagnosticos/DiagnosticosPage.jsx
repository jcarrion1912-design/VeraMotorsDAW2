
import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ODS_STATE_BADGE } from '../../utils/constants';
import { formatDate, getClienteNombre } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/modals/Modal';

export function DiagnosticosPage() {
  const {
    ods,
    clientes,
    vehiculos,
    usuarios,
    productos,
    currentUser,
    saveDiagnostico,
    changeOdsEstado,
  } = useApp();

  const [filterMode, setFilterMode] = useState('diagnostico');
  const [search, setSearch] = useState('');
  const [editingOds, setEditingOds] = useState(null);
  const [confirmacionAprobacion, setConfirmacionAprobacion] = useState(null);

  const [form, setForm] = useState({
    problemaReportado: '',
    diagnosticoTecnico: '',
    observaciones: '',
    trabajosRecomendados: '',
    repuestosNecesarios: '',
    imagenes: [],
  });

  const [newImgTitle, setNewImgTitle] = useState('');
  const [newImgTag, setNewImgTag] = useState('Motor');
  const [errors, setErrors] = useState({});
  const fileInputRef = useRef(null);

  const scopedOds = useMemo(() => {
    const q = search.trim().toLowerCase();

    return ods.filter((o) => {
      if (currentUser?.rol === 'TECNICO' && o.tecnicoId !== currentUser.id) {
        return false;
      }

      if (filterMode === 'diagnostico' && o.estado !== 'Diagnóstico') return false;
      if (filterMode === 'activas' && o.estado === 'Archivado') return false;
      if (!q) return true;

      const veh = vehiculos.find((v) => v.id === o.vehiculoId);
      const cli = clientes.find((c) => c.id === o.clienteId);

      return (
        o.codigo.toLowerCase().includes(q) ||
        (veh?.placa || '').toLowerCase().includes(q) ||
        getClienteNombre(cli).toLowerCase().includes(q)
      );
    });
  }, [ods, vehiculos, clientes, currentUser, filterMode, search]);

  const openDiagModal = (odsItem) => {
    const d = odsItem.diagnostico;

    setEditingOds(odsItem);
    setForm({
      problemaReportado: d?.problemaReportado || odsItem.motivoIngreso || '',
      diagnosticoTecnico: d?.diagnosticoTecnico || '',
      observaciones: d?.observaciones || '',
      trabajosRecomendados: d?.trabajosRecomendados || '',
      repuestosNecesarios: d?.repuestosNecesarios || '',
      imagenes: d?.imagenes ? [...d.imagenes] : [],
    });

    setNewImgTitle('');
    setNewImgTag('Motor');
    setErrors({});
  };

  const handleSelectPhoto = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Selecciona un archivo de imagen válido.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        imagenes: [
          ...prev.imagenes,
          {
            id: `img-${Date.now()}`,
            titulo: newImgTitle.trim() || file.name,
            etiqueta: newImgTag,
            src: reader.result,
          },
        ],
      }));

      setNewImgTitle('');
      e.target.value = '';
    };

    reader.onerror = () => {
      alert('No se pudo cargar la imagen. Inténtalo nuevamente.');
      e.target.value = '';
    };

    reader.readAsDataURL(file);
  };

  const handleAppendPart = (prodId) => {
    const prod = productos.find((p) => p.id === prodId);

    if (!prod) return;

    setForm((prev) => ({
      ...prev,
      repuestosNecesarios: prev.repuestosNecesarios
        ? `${prev.repuestosNecesarios}, ${prod.nombre}`
        : prod.nombre,
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();

    const next = {};

    if (!form.problemaReportado.trim()) {
      next.problemaReportado = 'Describa el problema reportado.';
    }

    if (!form.diagnosticoTecnico.trim()) {
      next.diagnosticoTecnico = 'Ingrese el diagnóstico técnico.';
    }

    if (!form.trabajosRecomendados.trim()) {
      next.trabajosRecomendados = 'Indique los trabajos recomendados.';
    }

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    saveDiagnostico(editingOds.id, form);
    setEditingOds(null);
  };

  const handleConfirmAprobacion = () => {
    if (!confirmacionAprobacion) return;

    changeOdsEstado(confirmacionAprobacion.id, 'Aprobación');
    setConfirmacionAprobacion(null);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Diagnósticos Técnicos</h2>
          <p className="page-description">
            Evaluación de fallas, hallazgos, trabajos recomendados y repuestos requeridos por ODS
          </p>
        </div>

        <div className="tabs-bar">
          <button
            type="button"
            className={`tab-btn ${filterMode === 'diagnostico' ? 'active' : ''}`}
            onClick={() => setFilterMode('diagnostico')}
          >
            En Diagnóstico ({ods.filter((o) => o.estado === 'Diagnóstico' && (currentUser?.rol !== 'TECNICO' || o.tecnicoId === currentUser.id)).length})
          </button>

          <button
            type="button"
            className={`tab-btn ${filterMode === 'activas' ? 'active' : ''}`}
            onClick={() => setFilterMode('activas')}
          >
            Todas las activas
          </button>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-input-wrap">
            <Search size={15} />
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por código ODS, placa o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Mostrando {scopedOds.length} orden(es)
          </span>
        </div>

        {scopedOds.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="No hay órdenes en esta vista"
            description="Cambia el filtro a 'Todas las activas' o mueve una ODS a Diagnóstico desde el Kanban."
          />
        ) : (
          <div
            className="card-body"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: 16,
            }}
          >
            {scopedOds.map((o) => {
              const cli = clientes.find((c) => c.id === o.clienteId);
              const veh = vehiculos.find((v) => v.id === o.vehiculoId);
              const tec = usuarios.find((u) => u.id === o.tecnicoId);
              const diag = o.diagnostico;

              return (
                <div
                  key={o.id}
                  style={{
                    border: '1px solid var(--border-light)',
                    borderRadius: 12,
                    padding: 16,
                    background: 'var(--bg-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ color: 'var(--electric-600)', fontSize: 14 }}>
                        {o.codigo}
                      </strong>
                      <Badge variant={ODS_STATE_BADGE[o.estado]}>{o.estado}</Badge>
                    </div>

                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {veh?.placa} — {veh ? `${veh.marca} ${veh.modelo}` : ''}
                      </div>

                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {getClienteNombre(cli)} • Técnico: <strong>{tec?.nombre || 'Sin asignar'}</strong>
                      </div>
                    </div>

                    <div
                      style={{
                        background: '#ffffff',
                        border: '1px solid var(--border-light)',
                        borderRadius: 8,
                        padding: 10,
                        fontSize: 12.5,
                      }}
                    >
                      {diag ? (
                        <>
                          <div
                            style={{
                              fontWeight: 600,
                              color: 'var(--green-700)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              marginBottom: 4,
                            }}
                          >
                            <CheckCircle2 size={14} />
                            Diagnóstico registrado ({formatDate(diag.fechaActualizacion)})
                          </div>

                          <div style={{ color: 'var(--text-primary)' }}>
                            {diag.diagnosticoTecnico}
                          </div>

                          {diag.repuestosNecesarios && (
                            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                              <strong>Repuestos:</strong> {diag.repuestosNecesarios}
                            </div>
                          )}

                          {diag.imagenes?.length > 0 && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                              {diag.imagenes.map((img) => (
                                <div
                                  key={img.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 5,
                                    padding: 4,
                                    borderRadius: 6,
                                    background: 'var(--bg-subtle)',
                                    border: '1px solid var(--border-light)',
                                  }}
                                >
                                  {img.src ? (
                                    <img
                                      src={img.src}
                                      alt={img.titulo}
                                      style={{
                                        width: 32,
                                        height: 32,
                                        objectFit: 'cover',
                                        borderRadius: 4,
                                      }}
                                    />
                                  ) : (
                                    <Camera size={13} />
                                  )}

                                  <span style={{ fontSize: 11 }}>
                                    {img.etiqueta}: {img.titulo}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      ) : (
                        <div style={{ color: 'var(--text-muted)' }}>
                          Pendiente de evaluación técnica. Motivo: {o.motivoIngreso}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    {o.estado !== 'Archivado' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openDiagModal(o)}
                      >
                        <Stethoscope size={14} />
                        {diag ? 'Actualizar diagnóstico' : 'Registrar diagnóstico'}
                      </button>
                    )}

                    {o.estado === 'Diagnóstico' && diag && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setConfirmacionAprobacion(o)}
                      >
                        Pasar a Aprobación
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(editingOds)}
        onClose={() => setEditingOds(null)}
        title={`Diagnóstico Técnico — ${editingOds?.codigo || ''}`}
        subtitle="Registre los hallazgos, trabajos recomendados, repuestos y evidencia fotográfica"
        size="lg"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditingOds(null)}
            >
              Cancelar
            </button>

            <button type="submit" form="diag-form" className="btn btn-primary">
              Guardar diagnóstico
            </button>
          </>
        }
      >
        <form
          id="diag-form"
          onSubmit={handleSave}
          noValidate
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div className="form-group">
            <label className="form-label">
              Problema reportado <span className="required">*</span>
            </label>

            <textarea
              rows={2}
              className={`form-control ${errors.problemaReportado ? 'has-error' : ''}`}
              style={{ resize: 'none', width: '100%', boxSizing: 'border-box' }}
              value={form.problemaReportado}
              onChange={(e) => setForm({ ...form, problemaReportado: e.target.value })}
            />

            {errors.problemaReportado && (
              <span className="form-error">{errors.problemaReportado}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              Diagnóstico técnico <span className="required">*</span>
            </label>

            <textarea
              rows={3}
              className={`form-control ${errors.diagnosticoTecnico ? 'has-error' : ''}`}
              style={{ resize: 'none', width: '100%', boxSizing: 'border-box' }}
              placeholder="Resultado de inspección física, escaneo OBD-II, mediciones..."
              value={form.diagnosticoTecnico}
              onChange={(e) => setForm({ ...form, diagnosticoTecnico: e.target.value })}
            />

            {errors.diagnosticoTecnico && (
              <span className="form-error">{errors.diagnosticoTecnico}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">
              Trabajos recomendados <span className="required">*</span>
            </label>

            <textarea
              rows={2}
              className={`form-control ${errors.trabajosRecomendados ? 'has-error' : ''}`}
              style={{ resize: 'none', width: '100%', boxSizing: 'border-box' }}
              placeholder="Servicios correctivos o preventivos sugeridos..."
              value={form.trabajosRecomendados}
              onChange={(e) => setForm({ ...form, trabajosRecomendados: e.target.value })}
            />

            {errors.trabajosRecomendados && (
              <span className="form-error">{errors.trabajosRecomendados}</span>
            )}
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Repuestos necesarios</label>

              <input
                type="text"
                className="form-control"
                placeholder="Lista de repuestos requeridos..."
                value={form.repuestosNecesarios}
                onChange={(e) => setForm({ ...form, repuestosNecesarios: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Agregar repuesto desde catálogo</label>

              <select
                className="form-control"
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAppendPart(e.target.value);
                }}
              >
                <option value="">+ Seleccionar repuesto de inventario...</option>

                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} — {p.nombre} (Disp: {p.stockFisico - p.stockReservado})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Observaciones adicionales</label>

            <textarea
              rows={2}
              className="form-control"
              style={{ resize: 'none', width: '100%', boxSizing: 'border-box' }}
              value={form.observaciones}
              onChange={(e) => setForm({ ...form, observaciones: e.target.value })}
            />
          </div>

          <div
            style={{
              border: '1px solid var(--border-light)',
              borderRadius: 10,
              padding: 12,
              background: 'var(--bg-subtle)',
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
              Fotografías de inspección
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <select
                className="form-control"
                style={{ width: 130 }}
                value={newImgTag}
                onChange={(e) => setNewImgTag(e.target.value)}
              >
                <option value="Motor">Motor</option>
                <option value="Frenos">Frenos</option>
                <option value="Suspensión">Suspensión</option>
                <option value="Eléctrico">Eléctrico</option>
                <option value="Carrocería">Carrocería</option>
              </select>

              <input
                type="text"
                className="form-control"
                style={{ flex: 1, minWidth: 180 }}
                placeholder="Descripción de la foto (opcional)"
                value={newImgTitle}
                onChange={(e) => setNewImgTitle(e.target.value)}
              />

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleSelectPhoto}
              />

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus size={14} /> Adjuntar foto
              </button>
            </div>

            {form.imagenes.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Sin fotografías adjuntas aún.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                  gap: 8,
                }}
              >
                {form.imagenes.map((img) => (
                  <div
                    key={img.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid var(--border-light)',
                      borderRadius: 8,
                      padding: 9,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      {img.src ? (
                        <img
                          src={img.src}
                          alt={img.titulo}
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 6,
                            objectFit: 'cover',
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 6,
                            background: '#0f1e36',
                            color: '#93c5fd',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Camera size={14} />
                        </div>
                      )}

                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--electric-600)' }}>
                          {img.etiqueta}
                        </div>

                        <div
                          style={{
                            fontSize: 12,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {img.titulo}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          imagenes: prev.imagenes.filter((x) => x.id !== img.id),
                        }))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(confirmacionAprobacion)}
        onClose={() => setConfirmacionAprobacion(null)}
        title="Confirmar cambio de estado"
        subtitle="Verifique que el diagnóstico técnico esté completo antes de continuar."
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmacionAprobacion(null)}
            >
              Cancelar
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleConfirmAprobacion}
            >
              Confirmar y continuar
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '8px 0' }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'var(--bg-subtle)',
              color: 'var(--electric-600)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <AlertCircle size={21} />
          </div>

          <div>
            <div style={{ fontWeight: 600, marginBottom: 5 }}>
              ¿Deseas pasar esta ODS a Aprobación?
            </div>

            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              La orden <strong>{confirmacionAprobacion?.codigo}</strong> cambiará su estado de
              Diagnóstico a Aprobación. Verifica que los hallazgos y trabajos recomendados estén registrados.
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
