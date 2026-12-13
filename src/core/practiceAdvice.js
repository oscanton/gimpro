/** Sugerencias pedagógicas deterministas; nunca evalúa calidad artística. */
export function recommendNextAction({
  perceivedDifficulty = null,
  completedAttempts = 0,
  stepIndex = 0,
  stepCount = 1,
  canVary = false
} = {}) {
  if (perceivedDifficulty !== null && perceivedDifficulty >= 4) {
    return { action: stepIndex > 0 ? "simpler" : "repeat",
      message: stepIndex > 0
        ? "La dificultad fue alta. Puedes volver al paso anterior o repetir sin presión."
        : "La dificultad fue alta. Repite el mismo foco antes de complicarlo." };
  }
  if (perceivedDifficulty !== null && perceivedDifficulty <= 2 &&
      completedAttempts >= 2 && stepIndex < stepCount - 1) {
    return { action: "harder", message: "Has explorado este foco varias veces. Puedes probar el siguiente paso si te apetece." };
  }
  if (canVary) return { action: "vary", message: "Prueba el mismo foco con un estímulo nuevo, o repítelo igual para observar diferencias." };
  return { action: "repeat", message: "Una segunda ejecución puede ayudarte a observar el mismo foco desde otra respuesta." };
}
