const { pool } = require('../config/database');

// =====================================================
// GET - OBTENER TODOS LOS PRODUCTOS
// =====================================================
const obtenerProductos = async (req, res) => {
    try {
        const resultado = await pool.query(`
            SELECT
                p.id_producto,
                p.id_categoria,
                c.nombre AS categoria,
                p.nombre,
                p.descripcion,
                p.precio,
                p.stock,
                p.imagen,
                p.marca,
                p.modelo,
                p.activo,
                p.fecha_registro,
                p.fecha_actualizacion
            FROM productos p
            INNER JOIN categorias c
                ON p.id_categoria = c.id_categoria
            ORDER BY p.id_producto DESC
        `);

        res.json({
            ok: true,
            cantidad: resultado.rows.length,
            datos: resultado.rows
        });

    } catch (error) {
        console.error('Error al obtener productos:', error);

        res.status(500).json({
            ok: false,
            mensaje: 'Error al obtener los productos',
            error: error.message
        });
    }
};


// =====================================================
// GET - OBTENER PRODUCTO POR ID
// =====================================================
const obtenerProducto = async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await pool.query(`
            SELECT
                p.id_producto,
                p.id_categoria,
                c.nombre AS categoria,
                p.nombre,
                p.descripcion,
                p.precio,
                p.stock,
                p.imagen,
                p.marca,
                p.modelo,
                p.activo,
                p.fecha_registro,
                p.fecha_actualizacion
            FROM productos p
            INNER JOIN categorias c
                ON p.id_categoria = c.id_categoria
            WHERE p.id_producto = $1
        `, [id]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                mensaje: 'Producto no encontrado'
            });
        }

        res.json({
            ok: true,
            datos: resultado.rows[0]
        });

    } catch (error) {
        console.error('Error al obtener producto:', error);

        res.status(500).json({
            ok: false,
            mensaje: 'Error al obtener el producto',
            error: error.message
        });
    }
};


// =====================================================
// POST - CREAR PRODUCTO
// =====================================================
const crearProducto = async (req, res) => {
    try {
        const {
            id_categoria,
            nombre,
            descripcion,
            precio,
            stock,
            imagen,
            marca,
            modelo
        } = req.body;

        // VALIDACIONES
        if (
            id_categoria === undefined ||
            !nombre ||
            precio === undefined
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: 'id_categoria, nombre y precio son obligatorios'
            });
        }

        // Verificar que la categoría exista
        const categoria = await pool.query(`
            SELECT id_categoria
            FROM categorias
            WHERE id_categoria = $1
        `, [id_categoria]);

        if (categoria.rows.length === 0) {
            return res.status(400).json({
                ok: false,
                mensaje: 'La categoría indicada no existe'
            });
        }

        const resultado = await pool.query(`
            INSERT INTO productos
            (
                id_categoria,
                nombre,
                descripcion,
                precio,
                stock,
                imagen,
                marca,
                modelo
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `, [
            id_categoria,
            nombre,
            descripcion || null,
            precio,
            stock ?? 0,
            imagen || null,
            marca || null,
            modelo || null
        ]);

        res.status(201).json({
            ok: true,
            mensaje: 'Producto creado correctamente',
            datos: resultado.rows[0]
        });

    } catch (error) {
        console.error('Error al crear producto:', error);

        res.status(500).json({
            ok: false,
            mensaje: 'Error al crear el producto',
            error: error.message
        });
    }
};


// =====================================================
// PUT - ACTUALIZAR PRODUCTO
// =====================================================
const actualizarProducto = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            id_categoria,
            nombre,
            descripcion,
            precio,
            stock,
            imagen,
            marca,
            modelo,
            activo
        } = req.body;

        if (
            id_categoria === undefined ||
            !nombre ||
            precio === undefined
        ) {
            return res.status(400).json({
                ok: false,
                mensaje: 'id_categoria, nombre y precio son obligatorios'
            });
        }

        // Verificar categoría
        const categoria = await pool.query(`
            SELECT id_categoria
            FROM categorias
            WHERE id_categoria = $1
        `, [id_categoria]);

        if (categoria.rows.length === 0) {
            return res.status(400).json({
                ok: false,
                mensaje: 'La categoría indicada no existe'
            });
        }

        const resultado = await pool.query(`
            UPDATE productos
            SET
                id_categoria = $1,
                nombre = $2,
                descripcion = $3,
                precio = $4,
                stock = $5,
                imagen = $6,
                marca = $7,
                modelo = $8,
                activo = $9,
                fecha_actualizacion = NOW()
            WHERE id_producto = $10
            RETURNING *
        `, [
            id_categoria,
            nombre,
            descripcion || null,
            precio,
            stock ?? 0,
            imagen || null,
            marca || null,
            modelo || null,
            activo ?? true,
            id
        ]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                mensaje: 'Producto no encontrado'
            });
        }

        res.json({
            ok: true,
            mensaje: 'Producto actualizado correctamente',
            datos: resultado.rows[0]
        });

    } catch (error) {
        console.error('Error al actualizar producto:', error);

        res.status(500).json({
            ok: false,
            mensaje: 'Error al actualizar el producto',
            error: error.message
        });
    }
};


// =====================================================
// DELETE - ELIMINAR PRODUCTO
// =====================================================
const eliminarProducto = async (req, res) => {
    try {
        const { id } = req.params;

        const resultado = await pool.query(`
            DELETE FROM productos
            WHERE id_producto = $1
            RETURNING *
        `, [id]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                ok: false,
                mensaje: 'Producto no encontrado'
            });
        }

        res.json({
            ok: true,
            mensaje: 'Producto eliminado correctamente',
            datos: resultado.rows[0]
        });

    } catch (error) {
        console.error('Error al eliminar producto:', error);

        res.status(500).json({
            ok: false,
            mensaje: 'Error al eliminar el producto',
            error: error.message
        });
    }
};


// =====================================================
// EXPORTAR FUNCIONES
// =====================================================
module.exports = {
    obtenerProductos,
    obtenerProducto,
    crearProducto,
    actualizarProducto,
    eliminarProducto
};