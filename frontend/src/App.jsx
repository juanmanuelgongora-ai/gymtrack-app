import React, { useState } from 'react';
import { useUser } from './logica/UserContext';

// Import Vistas (Components)
import LoginView from './vistas/auth/LoginView';
import RegisterView from './vistas/auth/RegisterView';
import RegisterEntrenadorView from './vistas/auth/RegisterEntrenadorView';
import ShopView from './vistas/shop/ShopView';
import PanelAdminGYMTRACK from './vistas/PanelAdminGYMTRACK';
import PaymentModal from './vistas/shop/PaymentModal';
import ReceiptModal from './vistas/shop/ReceiptModal';
import PanelClienteGYMTRACK from './vistas/PanelClienteGYMTRACK';
import PanelEntrenadorGYMTRACK from './vistas/PanelEntrenadorGYMTRACK';
import ExpiredMembresiaView from './vistas/auth/ExpiredMembresiaView';
import { avisar, avisarError } from './logica/dialogos';
import {
  irAPagarConMercadoPago, leerRegresoMercadoPago, confirmarPagoMercadoPago,
  leerRegistroPendiente, guardarRegistroPendiente, borrarRegistroPendiente,
  irAPagarRegistro, confirmarPagoRegistro, hayOrdenGuardada, regresoDesdeOrdenGuardada
} from './logica/mercadopago';

const API_URL = '/api';

const initialFormData = {
  nombre: '', direccion: '', fecha_nacimiento: '', correo: '', eps: '', pass: '', contacto: '', familiar: '',
  sexo: '', peso: '', estatura: '', objetivo_principal: '',
  salud: 'Excelente', cirugia: 'No', cirugiaDetalle: '', condiciones: [], medicamentos: 'No', medicamentosDetalle: '', lesion: 'No', lesionDetalle: '', frecuencia: '3-4 veces por semana', sueno: '7-8',
  disclaimer: false
};

