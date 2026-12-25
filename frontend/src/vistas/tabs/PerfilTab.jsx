import React, { useState, useEffect, useRef } from 'react';
import { useUser } from '../../logica/UserContext';
import { User, Activity, Edit3, Save, BarChart3, MapPin, Building2, Calendar, Camera, Loader2, Plus, X, CreditCard, TrendingUp, Trash2, Dumbbell, AlertTriangle, CheckCircle2, Bot, QrCode } from 'lucide-react';
import EstadisticasEntrenamiento from '../../componentes/EstadisticasEntrenamiento';
import PlanBeneficiosCard from '../../componentes/PlanBeneficiosCard';
import { usePlanBeneficios } from '../../logica/planes';
import '../../estilos/tabs.css';
import { avisar, avisarError } from '../../logica/dialogos';

const API_URL = '/api';

export default function PerfilTab({ onLogrosUnlocked, setView, setActiveTab }) {
  const { token, userData, updateUser } = useUser();
  const clienteData = userData?.cliente || {};
  const { plan: miPlan, recargar: recargarPlan } = usePlanBeneficios();
  const irAPlanes = setView ? () => setView('shop') : undefined;

  const [metricas, setMetricas] = useState([]);
  const [latestMetrica, setLatestMetrica] = useState(null);
  const [showMetricaForm, setShowMetricaForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const fileInputRef = useRef(null);

  const [metricaFormData, setMetricaFormData] = useState({
    peso_kg: '', altura_cm: '', grasa_corporal: '', masa_muscular: '',
    pecho_cm: '', cintura_cm: '', cadera_cm: '', brazo_cm: '', muslo_cm: '', notas: ''
  });

  const [profileFormData, setProfileFormData] = useState({
    nombre: '',
    apellido: '',
    ubicacion: '',
    gimnasio_id: '',
    peso_kg: '',
    altura_cm: '',
    genero: '',
    fecha_nacimiento: ''
  });

  const [activeSection, setActiveSection] = useState('personal');
  // Al abrir "Mi Plan" se actualiza el uso (clases reservadas, objetivos activos)
  useEffect(() => { if (activeSection === 'plan') recargarPlan(); }, [activeSection, recargarPlan]);

  // ---- Microservicio de Acceso QR (:3007) ----
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrImage, setQrImage] = useState(null);
  const [qrError, setQrError] = useState(null);

  const handleOpenQr = async () => {
    setShowQrModal(true);
    setQrLoading(true);
    setQrError(null);
    try {
      // A través del API Gateway (Docker) o del proxy de Vite (desarrollo)
      const res = await fetch('/api/acceso/generar-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          usuario_id: userData?.id || 'cliente-gymtrack',
          nombre: `${userData?.nombre || ''} ${userData?.apellido || ''}`.trim() || 'Usuario',
          membresia_activa: clienteData?.vencimiento_membresia ? new Date(clienteData.vencimiento_membresia) > new Date() : false
        })
      });
      const data = await res.json();
      if (res.ok && data.qr_base64) {
        setQrImage(data.qr_base64);
      } else {
        setQrError(data.error || 'No se pudo generar el código QR.');
      }
    } catch (err) {
      console.error('Error generando QR de acceso:', err);
      setQrError('No se pudo conectar con el microservicio de acceso. Asegúrate de que esté encendido.');
    } finally {
      setQrLoading(false);
    }
  };

  // ---- Custom Routine Builder state ----
  const emptyDay = () => ({
    dia: '',
    grupo_muscular: '',
    duracion_estimada: '',
    intensidad: 'Media',
    semana_plan: 1,
    ejercicios: [emptyExercise()]
  });
  const emptyExercise = () => ({ nombre: '', series: 3, repeticiones: '10-12', tiempo_descanso: 60 });

  const [customDays, setCustomDays] = useState([emptyDay()]);
  const [savingCustom, setSavingCustom] = useState(false);
  const [customSaved, setCustomSaved] = useState(false);
  // ---- End Custom Routine Builder state ----

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/json',
    'Content-Type': 'application/json'
  };

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [perfilRes, metricasRes, latestRes] = await Promise.all([
        fetch(`${API_URL}/me/perfil`, { headers }),
        fetch(`${API_URL}/metricas`, { headers }),
        fetch(`${API_URL}/metricas/latest`, { headers })
      ]);

      if (perfilRes.ok) {
        const data = await perfilRes.json();
        updateUser(data.user);
        setProfileFormData({
          nombre: data.user?.nombre || '',
          apellido: data.user?.apellido || '',
          ubicacion: data.cliente?.ubicacion || '',
          gimnasio_id: data.cliente?.gimnasio_id || '',
          peso_kg: data.cliente?.peso_kg || '',
          altura_cm: data.cliente?.altura_cm || '',
          genero: data.cliente?.genero || '',
          fecha_nacimiento: data.cliente?.fecha_nacimiento || ''
        });
      }

      if (metricasRes.ok) setMetricas(await metricasRes.json());
      if (latestRes.ok) setLatestMetrica(await latestRes.json());
    } catch (err) {

      console.error('Error cargando datos:', err);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleEditClick = () => {
    setProfileFormData({
      nombre: userData?.nombre || '',
      apellido: userData?.apellido || '',
      ubicacion: clienteData?.ubicacion || '',
      gimnasio_id: clienteData?.gimnasio_id || '',
      peso_kg: clienteData?.peso_kg || '',
      altura_cm: clienteData?.altura_cm || '',
      genero: clienteData?.genero || '',
      fecha_nacimiento: clienteData?.fecha_nacimiento || ''
    });
    setIsEditing(true);
  };

  const handleUpdateProfile = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/me/perfil`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(profileFormData)
      });

      if (res.ok) {
        const data = await res.json();
        setIsEditing(false);
        updateUser(data.user);
      } else {
        const err = await res.json();
        avisarError('No se pudo actualizar tu perfil', err.message || 'Inténtalo de nuevo.');
      }
    } catch (err) {
      avisarError('No se pudo actualizar tu perfil');
    }
    setSaving(false);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('foto', file);

    setUploadingPhoto(true);
    try {
      const res = await fetch(`${API_URL}/me/perfil/foto`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' },
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        updateUser({ ...userData, foto_url: data.foto_url });
      } else {
        const err = await res.json();
        avisarError('No se pudo subir la foto', err.message || 'Inténtalo con otra imagen.');
      }
    } catch (err) {
      avisarError('No se pudo subir la foto');
    }
    setUploadingPhoto(false);
  };

  const handleSaveMetrica = async () => {
    setSaving(true);
    try {
      const body = {};
      Object.entries(metricaFormData).forEach(([k, v]) => { if (v !== '') body[k] = v; });
      const res = await fetch(`${API_URL}/metricas`, { method: 'POST', headers, body: JSON.stringify(body) });
      if (res.ok) {
        const data = await res.json();
        setMetricaFormData({
          peso_kg: '', altura_cm: '', grasa_corporal: '', masa_muscular: '',
          pecho_cm: '', cintura_cm: '', cadera_cm: '', brazo_cm: '', muslo_cm: '', notas: ''
        });
        setShowMetricaForm(false);
        fetchData();

        // Notificar logros si los hay
        if (data.logros_desbloqueados && data.logros_desbloqueados.length > 0) {
          if (onLogrosUnlocked) onLogrosUnlocked(data.logros_desbloqueados);
        } else {
          avisar({ tipo: 'exito', titulo: '¡Medición guardada!', texto: 'Ya aparece en tu historial métrico.' });
        }
      } else {
        const err = await res.json();
        avisarError('No se pudo guardar la medición', err.message || 'Inténtalo de nuevo.');
      }
    } catch (err) {
      avisarError('No se pudo guardar la medición');
    }
    setSaving(false);
  };

  const userName = `${userData?.nombre || ''} ${userData?.apellido || ''}`.trim();
  const [imgError, setImgError] = useState(false);

  const initials = `${userData?.nombre?.charAt(0) || ''}${userData?.apellido?.charAt(0) || ''}`.toUpperCase();

  const calculateMembershipDays = (createdAt) => {
    if (!createdAt) return 0;
    const dateStr = createdAt.includes(' ') ? createdAt.replace(' ', 'T') : createdAt;
    const start = new Date(dateStr);
    const today = new Date();
    const diffTime = Math.abs(today - start);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 0;
  };

  const diasMiembro = calculateMembershipDays(userData?.created_at);

  if (loading && !userData) {
    return (
      <div className="tab-container flex-center min-h-50">
        <Loader2 className="animate-spin" size={40} color="#ff6b35" />
      </div>
    );
  }

  const renderCondicionMedica = (condicion) => {
    if (!condicion) return <div className="data-row"><span className="data-label">Salud</span><span className="data-value">Sin reporte</span></div>;
    try {
      const parsed = typeof condicion === 'string' ? JSON.parse(condicion) : condicion;
      return (
        <>
          <div className="data-row"><span className="data-label">Estado de Salud</span><span className="data-value">{parsed.salud || 'N/A'}</span></div>
          <div className="data-row"><span className="data-label">Cirugías Previas</span><span className="data-value">{parsed.cirugia || 'N/A'}</span></div>
          <div className="data-row"><span className="data-label">Medicamentos</span><span className="data-value">{parsed.medicamentos || 'N/A'}</span></div>
          <div className="data-row"><span className="data-label">Condiciones</span><span className="data-value">{parsed.condiciones && parsed.condiciones.length > 0 ? parsed.condiciones.join(', ') : 'Ninguna'}</span></div>
          <div className="data-row"><span className="data-label">Lesiones</span><span className="data-value">{parsed.lesion || 'N/A'}</span></div>
          <div className="data-row"><span className="data-label">Horas de Sueño</span><span className="data-value">{parsed.sueno || 'N/A'} hrs</span></div>
        </>
      );
    } catch (e) {
      return <div className="data-row"><span className="data-label">Salud</span><span className="data-value">{condicion}</span></div>;
    }
  };

  return (
    <div className="tab-container" style={{ animation: 'fadeIn 0.5s ease' }}>
      <div className="perfil-header p-24">
        <div className="perfil-avatar-container" style={{ position: 'relative', cursor: 'pointer' }} onClick={() => fileInputRef.current?.click()}>
          {userData?.foto_url && !imgError ? (
            <img
              src={userData.foto_url}
              alt=""
              onError={() => setImgError(true)}
              style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '2px solid #ff6b35' }}
            />
          ) : (
            <div className="perfil-avatar" style={{ fontSize: '1.8rem', fontWeight: 800 }}>{initials || <User size={32} />}</div>
          )}
          <div className="avatar-edit-badge">
            {uploadingPhoto ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} color="white" />}
          </div>
          <input type="file" ref={fileInputRef} onChange={(e) => { setImgError(false); handlePhotoUpload(e); }} style={{ display: 'none' }} accept="image/*" />
        </div>

        <div className="perfil-info">
          <div className="perfil-header-top">
            <div>
              <h1 className="flex-align-center gap-12">
                {userName}
                {!isEditing && <button onClick={handleEditClick} className="icon-btn"><Edit3 size={18} /></button>}
              </h1>
              <div className="perfil-info-tags">
                <span className="perfil-tag"><Activity size={14} color="#ff6b35" /> {clienteData.nivel_actividad || 'Principiante'}</span>
                <span className="perfil-tag"><MapPin size={14} color="#ff6b35" /> {clienteData.ubicacion || 'Ubicación no definida'}</span>
                <span className="perfil-tag"><Building2 size={14} color="#ff6b35" /> {clienteData.gimnasio_id ? 'Gimnasio Asignado' : 'Sin Gimnasio'}</span>
                <span className="perfil-tag"><Calendar size={14} color="#4ade80" /> {diasMiembro} días como miembro</span>
                {miPlan?.nombre && <span className="perfil-tag"><CreditCard size={14} color="#ff8c42" /> {miPlan.nombre}</span>}
              </div>
            </div>
            <div className="perfil-header-actions">
              {/* Fit Bot button */}
              <button
                onClick={() => setActiveTab?.('chatbot')}
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '10px 18px', borderRadius: '12px', border: '1px solid rgba(255,107,53,0.4)',
                  background: 'rgba(255,107,53,0.1)', color: '#ff8c42', cursor: 'pointer',
                  fontSize: '14px', fontWeight: 600, fontFamily: 'inherit',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,107,53,0.2)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(255,107,53,0.3)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,107,53,0.1)'; e.currentTarget.style.boxShadow = 'none'; }}
              >
                <Bot size={18} />
                Fit Bot
              </button>
              <button
                className="secondary-btn"
                style={{ display: 'flex', alignItems: 'center', gap: '8px', borderColor: '#10b981', color: '#10b981' }}
                onClick={handleOpenQr}
              >
                <QrCode size={16} /> Pase de Acceso QR
              </button>
              {setView && (
                <button
                  className="secondary-btn"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', borderColor: '#ff8c42', color: '#ff8c42' }}
                  onClick={() => setView('shop')}
                >
                  <CreditCard size={16} /> Gestionar Membresía
                </button>
              )}
            </div>
          </div>

          <div className="perfil-stats">
            <div className="p-stat"><h3>{clienteData.peso_kg || latestMetrica?.peso_kg || '--'} <span className="text-secondary text-sm font-normal">kg</span></h3><p>Peso Actual</p></div>
            <div className="p-stat"><h3>{clienteData.altura_cm || '--'} <span className="text-secondary text-sm font-normal">cm</span></h3><p>Altura</p></div>
            <div className="p-stat"><h3>{clienteData.imc || latestMetrica?.imc || '--'}</h3><p>IMC</p></div>
          </div>
        </div>
      </div>

      <div className="filter-chips">
        <div className={`chip ${activeSection === 'personal' ? 'active' : ''}`} onClick={() => setActiveSection('personal')}><User size={14} /> Información Personal</div>
        <div className={`chip ${activeSection === 'estadisticas' ? 'active' : ''}`} onClick={() => setActiveSection('estadisticas')}><TrendingUp size={14} /> Estadísticas</div>
        <div className={`chip ${activeSection === 'metricas' ? 'active' : ''}`} onClick={() => setActiveSection('metricas')}><BarChart3 size={14} /> Historial Métrico</div>
        <div className={`chip ${activeSection === 'rutina' ? 'active' : ''}`} onClick={() => setActiveSection('rutina')}><Dumbbell size={14} /> Mi Rutina</div>
        <div className={`chip ${activeSection === 'plan' ? 'active' : ''}`} onClick={() => setActiveSection('plan')}><CreditCard size={14} /> Mi Plan</div>
      </div>

      {activeSection === 'personal' && (
        <div className="perfil-split">
          <div className="glass-panel p-24">
            <div className="flex-between mb-24">
              <h3 className="section-title flex-align-center gap-12"><User size={20} color="#ff6b35" /> {isEditing ? 'Editar Datos' : 'Datos Personales'}</h3>
              {isEditing && (
                <div className="flex gap-8">
                  <button className="secondary-btn btn-sm" onClick={() => setIsEditing(false)}>Cancelar</button>
                  <button className="primary-btn btn-sm" onClick={handleUpdateProfile} disabled={saving}>
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Guardar
                  </button>
                </div>
              )}
            </div>

            {isEditing ? (
              <div className="form-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
                <div className="grid-2">
                  <div className="form-group"><label>Nombre</label><input value={profileFormData.nombre} onChange={e => setProfileFormData({ ...profileFormData, nombre: e.target.value })} className="input-field" /></div>
                  <div className="form-group"><label>Apellido</label><input value={profileFormData.apellido} onChange={e => setProfileFormData({ ...profileFormData, apellido: e.target.value })} className="input-field" /></div>
                </div>
                <div className="form-group"><label>Ubicación</label><input value={profileFormData.ubicacion} onChange={e => setProfileFormData({ ...profileFormData, ubicacion: e.target.value })} className="input-field" /></div>
                <div className="grid-2">
                  <div className="form-group"><label>Género</label><select value={profileFormData.genero} onChange={e => setProfileFormData({ ...profileFormData, genero: e.target.value })} className="input-field"><option value="">Seleccionar...</option><option value="M">Masculino</option><option value="F">Femenino</option><option value="Otro">Otro</option></select></div>
                  <div className="form-group"><label>F. Nacimiento</label><input type="date" value={profileFormData.fecha_nacimiento} onChange={e => setProfileFormData({ ...profileFormData, fecha_nacimiento: e.target.value })} className="input-field" /></div>
                </div>
                <div className="grid-2">
                  <div className="form-group"><label>Peso (kg)</label><input type="number" value={profileFormData.peso_kg} onChange={e => setProfileFormData({ ...profileFormData, peso_kg: e.target.value })} className="input-field" /></div>
                  <div className="form-group"><label>Altura (cm)</label><input type="number" value={profileFormData.altura_cm} onChange={e => setProfileFormData({ ...profileFormData, altura_cm: e.target.value })} className="input-field" /></div>
                </div>
              </div>
            ) : (
              <div className="data-list">
                <div className="data-row"><span className="data-label">Nombre Completo</span><span className="data-value">{userName}</span></div>
                <div className="data-row"><span className="data-label">Email</span><span className="data-value">{userData?.email}</span></div>
                <div className="data-row"><span className="data-label">Género</span><span className="data-value">{clienteData.genero === 'M' ? 'Masculino' : clienteData.genero === 'F' ? 'Femenino' : '--'}</span></div>
                <div className="data-row"><span className="data-label">F. Nacimiento</span><span className="data-value">{clienteData.fecha_nacimiento || '--'}</span></div>
                <div className="data-row"><span className="data-label">Edad</span><span className="data-value">{clienteData.edad ? `${clienteData.edad} años` : '--'}</span></div>
                <div className="data-row"><span className="data-label">Ubicación</span><span className="data-value">{clienteData.ubicacion || 'No definida'}</span></div>
              </div>
            )}
          </div>

          <div className="glass-panel p-24">
            <h3 className="section-title mb-24 flex-align-center gap-12"><Activity size={20} color="#ff6b35" /> Datos Físicos</h3>
            <div className="data-list">
              <div className="data-row"><span className="data-label">Altura</span><span className="data-value">{clienteData.altura_cm || '--'} cm</span></div>
              <div className="data-row"><span className="data-label">Peso Actual</span><span className="data-value">{clienteData.peso_kg || latestMetrica?.peso_kg || '--'} kg</span></div>
              <div className="data-row"><span className="data-label">IMC</span><span className="data-value">{clienteData.imc || latestMetrica?.imc || '--'}</span></div>
              <div className="data-row"><span className="data-label">Objetivo</span><span className="data-value">{clienteData.objetivo_principal || '--'}</span></div>
              {renderCondicionMedica(clienteData.condicion_medica)}
            </div>
          </div>
        </div>
      )}

      {activeSection === 'metricas' && (
        <div style={{ animation: 'slideUp 0.4s ease' }}>
          <div className="flex-between mb-24">
            <h3 className="section-title flex-align-center gap-12"><BarChart3 size={20} color="#ff6b35" /> Historial de Métricas</h3>
            <button className="primary-btn btn-sm" onClick={() => setShowMetricaForm(!showMetricaForm)}>
              {showMetricaForm ? <><X size={16} /> Cancelar</> : <><Plus size={16} /> Nueva Medición</>}
            </button>
          </div>

          {showMetricaForm && (
            <div className="glass-panel p-24" style={{ marginBottom: 24, animation: 'fadeIn 0.3s ease' }}>
              <h4 style={{ marginBottom: 16, color: '#ff6b35' }}>Registrar Nueva Medición</h4>
              <div className="r-grid-3 r-compacta" style={{ gap: 16 }}>
                {[
                  { label: 'Peso (kg)', name: 'peso_kg', placeholder: 'ej: 75' },
                  { label: 'Altura (cm)', name: 'altura_cm', placeholder: 'ej: 175' },
                  { label: 'Grasa Corporal (%)', name: 'grasa_corporal', placeholder: 'ej: 18' },
                  { label: 'Masa Muscular (kg)', name: 'masa_muscular', placeholder: 'ej: 35' },
                  { label: 'Pecho (cm)', name: 'pecho_cm', placeholder: 'ej: 100' },
                  { label: 'Cintura (cm)', name: 'cintura_cm', placeholder: 'ej: 80' },
                  { label: 'Cadera (cm)', name: 'cadera_cm', placeholder: 'ej: 95' },
                  { label: 'Brazo (cm)', name: 'brazo_cm', placeholder: 'ej: 35' },
                  { label: 'Muslo (cm)', name: 'muslo_cm', placeholder: 'ej: 55' },
                ].map(f => (
                  <div key={f.name}>
                    <label style={{ display: 'block', fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', marginBottom: 6 }}>{f.label}</label>
                    <input
                      className="input-field"
                      placeholder={f.placeholder}
                      value={metricaFormData[f.name]}
                      onChange={e => setMetricaFormData(prev => ({ ...prev, [f.name]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 16 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', marginBottom: 6 }}>Notas</label>
                <textarea
                  className="input-field"
                  placeholder="Observaciones adicionales..."
                  value={metricaFormData.notas}
                  onChange={e => setMetricaFormData(prev => ({ ...prev, notas: e.target.value }))}
                  style={{ minHeight: 60, resize: 'vertical' }}
                />
              </div>
              <button className="primary-btn" style={{ marginTop: 16, padding: '10px 24px' }} onClick={handleSaveMetrica} disabled={saving}>
                <Save size={16} /> {saving ? 'Guardando...' : 'Guardar Medición'}
              </button>
            </div>
          )}

          <div style={{ display: 'grid', gap: 12 }}>
            {metricas.length > 0 ? (
              metricas.map((m, idx) => (
                <div className="glass-panel p-24 flex-align-center gap-20" key={m.id || idx}>
                  <div style={{ background: 'rgba(255,107,53,0.1)', borderRadius: 12, padding: '12px 16px', textAlign: 'center', minWidth: 80 }}>
                    <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>
                      {new Date(m.fecha).toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ff6b35' }}>
                      {new Date(m.fecha).getDate()}
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 80px), 1fr))', gap: '12px', flex: 1, minWidth: 0, textAlign: 'center' }}>
                    {m.peso_kg && <div><p className="text-secondary" style={{ fontSize: '0.7rem', marginBottom: 4 }}>Peso</p><p className="font-bold" style={{ fontSize: '1rem' }}>{m.peso_kg} kg</p></div>}
                    {m.imc && <div><p className="text-secondary" style={{ fontSize: '0.7rem', marginBottom: 4 }}>IMC</p><p className="font-bold" style={{ fontSize: '1rem' }}>{m.imc}</p></div>}
                    {m.grasa_corporal && <div><p className="text-secondary" style={{ fontSize: '0.7rem', marginBottom: 4 }}>Grasa</p><p className="font-bold" style={{ fontSize: '1rem' }}>{m.grasa_corporal}%</p></div>}
                    {m.masa_muscular && <div><p className="text-secondary" style={{ fontSize: '0.7rem', marginBottom: 4 }}>Músculo</p><p className="font-bold" style={{ fontSize: '1rem' }}>{m.masa_muscular} kg</p></div>}
                    {m.pecho_cm && <div><p className="text-secondary" style={{ fontSize: '0.7rem', marginBottom: 4 }}>Pecho</p><p className="font-bold" style={{ fontSize: '1rem' }}>{m.pecho_cm} cm</p></div>}
                  </div>
                  {m.notas && (
                    <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.3)', fontStyle: 'italic', maxWidth: '150px', borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '12px' }}>
                      {m.notas}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="glass-panel p-48 text-center">
                <BarChart3 size={48} color="rgba(255,107,53,0.3)" className="mb-16 mx-auto" />
                <h3>No hay mediciones registradas</h3>
                <p className="text-secondary">Tu historial de progreso aparecerá aquí conforme agregues nuevas mediciones.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSection === 'plan' && (
        <div style={{ animation: 'slideUp 0.4s ease' }}>
          <PlanBeneficiosCard plan={miPlan} onMejorar={irAPlanes} />
        </div>
      )}

      {activeSection === 'estadisticas' && (
        <div style={{ animation: 'slideUp 0.4s ease' }}>
          <EstadisticasEntrenamiento onMejorarPlan={irAPlanes} />
        </div>
      )}

      {activeSection === 'rutina' && (() => {
        const updateDay = (dIdx, field, val) =>
          setCustomDays(prev => prev.map((d, i) => i === dIdx ? { ...d, [field]: val } : d));

        const updateExercise = (dIdx, eIdx, field, val) =>
          setCustomDays(prev => prev.map((d, i) => i === dIdx
            ? { ...d, ejercicios: d.ejercicios.map((e, j) => j === eIdx ? { ...e, [field]: val } : e) }
            : d
          ));

        const addDay = () => setCustomDays(prev => [...prev, emptyDay()]);
        const removeDay = (dIdx) => setCustomDays(prev => prev.filter((_, i) => i !== dIdx));
        const addExercise = (dIdx) => setCustomDays(prev =>
          prev.map((d, i) => i === dIdx ? { ...d, ejercicios: [...d.ejercicios, emptyExercise()] } : d)
        );
        const removeExercise = (dIdx, eIdx) => setCustomDays(prev =>
          prev.map((d, i) => i === dIdx ? { ...d, ejercicios: d.ejercicios.filter((_, j) => j !== eIdx) } : d)
        );

        const handleSaveCustomRoutine = async () => {
          const invalidDay = customDays.find(d => !d.dia.trim() || d.ejercicios.some(e => !e.nombre.trim()));
          if (invalidDay) { avisarError('Faltan datos', 'Escribe el nombre de cada día y de cada ejercicio.'); return; }
          setSavingCustom(true);
          setCustomSaved(false);
          try {
            const res = await fetch('/api/rutinas/custom', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' },
              body: JSON.stringify({ plan_semanal: { dias: customDays } })
            });
            if (res.ok) { setCustomSaved(true); setTimeout(() => setCustomSaved(false), 4000); }
            else { const err = await res.json(); avisarError('No se pudo guardar la rutina', err.message || 'Inténtalo de nuevo.'); }
          } catch { avisarError('No se pudo guardar la rutina'); }
          setSavingCustom(false);
        };

        return (
          <div style={{ animation: 'slideUp 0.4s ease' }}>
            <div className="flex-between mb-24">
              <h3 className="section-title flex-align-center gap-12"><Dumbbell size={20} color="#ff6b35" /> Crear Mi Rutina Personalizada</h3>
              <button className="primary-btn" onClick={addDay} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Plus size={16} /> Agregar Día
              </button>
            </div>

            {/* Warning */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 10, padding: '10px 16px', marginBottom: 24 }}>
              <AlertTriangle size={16} color="#f59e0b" />
              <p style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.7)', margin: 0 }}>
                Al guardar esta rutina, <strong style={{ color: '#fff' }}>reemplazarás tu rutina actual</strong>. Asegúrate de que sea lo que quieres antes de confirmar.
              </p>
            </div>

            {customDays.map((day, dIdx) => (
              <div key={dIdx} className="glass-panel p-24" style={{ marginBottom: 20 }}>
                {/* Day header */}
                <div className="r-fila" style={{ '--cols': '1fr 1fr 1fr auto', gap: 12, marginBottom: 16, alignItems: 'end' }}>
                  <div className="form-group">
                    <label>Nombre del día</label>
                    <input className="input-field" placeholder="ej: Lunes" value={day.dia}
                      onChange={e => updateDay(dIdx, 'dia', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Grupo muscular</label>
                    <input className="input-field" placeholder="ej: Pecho y Espalda" value={day.grupo_muscular}
                      onChange={e => updateDay(dIdx, 'grupo_muscular', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Intensidad</label>
                    <select className="input-field" value={day.intensidad}
                      onChange={e => updateDay(dIdx, 'intensidad', e.target.value)}>
                      <option>Baja</option>
                      <option>Media</option>
                      <option>Media-Alta</option>
                      <option>Alta</option>
                    </select>
                  </div>
                  <button onClick={() => removeDay(dIdx)} disabled={customDays.length === 1}
                    style={{
                      background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8,
                      padding: '8px 12px', color: '#ef4444', cursor: customDays.length === 1 ? 'not-allowed' : 'pointer', opacity: customDays.length === 1 ? 0.4 : 1
                    }}>
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Exercises */}
                <div style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
                  {day.ejercicios.map((ej, eIdx) => (
                    <div key={eIdx} className="r-fila r-ejercicio" style={{
                      '--cols': '2fr 80px 100px 100px auto', gap: 10, alignItems: 'end',
                      background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px'
                    }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        {eIdx === 0 && <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', marginBottom: 4 }}>Ejercicio</label>}
                        <input className="input-field" placeholder="ej: Press de Banca" value={ej.nombre}
                          onChange={e => updateExercise(dIdx, eIdx, 'nombre', e.target.value)} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        {eIdx === 0 && <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', marginBottom: 4 }}>Series</label>}
                        <input className="input-field" type="number" min="1" value={ej.series}
                          onChange={e => updateExercise(dIdx, eIdx, 'series', parseInt(e.target.value) || 1)} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        {eIdx === 0 && <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', marginBottom: 4 }}>Reps</label>}
                        <input className="input-field" placeholder="10-12" value={ej.repeticiones}
                          onChange={e => updateExercise(dIdx, eIdx, 'repeticiones', e.target.value)} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        {eIdx === 0 && <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(255,255,255,0.45)', marginBottom: 4 }}>Descanso (s)</label>}
                        <input className="input-field" type="number" min="10" value={ej.tiempo_descanso}
                          onChange={e => updateExercise(dIdx, eIdx, 'tiempo_descanso', parseInt(e.target.value) || 60)} />
                      </div>
                      <button onClick={() => removeExercise(dIdx, eIdx)} disabled={day.ejercicios.length === 1}
                        style={{
                          background: 'none', border: 'none', color: day.ejercicios.length === 1 ? 'rgba(239,68,68,0.2)' : 'rgba(239,68,68,0.7)',
                          cursor: day.ejercicios.length === 1 ? 'not-allowed' : 'pointer', padding: 4, marginTop: eIdx === 0 ? 20 : 0
                        }}>
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <button onClick={() => addExercise(dIdx)}
                  style={{
                    background: 'rgba(255,107,53,0.08)', border: '1px dashed rgba(255,107,53,0.35)', borderRadius: 8,
                    padding: '8px 16px', color: '#ff6b35', cursor: 'pointer', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6
                  }}>
                  <Plus size={14} /> Agregar ejercicio
                </button>
              </div>
            ))}

            {/* Save button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 8 }}>
              <button className="primary-btn" onClick={handleSaveCustomRoutine} disabled={savingCustom}
                style={{ padding: '12px 28px', fontSize: '0.95rem' }}>
                {savingCustom ? <><Loader2 size={16} className="animate-spin" /> Guardando...</> : <><Save size={16} /> Guardar y Activar Rutina</>}
              </button>
              {customSaved && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#22c55e', fontSize: '0.85rem' }}>
                  <CheckCircle2 size={18} /> ¡Rutina guardada y activada exitosamente!
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <style>{`
        .flex-center { display: flex; align-items: center; justify-content: center; }
        .min-h-50 { min-height: 50vh; }
        .flex-align-center { display: flex; align-items: center; }
        .flex-between { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
        .gap-12 { gap: 12px; }
        .gap-8 { gap: 8px; }
        .mb-24 { margin-bottom: 24px; }
        .icon-btn { background: none; border: none; cursor: pointer; color: rgba(255,255,255,0.4); padding: 4px; border-radius: 4px; }
        .icon-btn:hover { background: rgba(255,255,255,0.05); color: #ff6b35; }
        .btn-sm { padding: 6px 12px; font-size: 0.8rem; }
        .form-grid { display: grid; gap: 16px; }
        .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .form-group label { display: block; font-size: 0.78rem; color: rgba(255,255,255,0.6); margin-bottom: 6px; }
        .input-field { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 10px 12px; color: #fff; width: 100%; font-size: 0.9rem; }
        .input-field:focus { border-color: #ff6b35; outline: none; }
        .input-field option { background: #1e1e24; color: #fff; }
        .data-list { display: grid; gap: 8px; }
        .avatar-edit-badge { position: absolute; bottom: 0; right: 0; background: #ff6b35; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border: 2px solid #1a1a1d; }
      `}</style>

      {/* Modal Pase de Acceso QR (Microservicio de Acceso :3007) */}
      {showQrModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div className="glass-panel" style={{
            maxWidth: '380px',
            width: '100%',
            background: 'linear-gradient(145deg, #18181b 0%, #09090b 100%)',
            border: '1px solid rgba(255, 140, 66, 0.3)',
            borderRadius: '24px',
            padding: '28px',
            textAlign: 'center',
            boxShadow: '0 20px 40px rgba(0,0,0,0.6)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <QrCode size={20} color="#ff8c42" />
                <span style={{ fontWeight: 700, color: '#fff', fontSize: '1.05rem' }}>Pase de Acceso QR</span>
              </div>
              <button
                onClick={() => setShowQrModal(false)}
                style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{
              background: '#fff',
              padding: '16px',
              borderRadius: '16px',
              display: 'inline-block',
              margin: '0 auto 20px auto',
              boxShadow: '0 8px 24px rgba(255,140,66,0.15)'
            }}>
              {qrLoading ? (
                <div style={{ width: 180, height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Loader2 size={36} className="animate-spin" color="#ff8c42" />
                </div>
              ) : qrImage ? (
                <img src={qrImage} alt="Código QR de Acceso" style={{ width: 180, height: 180, display: 'block' }} />
              ) : (
                <div style={{ width: 180, height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff4d4d', fontSize: '0.85rem', padding: '10px' }}>
                  {qrError || 'Error al cargar QR'}
                </div>
              )}
            </div>

            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.2rem', color: '#fff' }}>
              {userData?.nombre || 'Usuario'} {userData?.apellido || ''}
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.85rem', color: '#10b981', fontWeight: 600 }}>
              ● Acceso habilitado · muéstralo en recepción
            </p>
            <p style={{ fontSize: '0.78rem', color: '#888', margin: 0, lineHeight: 1.4 }}>
              Presenta este código en el lector o torniquete del gimnasio para validar tu ingreso en tiempo real.
            </p>

            <button
              className="primary-btn mt-24 w-full"
              style={{ width: '100%', marginTop: '20px' }}
              onClick={() => setShowQrModal(false)}
            >
              Cerrar Pase
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
