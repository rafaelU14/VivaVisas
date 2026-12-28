import './helpers/testEnv.js';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import app from '../src/infrastructure/http/app.js';
import { AppDataSource } from '../src/infrastructure/database/data-source.js';
import { startTestServer } from './helpers/testServer.js';

const PASSWORD = 'clave-correcta';
let server;

// El límite de la ruta es de 5 intentos por IP: este archivo hace exactamente 5.
const login = (email, password) =>
  server.request('POST', '/api/auth/login', { body: { email, password } });

beforeAll(async () => {
  const password = await bcrypt.hash(PASSWORD, 10);
  const users = {
    'activa@ejemplo.com': { id: 1, nombre: 'Ana', email: 'activa@ejemplo.com', role: 'ADMIN', status: true, password },
    'inactiva@ejemplo.com': { id: 2, nombre: 'Eva', email: 'inactiva@ejemplo.com', role: 'ADVISOR', status: false, password },
  };
  vi.spyOn(AppDataSource, 'getRepository').mockReturnValue({
    findOne: async ({ where }) => users[where.email.value] ?? null,
    save: async (user) => user,
  });
  server = await startTestServer(app);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await server.close();
});

describe('Inicio de sesión', () => {
  it('no revela si el correo existe o si la cuenta está inactiva', async () => {
    const compare = vi.spyOn(bcrypt, 'compare');

    const unknown = await login('nadie@ejemplo.com', 'incorrecta');
    expect(compare).toHaveBeenCalledTimes(1);

    const wrongPassword = await login('activa@ejemplo.com', 'incorrecta');
    const inactive = await login('inactiva@ejemplo.com', 'incorrecta');

    expect(unknown.status).toBe(401);
    expect(wrongPassword).toEqual(unknown);
    expect(inactive).toEqual(unknown);
  });

  it('informa la cuenta inactiva solo con la contraseña correcta', async () => {
    const res = await login('inactiva@ejemplo.com', PASSWORD);
    expect(res.status).toBe(403);
    expect(res.body.token).toBeUndefined();
  });

  it('entrega un token con credenciales correctas', async () => {
    const res = await login('activa@ejemplo.com', PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.usuario).not.toHaveProperty('password');
  });
});
