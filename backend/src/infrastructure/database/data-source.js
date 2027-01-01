import 'reflect-metadata';
import { DataSource } from 'typeorm';
import dotenv from 'dotenv';
import { Usuario } from './entities/User.js';
import { Cliente } from './entities/Client.js';
import { Appointment } from './entities/Appointment.js';
import { AppointmentParticipant } from './entities/AppointmentParticipant.js';
import { Reminder } from './entities/Reminder.js';
import { SyncLog } from './entities/SyncLog.js';
import { AuditLog } from './entities/AuditLog.js';
import { PendingTask } from './entities/PendingTask.js';
import { InitialSchema1732640000000 } from './migrations/1732640000000-InitialSchema.js';
import { AppointmentLifecycle1765980000000 } from './migrations/1765980000000-AppointmentLifecycle.js';
import { AddAppointmentLifecycleColumns1734450000000 } from './migrations/1734450000000-AddAppointmentLifecycleColumns.js';
import { AppointmentNoOverlap1766000000000 } from './migrations/1766000000000-AppointmentNoOverlap.js';

dotenv.config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl: true,
  synchronize: false,
  logging: false,
  entities: [
    Usuario,
    Cliente,
    Appointment,
    AppointmentParticipant,
    Reminder,
    SyncLog,
    AuditLog,
    PendingTask,
  ],
  migrations: [InitialSchema1732640000000, AppointmentLifecycle1765980000000, AddAppointmentLifecycleColumns1734450000000, AppointmentNoOverlap1766000000000],
});
