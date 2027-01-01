export class AppointmentLifecycle1765980000000 {
  name = 'AppointmentLifecycle1765980000000';

  async up(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE "citas"
      ADD COLUMN IF NOT EXISTS "reprogramaciones" integer NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      ALTER TABLE "citas"
      ADD COLUMN IF NOT EXISTS "motivo_cambio" character varying(500)
    `);
  }

  async down(queryRunner) {
    await queryRunner.query(`ALTER TABLE "citas" DROP COLUMN IF EXISTS "motivo_cambio"`);
    await queryRunner.query(`ALTER TABLE "citas" DROP COLUMN IF EXISTS "reprogramaciones"`);
  }
}