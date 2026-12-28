// Se importa antes que la app: dotenv no sobrescribe variables ya definidas,
// así las pruebas nunca usan la base de datos ni el secreto reales.
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/test';
process.env.JWT_SECRET = 'test-only-secret';
