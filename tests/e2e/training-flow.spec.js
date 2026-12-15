import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("completa una sesión rápida", async ({ page }) => {
  await page.goto("/#/home");
  await expect(page.getByRole("heading", { name: "¿Entrenamos?" })).toBeVisible();

  await page.getByRole("button", { name: "5 min" }).click();
  await page.getByRole("button", { name: "Entréname" }).click();
  await expect(page.getByRole("heading", { name: "Preparar sesión" })).toBeVisible();
  await page.getByRole("button", { name: "Crear sesión" }).click();

  await expect(page.getByRole("button", { name: "Iniciar" })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar" }).click();
  await expect(page.getByLabel("Tiempo restante")).toBeVisible();
  await page.getByRole("button", { name: "Terminar" }).click();

  await expect(page.getByRole("heading", { name: /./ })).toBeVisible();
  await page.getByRole("button", { name: "Saltar" }).click();
  await page.getByRole("button", { name: "Continuar sesión" }).click();
  await expect(page.getByText("Sesión completada")).toBeVisible();
});

test("la página inicial no tiene infracciones graves de accesibilidad", async ({ page }) => {
  await page.goto("/#/home");
  await expect(page.getByRole("heading", { name: "¿Entrenamos?" })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter((violation) =>
    ["serious", "critical"].includes(violation.impact)
  );
  expect(serious).toEqual([]);
});

test("la página inicial vuelve a cargar sin conexión", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "La prueba de Service Worker se ejecuta en Chromium.");
  await page.goto("/#/home");
  await expect(page.getByRole("heading", { name: "¿Entrenamos?" })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload();
    await expect(page.getByRole("heading", { name: "¿Entrenamos?" })).toBeVisible();
  }
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "¿Entrenamos?" })).toBeVisible();
});

