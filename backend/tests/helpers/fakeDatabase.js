import { AppDataSource } from '../../src/infrastructure/database/data-source.js';

// Reemplaza solo la conexión pg. El QueryRunner de TypeORM es el real, así las
// pruebas usan la misma forma de resultado que PostgreSQL ([filas, cantidad] en UPDATE).
export function installFakeDatabase(handler) {
  const createQueryRunner = AppDataSource.createQueryRunner.bind(AppDataSource);

  const client = {
    async query(sql, params = []) {
      const text = sql.trim();
      const rows = handler(text, params) ?? [];
      return { command: text.split(/\s+/)[0].toUpperCase(), rows, rowCount: rows.length };
    },
  };

  AppDataSource.createQueryRunner = (mode) => {
    const runner = createQueryRunner(mode);
    runner.connect = async () => client;
    return runner;
  };
  AppDataSource.isInitialized = true;
}
