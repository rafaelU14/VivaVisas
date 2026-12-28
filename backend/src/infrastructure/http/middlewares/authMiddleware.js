import crypto from 'node:crypto';
import { AppDataSource } from '../../database/data-source.js';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('Falta JWT_SECRET. Agrégalo a tu archivo .env.');
  }
  return secret;
}

export function assertJwtSecret() {
  getJwtSecret();
}

export function signToken(payload, expiresInSeconds = 86400) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = Buffer.from(
    JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${fullPayload}`)
    .digest('base64url');
  return `${header}.${fullPayload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;

  let headerData;
  try {
    headerData = JSON.parse(Buffer.from(header, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }
  if (headerData?.alg !== 'HS256') return null;

  const expectedSignature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');

  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSignature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    const now = Math.floor(Date.now() / 1000);
    if (!decoded.exp || decoded.exp < now) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function verifyAuthToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Acceso no autorizado: Token de autenticación requerido en formato Bearer.',
    });
  }

  const decoded = verifyToken(authHeader.split(' ')[1]);
  if (!decoded) {
    return res.status(401).json({
      error: 'Token inválido o expirado.',
    });
  }

  try {
    const rows = await AppDataSource.query(
      'SELECT role, status FROM usuarios WHERE id = $1',
      [decoded.id]
    );
    const usuario = rows[0];

    if (!usuario || usuario.status === false) {
      return res.status(403).json({
        error: 'Cuenta inactiva o inexistente. Contacte al administrador.',
      });
    }

    req.user = { ...decoded, role: usuario.role };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({
        error: 'Acceso denegado: Usuario sin rol asignado en el token',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Acceso denegado: Se requiere uno de los siguientes roles: ${allowedRoles.join(', ')}.`,
      });
    }

    return next();
  };
}