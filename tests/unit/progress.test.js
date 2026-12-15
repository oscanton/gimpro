import { describe, expect, it } from "vitest";
import { calculatePracticeProgress } from "../../src/core/progress.js";

describe("progreso observable", () => {
  it("resume tiempo y áreas sin calificar talento", () => {
    const sessions = [{ status: "completed" }, { status: "active" }];
    const events = [
      { exercise_id: "a", completed_duration_seconds: 45 },
      { exercise_id: "b", completed_duration_seconds: 20 },
      { exercise_id: "missing", completed_duration_seconds: 10 }
    ];
    const catalog = { a: { training_area: "BODY" }, b: { training_area: "BODY" } };
    expect(calculatePracticeProgress(sessions, events, (id) => catalog[id])).toEqual({
      totalSeconds: 65,
      completedSessionCount: 1,
      countedEvents: 2,
      secondsByArea: new Map([["BODY", 65]])
    });
  });
});
