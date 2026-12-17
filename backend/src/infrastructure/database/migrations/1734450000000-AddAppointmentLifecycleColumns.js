export class AddAppointmentLifecycleColumns1734450000000 {
  name = 'AddAppointmentLifecycleColumns1734450000000';

  async up(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE "citas"
      ADD COLUMN IF NOT EXISTS "reprogramaciones" integer NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "motivo_cambio" text
    `);
  }

  async down(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE "citas"
      DROP COLUMN IF EXISTS "motivo_cambio",
      DROP COLUMN IF EXISTS "reprogramaciones"
    `);
  }
}