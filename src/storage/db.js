import { openDB } from "idb";

export const DB_NAME = "gimpro";
export const DB_VERSION = 2;
export const RECORD_SCHEMA_VERSION = 2;

let databasePromise;

export function getDatabase() {
  databasePromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains("sessions")) {
        const sessions = database.createObjectStore("sessions", { keyPath: "id" });
        sessions.createIndex("status", "status");
        sessions.createIndex("started_at", "started_at");
      }
      if (!database.objectStoreNames.contains("training_events")) {
        const events = database.createObjectStore("training_events", { keyPath: "id" });
        events.createIndex("session_id", "session_id");
        events.createIndex("exercise_id", "exercise_id");
        events.createIndex("started_at", "started_at");
      }
      if (!database.objectStoreNames.contains("profile_context")) {
        database.createObjectStore("profile_context", { keyPath: "key" });
      }
    }
  }).then(async (database) => {
    await initializeLocalProfile(database);
    return database;
  }).catch((error) => {
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}

/**
 * Idempotent backfill for historical v1 rows. All changes are atomic.
 * The guest UUID is a local partition key, NOT a security credential.
 */
async function initializeLocalProfile(database) {
  const tx = database.transaction(["profile_context", "sessions", "training_events"], "readwrite");
  const profiles = tx.objectStore("profile_context");
  let profile = await profiles.get("active");
  if (profile?.migration_version === DB_VERSION) {
    await tx.done;
    return;
  }
  if (!profile) {
    profile = {
      key: "active",
      id: crypto.randomUUID(),
      kind: "guest",
      created_at: new Date().toISOString()
    };
    await profiles.put(profile);
  }
  for (const storeName of ["sessions", "training_events"]) {
    const store = tx.objectStore(storeName);
    let cursor = await store.openCursor();
    while (cursor) {
      const row = cursor.value;
      if (!row.local_profile_id || !row.record_schema_version) {
        await cursor.update({
          ...row,
          local_profile_id: row.local_profile_id ?? profile.id,
          record_schema_version: row.record_schema_version ?? RECORD_SCHEMA_VERSION,
          updated_at: row.updated_at ?? row.completed_at ?? row.started_at ?? profile.created_at
        });
      }
      cursor = await cursor.continue();
    }
  }
  // The marker is committed with the backfill; interrupted upgrades retry.
  await profiles.put({ ...profile, migration_version: DB_VERSION });
  await tx.done;
}

export async function getActiveLocalProfile() {
  const database = await getDatabase();
  const profile = await database.get("profile_context", "active");
  if (!profile) throw new Error("Perfil local no disponible.");
  return profile;
}

function prepareRecord(record, profileId) {
  if (!record || typeof record.id !== "string" || !record.id) {
    throw new TypeError("El registro debe tener un identificador válido.");
  }
  if (record.local_profile_id && record.local_profile_id !== profileId) {
    throw new Error("El registro pertenece a otro perfil local.");
  }
  return {
    ...record,
    local_profile_id: profileId,
    record_schema_version: RECORD_SCHEMA_VERSION,
    updated_at: new Date().toISOString()
  };
}

export async function saveSession(session) {
  const db = await getDatabase();
  const profile = await getActiveLocalProfile();
  const record = prepareRecord(session, profile.id);
  await db.put("sessions", record);
  return record;
}

export async function saveTrainingEvent(event) {
  const db = await getDatabase();
  const profile = await getActiveLocalProfile();
  const record = prepareRecord(event, profile.id);
  await db.put("training_events", record);
  return record;
}

export async function listSessions() {
  const db = await getDatabase();
  const profile = await getActiveLocalProfile();
  const rows = await db.getAll("sessions");
  return rows.filter((row) => row.local_profile_id === profile.id)
    .sort((a, b) => String(b.started_at ?? "").localeCompare(String(a.started_at ?? "")));
}

export async function listTrainingEvents() {
  const db = await getDatabase();
  const profile = await getActiveLocalProfile();
  const rows = await db.getAll("training_events");
  return rows.filter((row) => row.local_profile_id === profile.id)
    .sort((a, b) => String(b.started_at ?? "").localeCompare(String(a.started_at ?? "")));
}

export async function listEventsForSession(sessionId) {
  const db = await getDatabase();
  const profile = await getActiveLocalProfile();
  const rows = await db.getAllFromIndex("training_events", "session_id", sessionId);
  return rows.filter((row) => row.local_profile_id === profile.id);
}

export async function getLatestActiveSession() {
  return (await listSessions()).find((session) => session.status === "active") ?? null;
}

export async function clearDatabaseForTests() {
  const db = await getDatabase();
  const tx = db.transaction(["sessions", "training_events"], "readwrite");
  await Promise.all([
    tx.objectStore("sessions").clear(),
    tx.objectStore("training_events").clear(),
    tx.done
  ]);
}
