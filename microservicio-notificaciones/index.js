import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3005;

app.use(cors());
app.use(express.json());

// ─── Configuración SMTP ─────────────────────────────────────
// Acepta SMTP_* (propio del microservicio) o MAIL_* (los mismos de Laravel, backend/.env).
// Si no hay servidor configurado se usa una cuenta de prueba de Ethereal: los correos
// NO llegan al buzón real, solo se pueden ver en la URL de vista previa que sale en el log.
const env = (...keys) => {
    for (const k of keys) {
        const v = process.env[k];
        if (v !== undefined && String(v).trim() !== '') return String(v).trim();
    }
    return undefined;
};

const SMTP_HOST = env('SMTP_HOST', 'MAIL_HOST');
const SMTP_PORT = Number(env('SMTP_PORT', 'MAIL_PORT') || 587);
const SMTP_USER = env('SMTP_USER', 'MAIL_USERNAME');
const SMTP_PASS = env('SMTP_PASS', 'MAIL_PASSWORD');
const SMTP_SECURE = env('SMTP_SECURE') === 'true'
    || ['ssl', 'smtps'].includes((env('MAIL_ENCRYPTION', 'MAIL_SCHEME') || '').toLowerCase())
    || SMTP_PORT === 465;
const FROM_ADDRESS = env('MAIL_FROM_ADDRESS', 'SMTP_FROM', 'SMTP_USER', 'MAIL_USERNAME') || 'no-reply@gymtrack.com';
const FROM_NAME = env('MAIL_FROM_NAME', 'SMTP_FROM_NAME') || 'GymTrack';
const FROM = `"${FROM_NAME.replace(/"/g, '')}" <${FROM_ADDRESS}>`;

let cachedTransporter = null;
let modo = SMTP_HOST ? 'smtp' : 'ethereal';

const buildTransporter = async () => {
    if (!SMTP_HOST) {
        console.warn('[Notification] No hay SMTP configurado (SMTP_HOST / MAIL_HOST). Usando cuenta de prueba de Ethereal: los correos NO llegarán al buzón real.');
        const testAccount = await nodemailer.createTestAccount();
        return nodemailer.createTransport({
            host: 'smtp.ethereal.email',
            port: 587,
            secure: false,
            auth: { user: testAccount.user, pass: testAccount.pass },
        });
    }

    return nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_SECURE,
        auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
    });
};

const createTransporter = async () => {
    if (!cachedTransporter) cachedTransporter = await buildTransporter();
    return cachedTransporter;
};

// Evita inyectar HTML con los datos que llegan en la petición
const esc = (v) => String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const enviar = async ({ to, subject, html }) => {
    const transporter = await createTransporter();
    const info = await transporter.sendMail({ from: FROM, to, subject, html });
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;
    console.log(`[Notification] Correo enviado a ${to} (${modo}): ${info.messageId}`);
    if (previewUrl) console.log(`[Preview URL]: ${previewUrl}`);
    return { messageId: info.messageId, previewUrl };
};

