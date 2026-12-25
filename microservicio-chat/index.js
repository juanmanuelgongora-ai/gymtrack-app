import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*", // En producción, especificar el dominio del frontend
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3006;
// Laravel: para comprobar el token de quien se suscribe a los avisos en tiempo real
const BACKEND_URL = (process.env.BACKEND_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
// Clave compartida con Laravel para publicar avisos (POST /api/eventos solo es interno)
const EVENTOS_KEY = process.env.EVENTOS_INTERNAL_KEY || 'gymtrack-interno';

// Historial de mensajes en memoria (para persistencia simple mientras corre el servicio)
let messages = [];

io.on('connection', (socket) => {
    console.log(`[Chat] Usuario conectado: ${socket.id}`);

    // Enviar historial de mensajes al nuevo usuario
    socket.emit('chat_history', messages);

    // Unirse a una sala específica (admin, cliente, entrenador o general)
    socket.on('join_room', (data) => {
        const { room, username } = data;
        socket.join(room);
        console.log(`[Chat] ${username} se unió a la sala: ${room}`);

        // Notificar a la sala que alguien se unió
        socket.to(room).emit('user_joined', { username, room });
    });

    // Escuchar mensajes entrantes
    socket.on('send_message', (data) => {
        const { room, message, username, role, timestamp } = data;

        const newMessage = {
            id: Date.now(),
            username,
            role,
            message,
            timestamp: timestamp || new Date().toISOString(),
            room
        };

        // Guardar en historial
        messages.push(newMessage);
        if (messages.length > 100) messages.shift(); // Mantener solo los últimos 100

        // Emitir a todos en la sala (incluyendo al emisor)
        io.to(room).emit('receive_message', newMessage);
        console.log(`[Chat] [${room}] ${username}: ${message}`);
    });

    // ── Avisos en tiempo real ──
    // El panel envía su token de Laravel; si es válido, el socket entra a la sala
    // personal "usuario:<id>" y, si es administrador, también a "admins".
    socket.on('autenticar', async (data, ack) => {
        const responder = typeof ack === 'function' ? ack : () => {};
        try {
            const token = data?.token;
            if (!token) return responder({ ok: false, error: 'Falta el token' });
            const res = await fetch(`${BACKEND_URL}/api/user`, {
                headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
            });
            if (!res.ok) return responder({ ok: false, error: 'Token no válido' });
            const user = await res.json();
            socket.join(`usuario:${user.id}`);
            if (user.rol === 'admin') socket.join('admins');
            if (user.rol === 'entrenador') socket.join('entrenadores');
            console.log(`[Avisos] ${user.nombre} (${user.rol}) suscrito a avisos en tiempo real`);
            responder({ ok: true, rol: user.rol });
        } catch (err) {
            console.error('[Avisos] Error verificando token:', err.message);
            responder({ ok: false, error: 'No se pudo verificar la sesión' });
        }
    });

    socket.on('disconnect', () => {
        console.log(`[Chat] Usuario desconectado: ${socket.id}`);
    });
});

// Laravel publica aquí los avisos (pagos, solicitudes de entrenador, rutinas revisadas...)
// El gateway solo expone /socket.io, así que esta ruta no es accesible desde fuera.
app.post('/api/eventos', (req, res) => {
    if (req.get('X-Internal-Key') !== EVENTOS_KEY) {
        return res.status(401).json({ error: 'No autorizado' });
    }
    const { tipo, titulo, mensaje, datos = {}, sala = 'admins' } = req.body || {};
    if (!tipo || !titulo) {
        return res.status(422).json({ error: 'Faltan tipo o titulo' });
    }
    const aviso = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, tipo, titulo, mensaje, datos, fecha: new Date().toISOString() };
    io.to(sala).emit('notificacion', aviso);
    const receptores = io.sockets.adapter.rooms.get(sala)?.size || 0;
    console.log(`[Avisos] ${tipo} -> ${sala} (${receptores} conectados)`);
    res.json({ ok: true, receptores });
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'Chat Real-Time', connected: io.engine.clientsCount });
});

httpServer.listen(PORT, () => {
    console.log(`Microservicio de Chat corriendo en http://localhost:${PORT}`);
});