test("genera motores y ofrece ayuda en un ejercicio compatible", async ({ page }) => {
  await page.goto("/#/home");
  await page.getByRole("button", { name: "Motores" }).click();
  await expect(page.getByRole("heading", { name: "Motores" })).toBeVisible();

  const result = page.locator(".motor-result p").first();
  const firstText = await result.textContent();
  await page.getByRole("button", { name: "Otro" }).click();
  await expect(result).not.toHaveText(firstText);

  await page.getByLabel("Tipo").selectOption("place");
  await page.getByLabel(/Rareza:/).fill("4");
  await page.getByRole("button", { name: "Generar" }).click();
  const results = page.getByRole("region", { name: "Motores generados" });
  await expect(results.getByText("Lugar", { exact: true })).toBeVisible();
  await expect(results.getByText("Rareza 4", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Explorar" }).click();
  const exercise = page.locator("article", { hasText: "Rebote instantáneo" });
  await exercise.getByRole("button", { name: /Entrenar/ }).click();
  await expect(page.getByLabel("Motor opcional")).toBeVisible();
  await expect(page.getByRole("button", { name: "Otro motor" })).toBeVisible();
});


test("retoma una sesión tras recargar y conserva un descubrimiento", async ({ page }) => {
  await page.goto("/#/home");
  await page.getByRole("button", { name: "5 min" }).click();
  await page.getByRole("button", { name: "Entréname" }).click();
  await page.getByRole("button", { name: "Crear sesión" }).click();
  await page.getByRole("button", { name: "Iniciar", exact: true }).click();
  await page.reload();
  await expect(page.getByLabel("Tiempo restante")).toBeVisible();
  await page.goto("/#/home");
  await page.getByRole("button", { name: "Retomar" }).click();
  await expect(page.getByLabel("Tiempo restante")).toBeVisible();
  await page.getByRole("button", { name: "Terminar" }).click();
  await expect(page).toHaveURL(/#\/evaluation$/);
  await expect(page.getByText("¿Cómo te resultó la dificultad? (opcional)")).toBeVisible();
  await page.reload();
  await expect(page.getByText("¿Cómo te resultó la dificultad? (opcional)")).toBeVisible();
  await page.locator('input[name="perceived_difficulty"][value="4"]').check();
  await page.getByText("Guardar un descubrimiento (opcional)").click();
  await page.getByLabel("¿Qué te llevas de este intento?").fill("Me ayudó comenzar físicamente.");
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await expect(page.getByText(/La dificultad fue alta/)).toBeVisible();
  await page.getByRole("button", { name: "Continuar sesión" }).click();
  await expect(page.getByText("Me ayudó comenzar físicamente.")).toBeVisible();
  await page.getByRole("button", { name: "Volver a Inicio" }).click();
  await page.getByRole("button", { name: "Progreso" }).click();
  await expect(page.getByText("Me ayudó comenzar físicamente.")).toBeVisible();
});

test("importa y conserva un historial personal sin cuenta", async ({ page }) => {
  await page.goto("/#/home");
  await page.getByRole("button", { name: "Progreso" }).click();
  await expect(page.getByRole("heading", { name: "Tus datos" })).toBeVisible();
  const backup = {
    format: "gimpro-local-backup",
    version: 1,
    sessions: [{ id: "imported-session", status: "completed", started_at: "2026-11-15T10:00:00Z" }],
    training_events: [{
      id: "imported-event",
      session_id: "imported-session",
      exercise_id: "ex-rebote-instantaneo",
      completed_duration_seconds: 90,
      started_at: "2026-11-15T10:00:00Z",
      self_evaluation: null
    }]
  };
  page.on("dialog", (dialog) => dialog.accept());
  const file = {
    name: "gimpro-historial.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  };
  await page.locator("#backup-file").setInputFiles(file);
  await expect(page.getByText(/Importación terminada:/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tu práctica" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/1 sesiones completadas/)).toBeVisible();

  await page.locator("#backup-file").setInputFiles(file);
  await expect(page.getByText(/2 registros ya existentes/)).toBeVisible();
});


test("itinerarios: saltar no registra practicas y continuar conserva el siguiente foco", async ({ page }) => {
  await page.goto("/#/home");
  await page.getByRole("button", { name: "Explorar itinerarios" }).click();
  await expect(page.getByRole("heading", { name: "Itinerarios" })).toBeVisible();
  await page.getByRole("button", { name: "Explorar recorrido" }).first().click();
  await expect(page.getByRole("heading", { name: "Cuerpo y espacio" })).toBeVisible();
  await expect(page.getByText("0 de 4 focos practicados", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Saltar este paso" }).click();
  await expect(page.getByText("Foco 2 · elegido")).toBeVisible();
  await page.reload();
  await expect(page.getByText("0 de 4 focos practicados", { exact: false })).toBeVisible();
  await expect(page.getByText("Foco 2 · elegido")).toBeVisible();

  await page.getByRole("button", { name: "Practicar: Mapa invisible" }).click();
  await page.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(page.getByLabel("Tiempo restante")).toBeVisible();
  await page.getByRole("button", { name: "Terminar" }).click();
  await expect(page).toHaveURL(/#\/evaluation$/);
  await page.getByRole("button", { name: "Saltar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Continuar sesión" })).toBeVisible();
  await page.getByRole("button", { name: "Continuar sesión" }).click();
  await expect(page.getByText("Sesión completada")).toBeVisible();
  await page.getByRole("button", { name: "Ver siguiente paso" }).click();

  await expect(page.getByText("1 de 4 focos practicados", { exact: false })).toBeVisible();
  await expect(page.getByText("Foco 3 · elegido")).toBeVisible();
  await page.getByRole("button", { name: "Dejar este itinerario" }).click();
  await page.goto("/#/home");
  await expect(page.getByText("Itinerarios de entrenamiento")).toBeVisible();
});

test("el listado de itinerarios es accesible y funciona sin conexión", async ({ page, context, browserName }) => {
  await page.goto("/#/itineraries");
  await expect(page.getByRole("heading", { name: "Itinerarios" })).toBeVisible();
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(result.violations.filter((violation) => ["serious", "critical"].includes(violation.impact))).toEqual([]);
  test.skip(browserName !== "chromium", "La prueba offline usa Chromium.");
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Itinerarios" })).toBeVisible();
  }
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Itinerarios" })).toBeVisible();
  await page.getByRole("button", { name: "Explorar recorrido" }).first().click();
  await expect(page.getByRole("heading", { name: "Cuerpo y espacio" })).toBeVisible();
});
