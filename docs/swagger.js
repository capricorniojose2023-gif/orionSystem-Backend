const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.0',

        info: {
            title: 'ORION SYSTEM API',
            version: '1.0.0',
            description:
                'Documentación de la API del sistema ORION SYSTEM CORPORATION'
        },

        servers: [
            {
                url: 'https://orionsystem-backend.onrender.com',
                description: 'Servidor producción (Render)'
            },
            {
                url: 'http://localhost:3000',
                description: 'Servidor local'
            }
        ],

        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                }
            }
        }
    },

    apis: [path.join(__dirname, '../routes/*.routes.js')]
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;