import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { openDB } from "idb";

describe("migración sin pérdida de historial", () => {
  it("asocia registros v1 con un invitado, conservando IDs y respuestas", async () => {
    const old = await openDB("gimpro", 1, {
      upgrade(database) {
        const sessions = database.createObjectStore("sessions", { keyPath: "id" });
        sessions.createIndex("status", "status");
        sessions.createIndex("started_at", "started_at");
        const events = database.createObjectStore("training_events", { keyPath: "id" });
        events.createIndex("session_id", "session_id");
        events.createIndex("exercise_id", "exercise_id");
        events.createIndex("started_at", "started_at");
      }
    });
    await old.put("sessions", { id: "legacy-session", status: "completed", started_at: "2026-11-15" });
    await old.put("training_events", {
      id: "legacy-event",
      session_id: "legacy-session",
      exercise_id: "legacy-exercise",
      self_evaluation: { criterion: null }
    });
    old.close();

    const { getActiveLocalProfile, listSessions, listTrainingEvents, DB_VERSION } = await import("../../src/storage/db.js");
    const profile = await getActiveLocalProfile();
    const [session] = await listSessions();
    const [event] = await listTrainingEvents();
    expect(DB_VERSION).toBe(2);
    expect(session).toMatchObject({
      id: "legacy-session", local_profile_id: profile.id, record_schema_version: 2
    });
    expect(event).toMatchObject({
      id: "legacy-event", local_profile_id: profile.id, self_evaluation: { criterion: null }
    });
  });
});
