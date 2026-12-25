/** Utilidades de fecha para las clases (las clases se eliminan al pasar su hora de fin) */

// Fecha local en formato YYYY-MM-DD (no usar toISOString: cambia el día por la zona horaria)
export const hoyISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Día de la clase: su fecha o, en clases antiguas sin fecha, el día de creación
export const fechaDeClase = (clase) => String(clase?.fecha || clase?.created_at || '').substring(0, 10) || hoyISO();

// "Hoy", "Mañana" o "vie, 19 dic"
export const fechaClaseTexto = (clase) => {
    const f = fechaDeClase(clase);
    const hoy = hoyISO();
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const mananaISO = `${manana.getFullYear()}-${String(manana.getMonth() + 1).padStart(2, '0')}-${String(manana.getDate()).padStart(2, '0')}`;
    if (f === hoy) return 'Hoy';
    if (f === mananaISO) return 'Mañana';
    const [y, m, d] = f.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
};

// Orden cronológico: fecha y luego hora de inicio
export const ordenarClases = (a, b) =>
    `${fechaDeClase(a)} ${a.horario_inicio}`.localeCompare(`${fechaDeClase(b)} ${b.horario_inicio}`);
