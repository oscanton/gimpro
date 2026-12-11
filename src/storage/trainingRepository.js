import {
  getLatestActiveSession,
  listEventsForSession,
  listSessions,
  listTrainingEvents,
  saveSession,
  saveTrainingEvent
} from "./db.js";

/**
 * UI reads and writes through this port. IndexedDB remains the source of
 * truth for offline training; an eventual sync adapter is separate.
 */
export const trainingRepository = Object.freeze({
  getLatestActiveSession,
  listEventsForSession,
  listSessions,
  listTrainingEvents,
  saveSession,
  saveTrainingEvent
});
