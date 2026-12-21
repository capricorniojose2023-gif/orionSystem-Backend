const { pool } = require('../config/database');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// ==========================================
// LOGIN
// ==========================================
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                mensaje: 'El correo y la contraseña son obligatorios'
            });
        }

        const result = await pool.query(
            `
                SELECT
                    u.id_usuario,
                    u.id_rol,
                    u.nombre_completo,
                    u.email,
                    u.password_hash,
                    u.telefono,
                    u.activo,
                    u.acepta_terminos,
                    r.nombre AS rol
                FROM usuarios u
                INNER JOIN roles r
                    ON u.id_rol = r.id_rol
                WHERE LOWER(u.email) = LOWER($1)
            `,
            [email.trim()]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos'
            });
        }

        const usuario = result.rows[0];

        if (!usuario.activo) {
            return res.status(403).json({
                mensaje: 'El usuario se encuentra inactivo'
            });
        }

        const passwordValida = await bcrypt.compare(
            password,
            usuario.password_hash || ''
        );

        if (!passwordValida) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos'
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                mensaje: 'Falta configurar JWT_SECRET en el servidor'
            });
        }

        const token = jwt.sign(
            {
                id_usuario: usuario.id_usuario,
                id_rol: usuario.id_rol,
                email: usuario.email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '8h'
            }
        );

        await pool.query(
            `
                UPDATE usuarios
                SET ultimo_acceso = NOW()
                WHERE id_usuario = $1
            `,
            [usuario.id_usuario]
        );

        return res.json({
            mensaje: 'Inicio de sesión correcto',
            token,
            usuario: {
                id_usuario: usuario.id_usuario,
                id_rol: usuario.id_rol,
                rol: usuario.rol,
                nombre_completo: usuario.nombre_completo,
                email: usuario.email,
                telefono: usuario.telefono
            }
        });
    } catch (error) {
        console.error('Error en login:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// ==========================================
// REGISTRAR USUARIO
// ==========================================
const registrarUsuario = async (req, res) => {
    try {
        const { nombre, email, password, acepta_terminos } = req.body;

        if (!nombre || !email || !password) {
            return res.status(400).json({
                mensaje: 'Todos los campos obligatorios deben ser completados'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const usuarioExistente = await pool.query(
            'SELECT id_usuario FROM usuarios WHERE LOWER(email) = $1',
            [emailNormalizado]
        );

        if (usuarioExistente.rows.length > 0) {
            return res.status(409).json({
                mensaje: 'El correo electrónico ya se encuentra registrado'
            });
        }

        const saltRounds = 10;
        const password_hash = await bcrypt.hash(password, saltRounds);

        const id_rol = 2;
        const activo = true;
        const aceptaTerminosValor = acepta_terminos !== undefined ? Boolean(acepta_terminos) : true;

        const insertResult = await pool.query(
            `
                INSERT INTO usuarios (
                    id_rol,
                    nombre_completo,
                    email,
                    password_hash,
                    activo,
                    acepta_terminos,
                    fecha_registro
                )
                VALUES ($1, $2, $3, $4, $5, $6, NOW())
                RETURNING id_usuario, id_rol, nombre_completo, email, activo, acepta_terminos
            `,
            [
                id_rol,
                nombre.trim(),
                emailNormalizado,
                password_hash,
                activo,
                aceptaTerminosValor
            ]
        );

        return res.status(201).json({
            mensaje: 'Usuario registrado correctamente',
            usuario: insertResult.rows[0]
        });
    } catch (error) {
        console.error('Error en registro:', error);
        if (error.code === '23505') {
            return res.status(409).json({
                mensaje: 'El correo electrónico ya se encuentra registrado'
            });
        }
        return res.status(500).json({
            mensaje: 'Error interno del servidor',
            error: error.message
        });
    }
};

// ==========================================
// GOOGLE LOGIN
// ==========================================
const googleLogin = async (req, res) => {
    try {
        const { token } = req.body;

        if (!token) {
            return res.status(400).json({ mensaje: 'Token de Google no proporcionado' });
        }

        const googleResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!googleResponse.ok) {
            return res.status(401).json({ mensaje: 'Token de Google inválido o expirado' });
        }

        const googleUser = await googleResponse.json();
        const email = googleUser.email ? googleUser.email.trim().toLowerCase() : null;
        const name = googleUser.name;

        if (!email) {
            return res.status(400).json({ mensaje: 'No se pudo obtener el correo de Google' });
        }

        let result = await pool.query(
            `
                SELECT
                    u.id_usuario,
                    u.id_rol,
                    u.nombre_completo,
                    u.email,
                    u.telefono,
                    u.activo,
                    r.nombre AS rol
                FROM usuarios u
                INNER JOIN roles r ON u.id_rol = r.id_rol
                WHERE LOWER(u.email) = $1
            `,
            [email]
        );

        if (result.rows.length === 0) {
            const id_rol = 2; // Rol CLIENTE por defecto
            const password_hash = ''; // Sin contraseña local
            const activo = true;
            const acepta_terminos = true;

            await pool.query(
                `
                    INSERT INTO usuarios (
                        id_rol,
                        nombre_completo,
                        email,
                        password_hash,
                        activo,
                        acepta_terminos,
                        fecha_registro
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, NOW())
                `,
                [id_rol, name || 'Usuario Google', email, password_hash, activo, acepta_terminos]
            );

            result = await pool.query(
                `
                    SELECT
                        u.id_usuario,
                        u.id_rol,
                        u.nombre_completo,
                        u.email,
                        u.telefono,
                        u.activo,
                        r.nombre AS rol
                    FROM usuarios u
                    INNER JOIN roles r ON u.id_rol = r.id_rol
                    WHERE LOWER(u.email) = $1
                `,
                [email]
            );
        }

        const usuario = result.rows[0];

        if (!usuario.activo) {
            return res.status(403).json({ mensaje: 'El usuario se encuentra inactivo' });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                mensaje: 'Falta configurar JWT_SECRET en el servidor'
            });
        }

        const jwtToken = jwt.sign(
            {
                id_usuario: usuario.id_usuario,
                id_rol: usuario.id_rol,
                email: usuario.email
            },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        await pool.query(
            `
                UPDATE usuarios
                SET ultimo_acceso = NOW()
                WHERE id_usuario = $1
            `,
            [usuario.id_usuario]
        );

        return res.json({
            mensaje: 'Inicio de sesión con Google exitoso',
            token: jwtToken,
            usuario: {
                id_usuario: usuario.id_usuario,
                id_rol: usuario.id_rol,
                rol: usuario.rol,
                nombre_completo: usuario.nombre_completo,
                email: usuario.email,
                telefono: usuario.telefono
            }
        });
    } catch (error) {
        console.error('Error en googleLogin:', error);
        return res.status(500).json({
            mensaje: 'Error interno del servidor al procesar Google login',
            error: error.message
        });
    }
};

module.exports = {
    login,
    registrarUsuario,
    googleLogin
};