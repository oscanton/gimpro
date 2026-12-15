import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { clearDatabaseForTests, listSessions, listTrainingEvents, saveSession, saveTrainingEvent } from "../../src/storage/db.js";
import { createLocalBackup, importLocalBackup } from "../../src/storage/backup.js";
import { getLocalProfile } from "../../src/storage/profileContext.js";

describe("copia personal local", () => {
  beforeEach(async () => { await clearDatabaseForTests(); });

  it("conserva UUID y no duplica datos al importar dos veces", async () => {
    await saveSession({ id: "s1", status: "completed", started_at: "2026-11-15T10:00:00Z" });
    await saveTrainingEvent({ id: "e1", session_id: "s1", exercise_id: "x", completed_duration_seconds: 25 });
    const backup = await createLocalBackup();
    expect(backup.sessions[0].local_profile_id).toBe((await getLocalProfile()).id);
    const a = await importLocalBackup(backup);
    const b = await importLocalBackup(backup);
    expect(a.skipped).toBe(2);
    expect(b.skipped).toBe(2);
    expect(await listSessions()).toHaveLength(1);
    expect(await listTrainingEvents()).toHaveLength(1);
  });

  it("incorpora historiales de otro dispositivo al perfil invitado actual", async () => {
    const backup = {
      format: "gimpro-local-backup", version: 1,
      sessions: [{ id: "s2", local_profile_id: "old-profile", status: "completed" }],
      training_events: [{ id: "e2", session_id: "s2", local_profile_id: "old-profile", exercise_id: "a" }]
    };
    expect(await importLocalBackup(backup)).toMatchObject({ sessions: 1, trainingEvents: 1, skipped: 0 });
    expect((await listSessions())[0].local_profile_id).toBe((await getLocalProfile()).id);
  });

  it("rechaza copias incompatibles sin borrar nada", async () => {
    await saveSession({ id: "safe", status: "completed" });
    await expect(importLocalBackup({ format: "unknown", version: 1, sessions: [], training_events: [] })).rejects.toThrow();
    expect((await listSessions()).map((x) => x.id)).toEqual(["safe"]);
  });

  it("no incorpora registros parciales si hay un ejercicio huérfano", async () => {
    const backup = {
      format: "gimpro-local-backup", version: 1,
      sessions: [{ id: "new", status: "completed" }],
      training_events: [{ id: "orphan", session_id: "missing", exercise_id: "x" }]
    };
    await expect(importLocalBackup(backup)).rejects.toThrow();
    expect(await listSessions()).toHaveLength(0);
  });
});
