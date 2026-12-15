/**
 * Aggregate observable practice activity. No artistic-performance score.
 * @param {Array<Object>} sessions
 * @param {Array<Object>} events
 * @param {(id: string) => Object | undefined} findExercise
 */
export function calculatePracticeProgress(sessions, events, findExercise) {
  const secondsByArea = new Map();
  let totalSeconds = 0;
  let countedEvents = 0;
  for (const event of events) {
    const exercise = findExercise(event.exercise_id);
    const duration = Number(event.completed_duration_seconds);
    if (!exercise || !Number.isFinite(duration) || duration <= 0) continue;
    totalSeconds += duration;
    countedEvents += 1;
    secondsByArea.set(exercise.training_area, (secondsByArea.get(exercise.training_area) ?? 0) + duration);
  }
  return {
    totalSeconds,
    completedSessionCount: sessions.filter((session) => session.status === "completed").length,
    countedEvents,
    secondsByArea
  };
}
