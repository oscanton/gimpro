import { hashString } from "../utils/random.js";

/** Selección diaria estable, sin sincronización ni penalización por ausencia. */
export function getDailyChallenge(catalog, date = new Date(), mode = "solo") {
  const count = mode === "solo" ? 1 : mode === "pair" ? 2 : 3;
  const compatible = catalog.filter((exercise) =>
    exercise.status === "published" &&
    exercise.modes.includes(mode) &&
    exercise.min_players <= count &&
    (exercise.max_players === null || exercise.max_players >= count)
  );
  if (compatible.length === 0) return null;
  const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  return compatible[hashString(day) % compatible.length];
}
