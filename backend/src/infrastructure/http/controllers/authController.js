import crypto from 'node:crypto';
import { ILike } from 'typeorm';
import { AppDataSource } from '../../database/data-source.js';
import { Usuario } from '../../database/entities/User.js';
import { signToken } from '../middlewares/authMiddleware.js';
import { comparePassword, hashPassword } from '../utils/passwordService.js';

const INVALID_CREDENTIALS = 'Correo o contraseña incorrectos.';

// Se compara contra este hash cuando el correo no existe, para que el tiempo
// de respuesta no revele qué correos están registrados.
const dummyHash = hashPassword(crypto.randomUUID());

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'El correo y la contraseña son obligatorios.' });
    }

    const cleanEmail = email.trim();
    const usuarioRepo = AppDataSource.getRepository(Usuario);
    const usuario = await usuarioRepo.findOne({
      where: { email: ILike(cleanEmail) },
    });

    const isMatch = await comparePassword(
      password.trim(),
      usuario?.password || (await dummyHash)
    );
    if (!usuario?.password || !isMatch) {
      return res.status(401).json({ error: INVALID_CREDENTIALS });
    }

    if (usuario.status === false) {
      return res.status(403).json({ error: 'Cuenta inactiva. Contacte al administrador.' });
    }

    usuario.lastLogin = new Date();
    await usuarioRepo.save(usuario);

    const token = signToken({
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      role: usuario.role,
    });

    return res.status(200).json({
      message: 'Inicio de sesión exitoso',
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        role: usuario.role,
      },
    });
  } catch (error) {
    console.error('Error in login:', error);
    return res.status(500).json({ error: 'Error interno del servidor. Intenta de nuevo más tarde.' });
  }
}