function App() {
  const { token, userData, saveSession, updateUser, logout } = useUser();

  const [view, setView] = useState(() => {
    try {
      const savedToken = localStorage.getItem('gymtrack_token');
      const savedUser = localStorage.getItem('gymtrack_user');
      if (savedToken && savedUser && savedUser !== 'undefined') {
        const savedView = localStorage.getItem('gymtrack_view');
        return savedView ? savedView : 'panelCliente';
      }
      // Registro nuevo que aún no ha pagado: sigue en la pasarela para elegir su plan
      if (leerRegistroPendiente() && localStorage.getItem('gymtrack_view') === 'shop') {
        return 'shop';
      }
      return 'login';
    } catch (error) {
      console.error('Error accessing local storage:', error);
      return 'login';
    }
  });

  const [step, setStep] = useState(1);
  // Registro de cliente que llenó el formulario pero aún no paga: la cuenta se crea al aprobarse el pago
  const [registroPendiente, setRegistroPendiente] = useState(() => leerRegistroPendiente());
  const [notification, setNotification] = useState(null);
  const [pendingNotification, setPendingNotification] = useState(false);
  const [clientTab, setClientTab] = useState(() => localStorage.getItem('gymtrack_tab') || 'inicio');
  const [autoStartPlan, setAutoStartPlan] = useState(null);

  const handleSetClientTab = (tab) => {
    setClientTab(tab);
    localStorage.setItem('gymtrack_tab', tab);
  };

  const [showPayment, setShowPayment] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [currentTransaction, setCurrentTransaction] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentError, setPaymentError] = useState(null);
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [mensajePago, setMensajePago] = useState('');

  const [formData, setFormData] = useState(initialFormData);

  const handleSetView = React.useCallback((newView) => {
    if (newView === 'register') {
      setFormData(initialFormData);
      setStep(1);
    }
    localStorage.setItem('gymtrack_view', newView);
    setView(newView);
  }, []);

  const handleLogout = async () => {
    try {
      if (token) {
        await fetch(`${API_URL}/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
          }
        });
      }
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
    }
    logout();
    handleSetView('login');
  };

  React.useEffect(() => {
    if (userData && userData.rol === 'cliente' && view === 'panelCliente') {
      const vencimientoRaw = userData.cliente?.vencimiento_membresia || userData.vencimiento_membresia;
      // Cliente con perfil pero sin membresía (registrado y aún no ha pagado): enviarlo a pagar
      if (userData.cliente && !vencimientoRaw) {
        handleSetView('expiredMembresia');
        return;
      }
      if (vencimientoRaw) {
        const vencimiento = new Date(vencimientoRaw);
        // Otorgar gracia hasta el final del día de la fecha de vencimiento
        vencimiento.setHours(23, 59, 59, 999);
        const isExpired = vencimiento < new Date();
        if (isExpired) {
          handleSetView('expiredMembresia');
        }
      }
    }
  }, [userData, view, handleSetView]);

  // Aviso de "rutina lista": la IA trabaja en segundo plano tras el registro,
  // así que se muestra cuando el cliente llega a su panel (después de pagar) y la rutina ya existe.
  React.useEffect(() => {
    if (pendingNotification && view === 'panelCliente') {
      setNotification({
        title: '¡Tu rutina está lista!',
        message: 'La IA ha generado tu plan personalizado de entrenamiento.',
        actionText: 'Ir a Mi Rutina'
      });
      setPendingNotification(false);
    }
  }, [pendingNotification, view]);

  // ¿El cliente tiene una membresía vigente? (gracia hasta el final del día de vencimiento)
  const membresiaVigente = (() => {
    if (!userData || userData.rol !== 'cliente') return false;
    const raw = userData.cliente?.vencimiento_membresia || userData.vencimiento_membresia;
    if (!raw) return false;
    const vence = new Date(raw);
    vence.setHours(23, 59, 59, 999);
    return vence >= new Date();
  })();

  const handleInputChange = (e) => {
    let { name, value, type, checked } = e.target;
    const finalValue = type === 'checkbox' ? (checked !== undefined ? checked : value) : value;
    setFormData(prev => ({ ...prev, [name]: finalValue }));
  };

  const toggleCondition = (cond) => {
    setFormData(prev => {
      let nextCondiciones = [...prev.condiciones];
      if (cond === 'Ninguna') {
        nextCondiciones = prev.condiciones.includes('Ninguna') ? [] : ['Ninguna'];
      } else {
        if (nextCondiciones.includes('Ninguna')) {
          nextCondiciones = nextCondiciones.filter(c => c !== 'Ninguna');
        }
        if (nextCondiciones.includes(cond)) {
          nextCondiciones = nextCondiciones.filter(c => c !== cond);
        } else {
          nextCondiciones.push(cond);
        }
      }
      return { ...prev, condiciones: nextCondiciones };
    });
  };

  // Resultado de un pago aceptado por el backend (aprobado o pendiente): actualiza la sesión y muestra el recibo
  const mostrarResultadoPago = (resData) => {
    if (resData.user) updateUser(resData.user);
    setShowPayment(false);
    setPaymentError(null);
    if (resData.transaccion) {
      setCurrentTransaction(resData.transaccion);
      setShowReceipt(true);
    } else {
      avisar({ tipo: 'exito', titulo: '¡Membresía renovada!', texto: resData.message || 'Ya puedes seguir entrenando.' });
      setClientTab('inicio');
      handleSetView('panelCliente');
    }
  };

  const handlePaymentConfirm = async (method) => {
    if (procesandoPago || !selectedPlan) return;
    setProcesandoPago(true);
    setPaymentError(null);
    try {
      // Registro nuevo (sin cuenta todavía): solo se paga con la pasarela; la cuenta se crea al aprobarse
      if (!token && registroPendiente) {
        setMensajePago('Redirigiendo a Mercado Pago...');
        try {
          await irAPagarRegistro(registroPendiente.token, selectedPlan.name);
        } catch (e) {
          if (e.registroInvalido) {
            borrarRegistroPendiente();
            setRegistroPendiente(null);
            setShowPayment(false);
            avisarError('Vuelve a llenar tu registro', e.message);
            handleSetView('register');
            return;
          }
          throw e;
        }
        return;
      }

      if (method === 'mercadopago') {
        // Sale de GymTrack hacia Mercado Pago; al volver, el efecto de "regreso desde Mercado Pago" confirma el pago
        setMensajePago('Redirigiendo a Mercado Pago...');
        await irAPagarConMercadoPago(token, selectedPlan.name);
        return;
      }

      // Transferencia manual: queda pendiente hasta que el administrador la valide
      const response = await fetch(`${API_URL}/membresia/renovar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          plan_nombre: selectedPlan.name,
          meses: selectedPlan.duration.includes('mes') ? parseInt(selectedPlan.duration) : 1,
          monto: selectedPlan.price,
          metodo_pago: method
        })
      });

      let resData = {};
      try { resData = await response.json(); } catch { resData = {}; }

      if (response.ok) {
        mostrarResultadoPago(resData);
      } else {
        setPaymentError(resData.message || 'No se pudo procesar la transacción.');
      }
    } catch (error) {
      console.error('Error procesando pago:', error);
      setPaymentError(error.message || 'Error de conexión con el servidor. Verifica tu internet e inténtalo de nuevo.');
    } finally {
      setProcesandoPago(false);
      setMensajePago('');
    }
  };

  // Datos del perfil recién creado, con la forma que espera generarPlanesIniciales
  const datosDesdeCliente = (user) => {
    const c = user?.cliente || {};
    let cm = {};
    try {
      cm = typeof c.condicion_medica === 'string' ? JSON.parse(c.condicion_medica) : (c.condicion_medica || {});
    } catch {
      cm = {};
    }
    const lesion = cm.lesion && cm.lesion !== 'No' ? cm.lesion : null;
    return {
      objetivo_principal: c.objetivo_principal,
      frecuencia: c.nivel_actividad,
      salud: cm.salud,
      lesion: lesion ? 'Sí' : 'No',
      lesionDetalle: lesion || '',
      condiciones: Array.isArray(cm.condiciones) ? cm.condiciones : [],
      sexo: c.genero,
      peso: c.peso_kg,
      estatura: c.altura_cm,
      fecha_nacimiento: c.fecha_nacimiento
    };
  };

  // Verifica el pago de un registro nuevo. Solo si Mercado Pago lo aprobó se crea la cuenta.
  const procesarPagoRegistro = async (registro, regreso) => {
    try {
      const resultado = await confirmarPagoRegistro(registro.token, regreso);
      const data = resultado.data || {};

      if (resultado.ok && data.access_token && data.user) {
        borrarRegistroPendiente();
        setRegistroPendiente(null);
        saveSession(data.access_token, data.user);
        mostrarResultadoPago(data);
        // Rutina y plan de alimentación con IA en segundo plano, ya con la cuenta creada
        generarPlanesIniciales(data.access_token, datosDesdeCliente(data.user));
        return;
      }

      avisarError('No se confirmó tu pago', data.message || 'Mercado Pago no nos confirmó el resultado. Inténtalo de nuevo.');
      if (data.registro_invalido) {
        borrarRegistroPendiente();
        setRegistroPendiente(null);
        handleSetView('register');
      } else {
        handleSetView('shop');
      }
    } catch (e) {
      console.error('Error verificando el pago del registro:', e);
      avisarError('No se pudo verificar el pago');
      handleSetView('shop');
    }
  };

  // Desde la pasarela del registro se vuelve al formulario (con los datos que ya llenó), nunca al login
  const volverAlFormulario = () => {
    setSelectedPlan(null);
    setPaymentError(null);
    setStep(formData.correo ? 3 : 1);
    localStorage.setItem('gymtrack_view', 'register');
    setView('register');
  };

  // Regreso desde Mercado Pago: la URL trae ?pago=mp&resultado=...&external_reference=...
  React.useEffect(() => {
    const respuesta = leerRegresoMercadoPago();
    if (!respuesta) return;

    // Limpiar la URL para no volver a procesar el pago al recargar
    window.history.replaceState({}, '', window.location.pathname);

    const tokenGuardado = localStorage.getItem('gymtrack_token');
    const registro = leerRegistroPendiente();

    // Pago del plan de un registro nuevo: si se aprobó, el backend crea la cuenta e inicia sesión
    if (!tokenGuardado && registro) {
      procesarPagoRegistro(registro, respuesta);
      return;
    }

    if (!tokenGuardado) {
      avisar({ titulo: 'Tu sesión expiró', texto: 'Inicia sesión para ver el estado de tu pago.' });
      return;
    }

    confirmarPagoMercadoPago(tokenGuardado, respuesta).then((resultado) => {
      if (resultado.ok) {
        mostrarResultadoPago(resultado.data);
      } else {
        // Pago rechazado o no válido: volver a la tienda para intentarlo de nuevo
        avisarError('No se confirmó tu pago', resultado.data?.message || 'Mercado Pago no nos confirmó el resultado. Inténtalo de nuevo.');
        handleSetView('shop');
      }
    }).catch((e) => {
      console.error('Error verificando pago Mercado Pago:', e);
      avisarError('No se pudo verificar el pago');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (email, password) => {
    const response = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || JSON.stringify(data.errors) || 'Credenciales incorrectas');
    }

    let targetView = 'panelCliente';
    if (data.user.rol === 'entrenador') {
      targetView = 'panelEntrenador';
    } else if (data.user.rol === 'admin') {
      targetView = 'panelAdmin';
    }

    setClientTab('inicio');
    saveSession(data.access_token, data.user);

    if (data.user.rol === 'cliente' && !data.membresia_activa) {
      targetView = 'expiredMembresia';
    }

    handleSetView(targetView);
    return data;
  };

  // Genera la rutina y el plan de alimentación con IA en segundo plano.
  // No se espera (await) desde el registro: Gemini puede tardar varios minutos y
  // antes eso dejaba al usuario "congelado" en el formulario sin llegar a la pasarela de pagos.
  const generarPlanesIniciales = async (accessToken, datos) => {
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    };

    let rutinaOk = false;
    try {
      const res = await fetch(`${API_URL}/rutinas/generar`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          objetivo: datos.objetivo_principal,
          frecuencia: datos.frecuencia,
          equipamiento: 'Gimnasio completo',
          salud: datos.salud,
          lesiones: datos.lesion === 'Sí' ? datos.lesionDetalle : 'No',
          condiciones: datos.condiciones,
          genero: datos.sexo,
          peso: datos.peso,
          estatura: datos.estatura,
          fecha_nacimiento: datos.fecha_nacimiento
        })
      });
      rutinaOk = res.ok;
    } catch (e) {
      console.error('Error generando rutina:', e);
    }

    // Plan de alimentación personalizado de 7 días
    try {
      const edad = datos.fecha_nacimiento
        ? new Date().getFullYear() - new Date(datos.fecha_nacimiento).getFullYear()
        : 25;
      await fetch(`${API_URL}/alimentacion/generar`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          objetivo: datos.objetivo_principal,
          peso: datos.peso,
          estatura: datos.estatura,
          genero: datos.sexo,
          edad,
          actividad: datos.frecuencia || 'Moderada',
        })
      });
    } catch (e) {
      console.error('Error generando plan alimentario:', e);
    }

    if (rutinaOk) setPendingNotification(true);
  };

  const handleRegister = async () => {
    try {
      const nameParts = formData.nombre.trim().split(/\s+/);
      const nombre = nameParts[0] || 'Desconocido';
      const apellido = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '.';

      const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          nombre, apellido,
          email: formData.correo.trim(),
          password: formData.pass,
          rol: 'cliente',
          fecha_nacimiento: formData.fecha_nacimiento,
          genero: formData.sexo,
          peso_kg: formData.peso,
          altura_cm: formData.estatura,
          objetivo_principal: formData.objetivo_principal,
          frecuencia: formData.frecuencia,
          condicion_medica: JSON.stringify({
            salud: formData.salud,
            cirugia: formData.cirugia === 'Sí' ? formData.cirugiaDetalle : 'No',
            medicamentos: formData.medicamentos === 'Sí' ? formData.medicamentosDetalle : 'No',
            condiciones: formData.condiciones,
            lesion: formData.lesion === 'Sí' ? formData.lesionDetalle : 'No',
            sueno: formData.sueno
          })
        })
      });

      // Si el servidor responde con HTML (p. ej. 502 del gateway) evitamos que response.json() rompa el flujo
      let data = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        const errores = data.errors ? Object.values(data.errors).flat().join('\n') : null;
        avisarError('No se pudo completar tu registro', errores || data.message || data.error || `El servidor respondió con el error ${response.status}.`);
        return false;
      }

      if (!data.registro_pendiente || !data.registro_token) {
        avisarError('No se pudo completar tu registro', 'Inténtalo de nuevo en unos minutos.');
        return false;
      }

      // La cuenta todavía NO existe: se guarda el registro pendiente y se lleva al cliente a la
      // pasarela para elegir y pagar su plan. La cuenta se crea solo cuando el pago se aprueba.
      const registro = { token: data.registro_token, nombre: data.nombre, email: data.email };
      guardarRegistroPendiente(registro);
      setRegistroPendiente(registro);
      setSelectedPlan(null);
      setPaymentError(null);
      handleSetView('shop');
      return true;
    } catch (error) {
      console.error('Error:', error);
      avisarError('No se pudo completar tu registro');
      return false;
    }
  };

  const handleRegisterEntrenador = async (entrenadorData) => {
    try {
      const nameParts = entrenadorData.nombre.trim().split(' ');
      const nombre = nameParts[0] || 'Desconocido';
      const apellido = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '.';

      const formData = new FormData();
      formData.append('nombre', nombre);
      formData.append('apellido', apellido);
      formData.append('email', entrenadorData.correo);
      formData.append('password', entrenadorData.password);
      formData.append('rol', 'entrenador');
      formData.append('fecha_nacimiento', entrenadorData.fecha_nacimiento);
      formData.append('genero', entrenadorData.sexo);
      formData.append('contacto', entrenadorData.contacto);
      formData.append('direccion', entrenadorData.direccion);
      formData.append('emergencia', entrenadorData.emergencia);
      formData.append('especialidad', entrenadorData.especialidad);
      formData.append('experiencia', entrenadorData.experiencia);
      formData.append('certificacion', entrenadorData.certificacion);
      formData.append('capacidad_maxima', entrenadorData.capacidad_maxima);
      formData.append('objetivos', entrenadorData.objetivos);

      if (entrenadorData.certificacion_archivo) {
        formData.append('certificacion_archivo', entrenadorData.certificacion_archivo);
      }
      formData.append('horarios', JSON.stringify(entrenadorData.horarios));
      formData.append('tipos_entrenamiento', JSON.stringify(entrenadorData.tipos_entrenamiento));

      const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: formData
      });
      const data = await response.json();
      if (response.ok) {
        avisar({ tipo: 'exito', titulo: '¡Solicitud enviada!', texto: 'El administrador la va a revisar. Te avisaremos cuando tome una decisión.' });
        handleSetView('login');
      } else {
        const errores = data.errors ? Object.values(data.errors).flat().join('\n') : null;
        avisarError('No se pudo completar tu registro', errores || data.message || `El servidor respondió con el error ${response.status}.`);
      }
    } catch (error) {
      console.error('Error:', error);
      avisarError('No se pudo completar tu registro');
    }
  };

  return (
    <div className="App">
      {view === 'login' && <LoginView setView={handleSetView} onLogin={handleLogin} />}

      {view === 'register' && (
        <RegisterView
          step={step}
          setStep={setStep}
          formData={formData}
          handleInputChange={handleInputChange}
          toggleCondition={toggleCondition}
          setView={handleSetView}
          handleRegister={handleRegister}
        />
      )}

      {view === 'registerEntrenador' && (
        <RegisterEntrenadorView setView={handleSetView} handleRegister={handleRegisterEntrenador} />
      )}

      {view === 'panelCliente' && (
        <PanelClienteGYMTRACK
          setView={handleSetView}
          onLogout={handleLogout}
          activeTab={clientTab}
          setActiveTab={handleSetClientTab}
          autoStartPlan={autoStartPlan}
          setAutoStartPlan={setAutoStartPlan}
        />
      )}

      {view === 'panelEntrenador' && (
        <PanelEntrenadorGYMTRACK
          setView={handleSetView}
          onLogout={handleLogout}
        />
      )}

      {view === 'panelAdmin' && (
        <PanelAdminGYMTRACK onLogout={handleLogout} userData={userData} />
      )}

      {view === 'expiredMembresia' && (
        <ExpiredMembresiaView
          userData={userData}
          transaction={currentTransaction}
          onLogout={handleLogout}
          onGoToShop={() => handleSetView('shop')}
        />
      )}

      {view === 'shop' && (
        <ShopView
          selectedPlan={selectedPlan}
          setSelectedPlan={setSelectedPlan}
          setShowPayment={setShowPayment}
          setView={handleSetView}
          onLogout={handleLogout}
          // Registro nuevo: vuelve al formulario. Membresía vigente: vuelve al perfil. Vencida: sale al login
          onBack={(!token && registroPendiente) ? volverAlFormulario : membresiaVigente ? () => {
            setSelectedPlan(null);
            handleSetClientTab('perfil');
            handleSetView('panelCliente');
          } : null}
          backLabel={(!token && registroPendiente) ? '← Volver al formulario' : '← Volver a mi perfil'}
          modoRegistro={!token && !!registroPendiente}
          onVerificarPago={(!token && registroPendiente && hayOrdenGuardada())
            ? () => procesarPagoRegistro(registroPendiente, regresoDesdeOrdenGuardada())
            : null}
        />
      )}

      {showPayment && (
        <PaymentModal
          plan={selectedPlan}
          paymentError={paymentError}
          onClose={() => { if (!procesandoPago) { setShowPayment(false); setPaymentError(null); } }}
          onConfirm={handlePaymentConfirm}
          procesando={procesandoPago}
          mensajeProceso={mensajePago}
          soloPasarela={!token && !!registroPendiente}
        />
      )}

      {showReceipt && (
        <ReceiptModal
          transaction={currentTransaction}
          plan={selectedPlan}
          onClose={() => {
            setShowReceipt(false);
            if (currentTransaction?.estado === 'pendiente') {
              handleSetView('expiredMembresia');
            } else {
              setClientTab('inicio');
              handleSetView('panelCliente');
            }
          }}
        />
      )}

      {notification && (
        <div className="notification-toast">
          <h3>✨ {notification.title}</h3>
          <p>{notification.message}</p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="primary-btn" onClick={() => {
              setNotification(null);
              if (currentTransaction?.estado === 'pendiente' || (userData?.rol === 'cliente' && !userData?.membresia_activa)) {
                handleSetView('expiredMembresia');
              } else {
                setClientTab('rutina');
                handleSetView('panelCliente');
              }
            }}>
              {notification.actionText}
            </button>
            <button className="secondary-btn" onClick={() => setNotification(null)}>✕</button>
          </div>
        </div>
      )}

      <div className="footer-text">© 2026 GYM TRACK. Todos los derechos reservados.</div>
    </div>
  );
}

export default App;
