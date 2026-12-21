const { pool } = require('../config/database');

// =====================================================
// CREAR CITA
// =====================================================

const crearCita = async (req, res) => {
    try {
        const id_usuario = req.usuario.id_usuario;

        const {
            id_servicio,
            id_horario,
            fecha,
            tipo_equipo,
            modelo,
            detalle_servicio,
            nombre_contacto,
            telefono,
            email
        } = req.body;

        if (
            !id_servicio ||
            !id_horario ||
            !fecha ||
            !tipo_equipo ||
            !nombre_contacto ||
            !telefono
        ) {
            return res.status(400).json({
                mensaje:
                    'id_servicio, id_horario, fecha, tipo_equipo, nombre_contacto y telefono son obligatorios'
            });
        }

        const fechaResult = await pool.query(
            `
                SELECT
                    $1::date AS fecha,
                    CURRENT_DATE AS fecha_actual
            `,
            [fecha]
        );

        const { fecha: fechaSeleccionada, fecha_actual: fechaActual } = fechaResult.rows[0];

        if (fechaSeleccionada < fechaActual) {
            return res.status(400).json({
                mensaje: 'No se puede reservar una fecha anterior a la fecha actual'
            });
        }

        const servicioResult = await pool.query(
            `
                SELECT id_servicio, nombre, activo
                FROM servicios
                WHERE id_servicio = $1
            `,
            [id_servicio]
        );

        if (servicioResult.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Servicio no encontrado' });
        }

        if (!servicioResult.rows[0].activo) {
            return res.status(400).json({
                mensaje: 'El servicio seleccionado no está disponible'
            });
        }

        const horarioResult = await pool.query(
            `
                SELECT id_horario, hora_inicio, hora_fin, activo
                FROM horarios
                WHERE id_horario = $1
            `,
            [id_horario]
        );

        if (horarioResult.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Horario no encontrado' });
        }

        if (!horarioResult.rows[0].activo) {
            return res.status(400).json({
                mensaje: 'El horario seleccionado no está disponible'
            });
        }

        const citaExistente = await pool.query(
            `
                SELECT id_cita, estado
                FROM citas
                WHERE id_horario = $1
                  AND fecha = $2::date
                  AND estado <> 'CANCELADA'
                LIMIT 1
            `,
            [id_horario, fecha]
        );

        if (citaExistente.rows.length > 0) {
            return res.status(409).json({
                mensaje: 'El horario seleccionado ya está reservado para esa fecha'
            });
        }

        const result = await pool.query(
            `
                INSERT INTO citas (
                    id_usuario,
                    id_servicio,
                    id_horario,
                    fecha,
                    tipo_equipo,
                    modelo,
                    detalle_servicio,
                    nombre_contacto,
                    telefono,
                    email
                )
                VALUES ($1, $2, $3, $4::date, $5, $6, $7, $8, $9, $10)
                RETURNING *
            `,
            [
                id_usuario,
                id_servicio,
                id_horario,
                fecha,
                tipo_equipo,
                modelo || null,
                detalle_servicio || null,
                nombre_contacto,
                telefono,
                email || null
            ]
        );

        return res.status(201).json({
            mensaje: 'Cita registrada correctamente',
            cita: result.rows[0]
        });
    } catch (error) {
        console.error('Error al crear cita:', error);
        if (error.code === '23505') {
            return res.status(409).json({
                mensaje: 'El horario seleccionado ya está reservado para esa fecha'
            });
        }
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// =====================================================
// OBTENER MIS CITAS
// =====================================================

const obtenerMisCitas = async (req, res) => {
    try {
        const id_usuario = req.usuario.id_usuario;

        const result = await pool.query(
            `
                SELECT
                    c.id_cita,
                    c.id_servicio,
                    s.nombre AS servicio,
                    c.id_horario,
                    h.hora_inicio,
                    h.hora_fin,
                    c.fecha,
                    c.tipo_equipo,
                    c.modelo,
                    c.detalle_servicio,
                    c.nombre_contacto,
                    c.telefono,
                    c.email,
                    c.estado,
                    c.observaciones,
                    c.fecha_registro
                FROM citas c
                LEFT JOIN servicios s ON c.id_servicio = s.id_servicio
                INNER JOIN horarios h ON c.id_horario = h.id_horario
                WHERE c.id_usuario = $1
                ORDER BY c.fecha DESC, h.hora_inicio ASC
            `,
            [id_usuario]
        );

        return res.json({ citas: result.rows });
    } catch (error) {
        console.error('Error al obtener mis citas:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// =====================================================
// OBTENER TODAS LAS CITAS - ADMIN
// =====================================================

const obtenerTodasLasCitas = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                c.id_cita,
                c.id_usuario,
                u.nombre_completo AS usuario,
                c.id_servicio,
                s.nombre AS servicio,
                c.id_horario,
                h.hora_inicio,
                h.hora_fin,
                c.fecha,
                c.tipo_equipo,
                c.modelo,
                c.detalle_servicio,
                c.nombre_contacto,
                c.telefono,
                c.email,
                c.estado,
                c.observaciones,
                c.fecha_registro
            FROM citas c
            LEFT JOIN usuarios u ON c.id_usuario = u.id_usuario
            LEFT JOIN servicios s ON c.id_servicio = s.id_servicio
            INNER JOIN horarios h ON c.id_horario = h.id_horario
            ORDER BY c.fecha DESC, h.hora_inicio ASC
        `);

        return res.json({ citas: result.rows });
    } catch (error) {
        console.error('Error al obtener todas las citas:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// =====================================================
// OBTENER CITA POR ID
// =====================================================

const obtenerCitaPorId = async (req, res) => {
    try {
        const id_usuario = req.usuario.id_usuario;
        const id_cita = Number.parseInt(req.params.id, 10);

        if (Number.isNaN(id_cita)) {
            return res.status(400).json({
                mensaje: 'El ID de la cita debe ser numérico'
            });
        }

        const result = await pool.query(
            `
                SELECT
                    c.id_cita,
                    c.id_usuario,
                    c.id_servicio,
                    s.nombre AS servicio,
                    c.id_horario,
                    h.hora_inicio,
                    h.hora_fin,
                    c.fecha,
                    c.tipo_equipo,
                    c.modelo,
                    c.detalle_servicio,
                    c.nombre_contacto,
                    c.telefono,
                    c.email,
                    c.estado,
                    c.observaciones,
                    c.fecha_registro
                FROM citas c
                LEFT JOIN servicios s ON c.id_servicio = s.id_servicio
                INNER JOIN horarios h ON c.id_horario = h.id_horario
                WHERE c.id_cita = $1
                  AND c.id_usuario = $2
            `,
            [id_cita, id_usuario]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Cita no encontrada' });
        }

        return res.json({ cita: result.rows[0] });
    } catch (error) {
        console.error('Error al obtener cita:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// =====================================================
// ACTUALIZAR CITA
// =====================================================

const actualizarCita = async (req, res) => {
    try {
        const id_usuario = req.usuario.id_usuario;
        const id_rol = req.usuario.id_rol;
        const id_cita = Number.parseInt(req.params.id, 10);

        if (Number.isNaN(id_cita)) {
            return res.status(400).json({
                mensaje: 'El ID de la cita debe ser numérico'
            });
        }

        const {
            id_servicio,
            id_horario,
            fecha,
            tipo_equipo,
            modelo,
            detalle_servicio,
            nombre_contacto,
            telefono,
            email,
            estado,
            observaciones
        } = req.body;

        if (
            !id_servicio ||
            !id_horario ||
            !fecha ||
            !tipo_equipo ||
            !nombre_contacto ||
            !telefono
        ) {
            return res.status(400).json({
                mensaje:
                    'id_servicio, id_horario, fecha, tipo_equipo, nombre_contacto y telefono son obligatorios'
            });
        }

        const citaActual = await pool.query(
            'SELECT id_cita, id_usuario FROM citas WHERE id_cita = $1',
            [id_cita]
        );

        if (citaActual.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Cita no encontrada' });
        }

        if (id_rol !== 1 && citaActual.rows[0].id_usuario !== id_usuario) {
            return res.status(403).json({
                mensaje: 'No tienes permiso para modificar esta cita'
            });
        }

        const fechaResult = await pool.query(
            `
                SELECT
                    $1::date AS fecha,
                    CURRENT_DATE AS fecha_actual
            `,
            [fecha]
        );

        if (fechaResult.rows[0].fecha < fechaResult.rows[0].fecha_actual) {
            return res.status(400).json({
                mensaje: 'No se puede utilizar una fecha anterior a la fecha actual'
            });
        }

        const servicioResult = await pool.query(
            'SELECT id_servicio, activo FROM servicios WHERE id_servicio = $1',
            [id_servicio]
        );

        if (servicioResult.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Servicio no encontrado' });
        }

        if (!servicioResult.rows[0].activo) {
            return res.status(400).json({
                mensaje: 'El servicio seleccionado no está disponible'
            });
        }

        const horarioResult = await pool.query(
            'SELECT id_horario, activo FROM horarios WHERE id_horario = $1',
            [id_horario]
        );

        if (horarioResult.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Horario no encontrado' });
        }

        if (!horarioResult.rows[0].activo) {
            return res.status(400).json({
                mensaje: 'El horario seleccionado no está disponible'
            });
        }

        const citaExistente = await pool.query(
            `
                SELECT id_cita
                FROM citas
                WHERE id_horario = $1
                  AND fecha = $2::date
                  AND id_cita <> $3
                  AND estado <> 'CANCELADA'
                LIMIT 1
            `,
            [id_horario, fecha, id_cita]
        );

        if (citaExistente.rows.length > 0) {
            return res.status(409).json({
                mensaje: 'El horario seleccionado ya está reservado para esa fecha'
            });
        }

        const nuevoEstado = id_rol !== 1 ? 'PENDIENTE' : (estado || 'PENDIENTE');

        const result = await pool.query(
            `
                UPDATE citas
                SET
                    id_servicio = $1,
                    id_horario = $2,
                    fecha = $3::date,
                    tipo_equipo = $4,
                    modelo = $5,
                    detalle_servicio = $6,
                    nombre_contacto = $7,
                    telefono = $8,
                    email = $9,
                    estado = $10,
                    observaciones = $11
                WHERE id_cita = $12
                RETURNING *
            `,
            [
                id_servicio,
                id_horario,
                fecha,
                tipo_equipo,
                modelo || null,
                detalle_servicio || null,
                nombre_contacto,
                telefono,
                email || null,
                nuevoEstado,
                observaciones || null,
                id_cita
            ]
        );

        return res.json({
            mensaje: 'Cita actualizada correctamente',
            cita: result.rows[0]
        });
    } catch (error) {
        console.error('Error al actualizar cita:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// =====================================================
// ELIMINAR / CANCELAR CITA
// =====================================================

const eliminarCita = async (req, res) => {
    try {
        const id_usuario = req.usuario.id_usuario;
        const id_rol = req.usuario.id_rol;
        const id_cita = Number.parseInt(req.params.id, 10);

        if (Number.isNaN(id_cita)) {
            return res.status(400).json({
                mensaje: 'El ID de la cita debe ser numérico'
            });
        }

        const citaResult = await pool.query(
            'SELECT id_cita, id_usuario, estado FROM citas WHERE id_cita = $1',
            [id_cita]
        );

        if (citaResult.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Cita no encontrada' });
        }

        if (id_rol !== 1 && citaResult.rows[0].id_usuario !== id_usuario) {
            return res.status(403).json({
                mensaje: 'No tienes permiso para cancelar esta cita'
            });
        }

        await pool.query(
            "UPDATE citas SET estado = 'CANCELADA' WHERE id_cita = $1",
            [id_cita]
        );

        return res.json({ mensaje: 'Cita cancelada correctamente' });
    } catch (error) {
        console.error('Error al cancelar cita:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

module.exports = {
    crearCita,
    obtenerMisCitas,
    obtenerTodasLasCitas,
    obtenerCitaPorId,
    actualizarCita,
    eliminarCita
};