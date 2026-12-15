import { describe, expect, it } from "vitest";
import { exercises } from "../../src/core/catalog.js";
import {
  ITINERARY_CATALOG_VERSION, findItinerary, getItineraryProgress,
  itineraries, nextItineraryStepId, resolveItineraryStep
} from "../../src/core/itineraries.js";

describe("itinerarios declarativos", () => {
  it("versiona IDs y enlaza ejercicios publicados compatibles con modo individual", () => {
    expect(ITINERARY_CATALOG_VERSION).toMatch(/^[0-9]+[.][0-9]+[.][0-9]+$/);
    expect(itineraries.length).toBeGreaterThan(0);
    for (const itinerary of itineraries) {
      expect(findItinerary(itinerary.id)).toBe(itinerary);
      expect(itinerary.steps.length).toBeGreaterThanOrEqual(3);
      for (const step of itinerary.steps) {
        const exercise = exercises.find((item) => item.id === step.exercise_id);
        expect(exercise?.status).toBe("published");
        expect(exercise?.modes).toContain("solo");
      }
    }
  });

  it("la practica libre del mismo ejercicio no adelanta el itinerario", () => {
    const itinerary = itineraries[0];
    const exerciseId = itinerary.steps[0].exercise_id;
    const p = getItineraryProgress(itinerary,
      [{ id: "libre", status: "completed" }],
      [{ session_id: "libre", exercise_id: exerciseId, outcome: "completed" }]);
    expect(p.practicedCount).toBe(0);
    expect(p.suggestedStepId).toBe(itinerary.steps[0].id);
  });

  it("solo cuenta eventos de sesiones con ID y paso correspondiente", () => {
    const itinerary = itineraries[0];
    const first = itinerary.steps[0];
    const sessions = [{ id: "s1", itinerary_id: itinerary.id, itinerary_step_id: first.id }];
    const events = [
      { id: "e1", session_id: "s1", exercise_id: first.exercise_id, outcome: "completed", self_evaluation: null },
      { id: "e2", session_id: "s1", exercise_id: first.exercise_id, outcome: "completed" },
      { id: "e3", session_id: "s1", exercise_id: itinerary.steps[1].exercise_id, outcome: "completed" },
      { id: "e4", session_id: "s1", exercise_id: first.exercise_id, outcome: "abandoned" }
    ];
    const p = getItineraryProgress(itinerary, sessions, events);
    expect(p.practicedCount).toBe(1);
    expect(p.attemptsByStep.get(first.id)).toBe(2);
    expect(p.suggestedStepId).toBe(itinerary.steps[1].id);
  });

  it("permite elegir otro paso sin atribuirse una ejecucion", () => {
    const itinerary = itineraries[0];
    const p = getItineraryProgress(itinerary);
    expect(resolveItineraryStep(itinerary, { itineraryId: itinerary.id, itineraryStepId: itinerary.steps[2].id }, p).id)
      .toBe(itinerary.steps[2].id);
    expect(p.practicedCount).toBe(0);
    expect(nextItineraryStepId(itinerary, itinerary.steps[0].id)).toBe(itinerary.steps[1].id);
  });

  it("al explorar todos los pasos permite repetir, no desbloquea ni puntua", () => {
    const itinerary = itineraries[0];
    const sessions = itinerary.steps.map((step, index) => ({
      id: "s" + index, itinerary_id: itinerary.id, itinerary_step_id: step.id
    }));
    const events = itinerary.steps.map((step, index) => ({
      session_id: "s" + index, exercise_id: step.exercise_id, outcome: "completed"
    }));
    const p = getItineraryProgress(itinerary, sessions, events);
    expect(p.allPracticed).toBe(true);
    expect(p.practicedCount).toBe(itinerary.steps.length);
    expect(resolveItineraryStep(itinerary, null, p)).toEqual(itinerary.steps.at(-1));
  });
});
