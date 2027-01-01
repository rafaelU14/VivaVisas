import 'dotenv/config';
import { ILike } from 'typeorm';
import app from './infrastructure/http/app.js';
import { AppDataSource } from './infrastructure/database/data-source.js';
import { Usuario } from './infrastructure/database/entities/User.js';
import { hashPassword } from './infrastructure/http/utils/passwordService.js';
import { assertJwtSecret } from './infrastructure/http/middlewares/authMiddleware.js';

const PORT = process.env.PORT || 4000;

async function ensureInitialAdmin() {
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return;

  const usuarioRepo = AppDataSource.getRepository(Usuario);
  const exists = await usuarioRepo.findOne({ where: { email: ILike(adminEmail) } });

  if (exists) {
    console.log('El administrador inicial ya existe. No se realizaron cambios.');
    return;
  }

  if (!process.env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_PASSWORD es obligatorio para crear el administrador inicial.');
  }

  const adminUser = usuarioRepo.create({
    nombre: process.env.ADMIN_NAME || 'Admin',
    email: adminEmail,
    password: await hashPassword(process.env.ADMIN_PASSWORD),
    role: 'ADMIN',
    status: true,
  });

  await usuarioRepo.save(adminUser);
  console.log('Administrador inicial creado desde las variables de entorno.');
}

async function start() {
  try {
    assertJwtSecret();

    await AppDataSource.initialize();
    console.log('Conexión a la base de datos exitosa con TypeORM');

    await ensureInitialAdmin();
  } catch (error) {
    console.error('Error al iniciar el backend:', error.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Servidor backend corriendo en http://localhost:${PORT}`);
  });
}

start();