const { pool } = require('../config/database');

// =====================================================
// OBTENER TODOS LOS HORARIOS
// =====================================================

const obtenerHorarios = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id_horario,
                hora_inicio,
                hora_fin,
                activo
            FROM horarios
            ORDER BY hora_inicio ASC
        `);

        res.json({
            horarios: result.rows
        });

    } catch (error) {
        console.error('Error al obtener horarios:', error);

        res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};


// =====================================================
// OBTENER HORARIO POR ID
// =====================================================

const obtenerHorarioPorId = async (req, res) => {
    try {
        const id_horario = parseInt(req.params.id);

        if (isNaN(id_horario)) {
            return res.status(400).json({
                mensaje: 'El ID del horario debe ser numérico'
            });
        }

        const result = await pool.query(`
            SELECT
                id_horario,
                hora_inicio,
                hora_fin,
                activo
            FROM horarios
            WHERE id_horario = $1
        `, [id_horario]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                mensaje: 'Horario no encontrado'
            });
        }

        res.json({
            horario: result.rows[0]
        });

    } catch (error) {
        console.error('Error al obtener horario:', error);

        res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};


// =====================================================
// CREAR HORARIO
// =====================================================

const crearHorario = async (req, res) => {
    try {
        const {
            hora_inicio,
            hora_fin,
            activo
        } = req.body;

        if (!hora_inicio) {
            return res.status(400).json({
                mensaje: 'hora_inicio es obligatorio'
            });
        }

        if (
            hora_fin &&
            hora_fin <= hora_inicio
        ) {
            return res.status(400).json({
                mensaje: 'hora_fin debe ser posterior a hora_inicio'
            });
        }

        const result = await pool.query(`
            INSERT INTO horarios (
                hora_inicio,
                hora_fin,
                activo
            )
            VALUES ($1::time, $2::time, $3)
            RETURNING *
        `, [
            hora_inicio,
            hora_fin || null,
            activo !== undefined ? activo : true
        ]);

        res.status(201).json({
            mensaje: 'Horario creado correctamente',
            horario: result.rows[0]
        });

    } catch (error) {
        console.error('Error al crear horario:', error);

        res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};


// =====================================================
// ACTUALIZAR HORARIO
// =====================================================

const actualizarHorario = async (req, res) => {
    try {
        const id_horario = parseInt(req.params.id);

        if (isNaN(id_horario)) {
            return res.status(400).json({
                mensaje: 'El ID del horario debe ser numérico'
            });
        }

        const {
            hora_inicio,
            hora_fin,
            activo
        } = req.body;

        if (!hora_inicio) {
            return res.status(400).json({
                mensaje: 'hora_inicio es obligatorio'
            });
        }

        if (
            hora_fin &&
            hora_fin <= hora_inicio
        ) {
            return res.status(400).json({
                mensaje: 'hora_fin debe ser posterior a hora_inicio'
            });
        }

        const existe = await pool.query(`
            SELECT id_horario
            FROM horarios
            WHERE id_horario = $1
        `, [id_horario]);

        if (existe.rows.length === 0) {
            return res.status(404).json({
                mensaje: 'Horario no encontrado'
            });
        }

        const result = await pool.query(`
            UPDATE horarios
            SET
                hora_inicio = $1::time,
                hora_fin = $2::time,
                activo = $3
            WHERE id_horario = $4
            RETURNING *
        `, [
            hora_inicio,
            hora_fin || null,
            activo,
            id_horario
        ]);

        res.json({
            mensaje: 'Horario actualizado correctamente',
            horario: result.rows[0]
        });

    } catch (error) {
        console.error('Error al actualizar horario:', error);

        res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};


// =====================================================
// ELIMINAR HORARIO
// =====================================================

const eliminarHorario = async (req, res) => {
    try {
        const id_horario = parseInt(req.params.id);

        if (isNaN(id_horario)) {
            return res.status(400).json({
                mensaje: 'El ID del horario debe ser numérico'
            });
        }

        const existe = await pool.query(`
            SELECT id_horario
            FROM horarios
            WHERE id_horario = $1
        `, [id_horario]);

        if (existe.rows.length === 0) {
            return res.status(404).json({
                mensaje: 'Horario no encontrado'
            });
        }

        // Verificar si existen citas relacionadas
        const citas = await pool.query(`
            SELECT COUNT(*) AS cantidad
            FROM citas
            WHERE id_horario = $1
        `, [id_horario]);

        if (parseInt(citas.rows[0].cantidad) > 0) {
            return res.status(409).json({
                mensaje: 'No se puede eliminar el horario porque tiene citas relacionadas'
            });
        }

        await pool.query(`
            DELETE FROM horarios
            WHERE id_horario = $1
        `, [id_horario]);

        res.json({
            mensaje: 'Horario eliminado correctamente'
        });

    } catch (error) {
        console.error('Error al eliminar horario:', error);

        res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};


module.exports = {
    obtenerHorarios,
    obtenerHorarioPorId,
    crearHorario,
    actualizarHorario,
    eliminarHorario
};