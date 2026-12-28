export class AppointmentNoOverlap1766000000000 {
  name = 'AppointmentNoOverlap1766000000000';

  async up(queryRunner) {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);

    const overlaps = await queryRunner.query(`
      SELECT a.id AS "primeraId", b.id AS "segundaId"
      FROM citas a
      JOIN citas b
        ON a.asesor_id = b.asesor_id
       AND a.id < b.id
       AND a.estado IN ('PROGRAMADA', 'REPROGRAMADA')
       AND b.estado IN ('PROGRAMADA', 'REPROGRAMADA')
       AND tstzrange(a.fecha_inicio, a.fecha_fin) && tstzrange(b.fecha_inicio, b.fecha_fin)
    `);

    if (overlaps.length > 0) {
      const pares = overlaps.map((r) => `${r.primeraId}-${r.segundaId}`).join(', ');
      throw new Error(
        `No se puede crear la restricción: hay citas activas solapadas (${pares}). Corrígelas antes de migrar.`
      );
    }

    await queryRunner.query(`
      ALTER TABLE "citas"
      ADD CONSTRAINT "EXCL_CITA_ASESOR_SIN_SOLAPE"
      EXCLUDE USING gist (
        "asesor_id" WITH =,
        tstzrange("fecha_inicio", "fecha_fin") WITH &&
      )
      WHERE ("estado" IN ('PROGRAMADA', 'REPROGRAMADA'))
    `);
  }

  async down(queryRunner) {
    await queryRunner.query(
      `ALTER TABLE "citas" DROP CONSTRAINT IF EXISTS "EXCL_CITA_ASESOR_SIN_SOLAPE"`
    );
  }
}