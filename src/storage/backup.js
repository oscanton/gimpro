import { getDatabase, RECORD_SCHEMA_VERSION } from "./db.js";
import { getLocalProfile } from "./profileContext.js";
import { trainingRepository } from "./trainingRepository.js";
import { loadPreferences } from "./preferences.js";

export const BACKUP_FORMAT = "gimpro-local-backup";
export const BACKUP_VERSION = 1;

export async function createLocalBackup() {
  const [profile, sessions, events] = await Promise.all([
    getLocalProfile(),
    trainingRepository.listSessions(),
    trainingRepository.listTrainingEvents()
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    source_profile_id: profile.id,
    sessions,
    training_events: events,
    preferences: loadPreferences()
  };
}

function checkRecord(value, label) {
  if (!value || Array.isArray(value) || typeof value !== "object"
      || typeof value.id !== "string" || !value.id.trim()) {
    throw new TypeError(`Registro de ${label} no válido.`);
  }
}

function validateBackup(input) {
  if (!input || Array.isArray(input) || typeof input !== "object"
      || input.format !== BACKUP_FORMAT || input.version !== BACKUP_VERSION
      || !Array.isArray(input.sessions) || !Array.isArray(input.training_events)) {
    throw new TypeError("El archivo no es una copia de seguridad compatible con GIMPRO.");
  }
  if (input.sessions.length + input.training_events.length > 50000) {
    throw new RangeError("El archivo contiene demasiados registros.");
  }
  const sessionIds = new Set();
  for (const row of input.sessions) {
    checkRecord(row, "sesión");
    if (sessionIds.has(row.id)) throw new Error("La copia contiene sesiones duplicadas.");
    sessionIds.add(row.id);
  }
  const eventIds = new Set();
  for (const row of input.training_events) {
    checkRecord(row, "ejercicio");
    if (typeof row.session_id !== "string" || !row.session_id.trim()) {
      throw new TypeError("Un ejercicio carece de una sesión válida.");
    }
    if (eventIds.has(row.id)) throw new Error("La copia contiene ejercicios duplicados.");
    eventIds.add(row.id);
  }
  return input;
}

/**
 * Explicit additive merge. Record UUIDs never change; existing rows are
 * retained and not overwritten. Preferences in the file are informational.
 */
export async function importLocalBackup(input) {
  const backup = validateBackup(input);
  const db = await getDatabase();
  const profile = await getLocalProfile();
  const tx = db.transaction(["sessions", "training_events"], "readwrite");
  const sessions = tx.objectStore("sessions");
  const events = tx.objectStore("training_events");
  const now = new Date().toISOString();
  const toLocal = (row) => ({
    ...row,
    local_profile_id: profile.id,
    record_schema_version: RECORD_SCHEMA_VERSION,
    updated_at: now
  });
  const result = { sessions: 0, trainingEvents: 0, skipped: 0 };
  try {
    for (const row of backup.sessions) {
      if (await sessions.get(row.id)) {
        result.skipped += 1;
      } else {
        await sessions.put(toLocal(row));
        result.sessions += 1;
      }
    }
    for (const row of backup.training_events) {
      const parent = await sessions.get(row.session_id);
      if (!parent || parent.local_profile_id !== profile.id) {
        throw new Error("Hay ejercicios asociados a una sesión inexistente o ajena.");
      }
      if (await events.get(row.id)) {
        result.skipped += 1;
      } else {
        await events.put(toLocal(row));
        result.trainingEvents += 1;
      }
    }
    await tx.done;
    return result;
  } catch (error) {
    try { tx.abort(); } catch { /* The transaction may have already aborted. */ }
    // Consume idb's transaction completion rejection before propagating the
    // actionable validation error. Otherwise Vitest sees an unhandled AbortError.
    await tx.done.catch(() => {});
    throw error;
  }
}
