import { describe, expect, it } from "vitest";
import { recommendNextAction } from "../../src/core/practiceAdvice.js";
import { getDailyChallenge } from "../../src/core/dailyChallenge.js";
import { exercises } from "../../src/core/catalog.js";

describe("orientación pedagógica no evaluativa", () => {
  it("propone simplificar cuando se declara dificultad alta y hay paso previo", () => {
    expect(recommendNextAction({ perceivedDifficulty: 5, stepIndex: 2 }).action).toBe("simpler");
  });
  it("no aumenta dificultad con un único intento fácil", () => {
    expect(recommendNextAction({ perceivedDifficulty: 1, completedAttempts: 1, stepCount: 3 }).action).toBe("repeat");
  });
  it("solo sugiere subir dificultad tras repetir y elegir dificultad baja", () => {
    expect(recommendNextAction({ perceivedDifficulty: 2, completedAttempts: 2, stepCount: 3 }).action).toBe("harder");
  });
  it("no interpreta omitir como baja dificultad", () => {
    expect(recommendNextAction({ perceivedDifficulty: null, completedAttempts: 5, stepCount: 3 }).action).toBe("repeat");
  });
});

describe("reto diario opcional", () => {
  it("es estable en la misma fecha y admite únicamente ejercicios de la modalidad", () => {
    const day = new Date(2026, 11, 13);
    const a = getDailyChallenge(exercises, day);
    expect(a).toEqual(getDailyChallenge(exercises, day));
    expect(a.modes).toContain("solo");
  });
  it("devuelve null si no hay ejercicios compatibles", () => {
    expect(getDailyChallenge([], new Date(2026, 11, 13))).toBe(null);
  });
});
