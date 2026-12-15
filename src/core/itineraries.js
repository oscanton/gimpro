import itineraryCatalog from "../../data/itineraries.json";

export const ITINERARY_CATALOG_VERSION = itineraryCatalog.catalog_version;
export const itineraries = Object.freeze(itineraryCatalog.itineraries);

/** @param {string} id */
export function findItinerary(id) {
  return itineraries.find((itinerary) => itinerary.id === id && itinerary.status === "published") ?? null;
}

/**
 * Describe practica real, nunca dominio ni calidad artistica.
 * No cuenta un ejercicio del catalogo como paso del itinerario si se hizo fuera de el.
 * @param {Object} itinerary
 * @param {Array<Object>} sessions
 * @param {Array<Object>} events
 */
export function getItineraryProgress(itinerary, sessions = [], events = []) {
  if (!itinerary) return null;
  const linkedSessions = new Map(
    sessions.filter((session) => session.itinerary_id === itinerary.id)
      .map((session) => [session.id, session])
  );
  const attemptsByStep = new Map();
  for (const event of events) {
    if (event.outcome !== "completed") continue;
    const session = linkedSessions.get(event.session_id);
    if (!session) continue;
    const step = itinerary.steps.find((entry) => entry.id === session.itinerary_step_id);
    if (!step || event.exercise_id !== step.exercise_id) continue;
    attemptsByStep.set(step.id, (attemptsByStep.get(step.id) ?? 0) + 1);
  }
  const practicedStepIds = new Set(attemptsByStep.keys());
  const firstNotPracticed = itinerary.steps.find((step) => !practicedStepIds.has(step.id));
  return {
    practicedStepIds,
    attemptsByStep,
    practicedCount: practicedStepIds.size,
    totalSteps: itinerary.steps.length,
    allPracticed: practicedStepIds.size === itinerary.steps.length,
    suggestedStepId: firstNotPracticed?.id ?? itinerary.steps.at(-1)?.id ?? null
  };
}

/** Permite volver a un paso practicado o saltar otros, sin cambiar el historial. */
export function resolveItineraryStep(itinerary, selection, progress) {
  if (!itinerary) return null;
  const selected = selection?.itineraryId === itinerary.id
    ? itinerary.steps.find((step) => step.id === selection.itineraryStepId)
    : null;
  return selected ?? itinerary.steps.find((step) => step.id === progress?.suggestedStepId)
    ?? itinerary.steps[0] ?? null;
}

export function nextItineraryStepId(itinerary, currentStepId) {
  const index = itinerary.steps.findIndex((step) => step.id === currentStepId);
  return itinerary.steps[index + 1]?.id ?? currentStepId;
}