const notificarRegistro = async (req, res) => {
    const { email, nombre, rol } = req.body || {};

    if (!email || !nombre) {
        return res.status(400).json({ error: 'Faltan datos requeridos: email y nombre.' });
    }
    if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ error: 'El email no es válido.' });
    }

    try {
        const r = await enviar({
            to: email,
            subject: `¡Bienvenido a GymTrack, ${String(nombre).replace(/[\r\n]/g, ' ')}!`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
                    <h1 style="color: #ff8c42; text-align: center;">¡Bienvenido a la Familia GymTrack!</h1>
                    <p>Hola <strong>${esc(nombre)}</strong>,</p>
                    <p>Estamos emocionados de tenerte con nosotros como <strong>${esc(rol || 'miembro')}</strong>.</p>
                    ${rol === 'entrenador' ? '<p>Tu solicitud como entrenador quedó <strong>pendiente de aprobación</strong>. Te avisaremos por correo cuando el administrador la revise.</p>' : ''}
                    <p>En GymTrack, nos enfocamos en ayudarte a alcanzar tus metas fitness con la mejor tecnología.</p>
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
                    <p style="font-size: 0.9em; color: #666;">
                        Este es un correo automático. No es necesario que respondas. Si no te has registrado en nuestra app, por favor ignora este mensaje.
                    </p>
                </div>
            `,
        });
        res.json({ status: 'exito', modo, ...r });
    } catch (error) {
        console.error('[Notification Error]:', error.message);
        res.status(500).json({ error: 'Error al enviar el correo electrónico.', detalle: error.message });
    }
};

// Ruta original (usada por Laravel) y alias bajo el prefijo del API Gateway
app.post('/api/notificar-registro', notificarRegistro);
app.post('/api/notificaciones/registro', notificarRegistro);

// Invitación de un entrenador a un futuro cliente (la usa Laravel: POST /api/entrenador/invitar)
app.post('/api/notificaciones/invitacion', async (req, res) => {
    const { email, nombre, entrenador, objetivo } = req.body || {};

    if (!email || !nombre) {
        return res.status(400).json({ error: 'Faltan datos requeridos: email y nombre.' });
    }
    if (!EMAIL_RE.test(email)) {
        return res.status(400).json({ error: 'El email no es válido.' });
    }

    try {
        const r = await enviar({
            to: email,
            subject: `${String(entrenador || 'Tu entrenador').replace(/[\r\n]/g, ' ')} te invita a GymTrack`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
                    <h1 style="color: #ff8c42; text-align: center;">¡Te esperamos en GymTrack!</h1>
                    <p>Hola <strong>${esc(nombre)}</strong>,</p>
                    <p><strong>${esc(entrenador || 'Un entrenador de GymTrack')}</strong> te invita a registrarte en la plataforma para acompañar tu entrenamiento.</p>
                    ${objetivo ? `<p>Objetivo propuesto: <strong>${esc(objetivo)}</strong></p>` : ''}
                    <p>Crea tu cuenta desde la página de inicio de GymTrack con este mismo correo.</p>
                </div>
            `,
        });
        res.json({ status: 'exito', modo, ...r });
    } catch (error) {
        console.error('[Notification Error]:', error.message);
        res.status(500).json({ error: 'Error al enviar la invitación.', detalle: error.message });
    }
});

const health = (req, res) => res.json({ status: 'ok', service: 'Notification', modo, from: FROM_ADDRESS });
app.get('/health', health);
app.get('/api/notificaciones/health', health);

// Comprueba la conexión y el inicio de sesión SMTP sin enviar ningún correo
const verificar = async (req, res) => {
    try {
        const transporter = await createTransporter();
        await transporter.verify();
        res.json({ status: 'ok', modo, host: SMTP_HOST || 'smtp.ethereal.email', usuario: SMTP_USER || null, from: FROM_ADDRESS });
    } catch (error) {
        res.status(500).json({ status: 'error', modo, host: SMTP_HOST || 'smtp.ethereal.email', error: error.message });
    }
};
app.get('/verificar-smtp', verificar);
app.get('/api/notificaciones/verificar-smtp', verificar);

app.listen(PORT, async () => {
    console.log(`🚀 Microservicio de Notificaciones corriendo en http://localhost:${PORT}`);
    // Diagnóstico al arrancar: deja en el log si el SMTP acepta las credenciales
    try {
        const transporter = await createTransporter();
        await transporter.verify();
        console.log(`[Notification] SMTP listo (${modo}) en ${SMTP_HOST || 'smtp.ethereal.email'}:${SMTP_PORT} como ${SMTP_USER || 'cuenta de prueba'}`);
    } catch (error) {
        console.error(`[Notification] El SMTP NO está listo: ${error.message}`);
    }
});
