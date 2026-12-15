import { areaLabel, CATALOG_VERSION, exercises, findExercise } from "../core/catalog.js";
import {
  AUTOMATIC_MOTOR_TYPES,
  createLocalMotorProvider,
  MOTOR_TYPES
} from "../core/motors/localProvider.js";
import { buildSession } from "../core/sessionBuilder.js";
import { findItinerary, getItineraryProgress, itineraries, nextItineraryStepId, resolveItineraryStep } from "../core/itineraries.js";
import { getDailyChallenge } from "../core/dailyChallenge.js";
import { recommendNextAction } from "../core/practiceAdvice.js";
import { calculatePracticeProgress } from "../core/progress.js";
import { createLocalBackup, importLocalBackup } from "../storage/backup.js";
import { trainingRepository } from "../storage/trainingRepository.js";
import { loadPreferences, savePreferences } from "../storage/preferences.js";
import { loadMotorHistory, rememberMotors } from "../storage/motorHistory.js";
import { currentRoute, navigate, watchRoute } from "./router.js";

const BACKUP_MAX_BYTES = 10 * 1024 * 1024;
const ACTIVE_SESSION_KEY = "gimpro.active-session.v1";
const ACTIVE_RUN_KEY = "gimpro.active-run.v1";
const PENDING_EVENT_KEY = "gimpro.pending-event.v1";
const CONTEXT_MOTORS_KEY = "gimpro.context-motors.v1";
const MOTOR_TYPE_LABELS = Object.freeze({
  title: "Título",
  phrase: "Frase",
  place: "Lugar",
  character: "Personaje",
  situation: "Situación",
  relationship: "Relación",
  word: "Palabra",
  object: "Objeto",
  style: "Estilo (avanzado)"
});
const RARITY_LABELS = Object.freeze(["Realista", "Peculiar", "Inesperado", "Raro", "Surrealista"]);

export class GimproApp {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.root = root;
    this.preferences = loadPreferences();
    this.activeSession = restoreActiveSession();
    this.run = restoreSnapshot(ACTIVE_RUN_KEY);
    this.timerId = null;
    this.pendingEvent = restoreSnapshot(PENDING_EVENT_KEY);
    this.savingEvaluation = false;
    this.isFinishing = false;
    this.notice = "";
    this.updateAction = null;
    this.motorProvider = createLocalMotorProvider();
    this.motorSettings = { type: "title", rarity: 3, count: 1 };
    this.motorMode = "surprise";
    this.toolMotors = [];
    this.contextualMotors = new Map(restoreSnapshot(CONTEXT_MOTORS_KEY) ?? []);
  }

  async start() {
    watchRoute(() => this.render());
    window.addEventListener("gimpro:offline-ready", () => {
      this.notice = "Gimpro ya está disponible sin conexión.";
      this.render();
    });
    window.addEventListener("gimpro:update-available", (event) => {
      this.updateAction = event.detail.update;
      this.notice = "Hay una nueva versión disponible.";
      this.render();
    });
    try {
      await this.restoreFromDatabase();
    } catch {
      this.notice = "No hemos podido recuperar el historial local. Puedes seguir practicando.";
    }
    const route = currentRoute();
    if (!window.location.hash || (!this.activeSession &&
      (route.startsWith("/exercise/") || ["/evaluation", "/decision", "/summary"].includes(route)))) {
      navigate("/home");
    } else {
      this.render();
    }
  }

  async restoreFromDatabase() {
    const sessions = await trainingRepository.listSessions();
    const recorded = sessions.find((session) => session.id === this.activeSession?.id);
    this.activeSession = recorded ?? sessions.find((session) => session.status === "active") ?? null;
    if (this.activeSession?.status !== "active" && currentRoute() !== "/summary") {
      this.activeSession = sessions.find((session) => session.status === "active") ?? null;
    }
    if (this.pendingEvent?.session_id !== this.activeSession?.id) {
      this.pendingEvent = null;
      sessionStorage.removeItem(PENDING_EVENT_KEY);
    }
    if (!this.activeSession || (this.activeSession.status !== "active" && currentRoute() !== "/summary")) {
      this.run = null;
      this.pendingEvent = null;
      sessionStorage.removeItem(ACTIVE_RUN_KEY);
      sessionStorage.removeItem(PENDING_EVENT_KEY);
      return;
    }
    sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(this.activeSession));
    if (this.activeSession.stage === "evaluation" && !this.pendingEvent) {
      const current = this.currentPlanItem();
      const events = await trainingRepository.listEventsForSession(this.activeSession.id);
      this.pendingEvent = events.filter((event) =>
        event.exercise_id === current?.exercise_id &&
        event.self_evaluation === null &&
        event.outcome === "completed"
      ).sort((left, right) => String(right.completed_at).localeCompare(String(left.completed_at)))[0] ?? null;
      if (this.pendingEvent) sessionStorage.setItem(PENDING_EVENT_KEY, JSON.stringify(this.pendingEvent));
      else this.activeSession.stage = "exercise";
    }
    if (this.run && this.run.exerciseId !== this.currentPlanItem()?.exercise_id) {
      this.run = null;
      sessionStorage.removeItem(ACTIVE_RUN_KEY);
    }
    if (!this.activeSession.stage) {
      const events = await trainingRepository.listEventsForSession(this.activeSession.id);
      const current = this.currentPlanItem();
      this.activeSession.stage = events.some((event) => event.exercise_id === current?.exercise_id)
        ? "decision" : "exercise";
    }
  }

  async render() {
    this.stopTimer();
    const route = currentRoute();
    if (this.run?.status === "running") {
      this.run.remainingSeconds = Math.max(0, Math.ceil((this.run.endsAt - Date.now()) / 1000));
    }
    const minimal = route.startsWith("/exercise/") || ["/evaluation", "/decision"].includes(route);

    this.root.innerHTML = `
      <div class="app-shell ${minimal ? "app-shell--focused" : ""}">
        ${minimal ? "" : headerTemplate(this.preferences.sound)}
        ${this.notice ? noticeTemplate(this.notice, Boolean(this.updateAction)) : ""}
        <main id="main" class="main-content" tabindex="-1">
          ${await this.routeTemplate(route)}
        </main>
        ${minimal ? "" : navigationTemplate(route)}
      </div>
    `;

    this.bindGlobalActions();
    this.bindRouteActions(route);
    if (route.startsWith("/exercise/") && this.run?.status === "running") this.resumeTimer();
  }

  async routeTemplate(route) {
    if (route === "/home") return this.homeTemplate();
    if (route === "/explore") return this.exploreTemplate();
    if (route === "/itineraries") return this.itinerariesTemplate();
    if (route.startsWith("/itinerary/")) return this.itineraryTemplate(route.split("/").at(-1));
    if (route === "/motors") return this.motorsTemplate();
    if (route === "/progress") return this.progressTemplate();
    if (route === "/session/setup") return this.setupTemplate();
    if (route === "/evaluation") return this.evaluationTemplate();
    if (route === "/decision") return this.decisionTemplate();
    if (route === "/summary") return this.summaryTemplate();
    if (route.startsWith("/exercise/")) return this.exerciseTemplate(route.split("/").at(-1));
    return notFoundTemplate();
  }

  async homeTemplate() {
    const [events, sessions] = await Promise.all([
      trainingRepository.listTrainingEvents(), trainingRepository.listSessions()
    ]);
    const recent = events[0] ? findExercise(events[0].exercise_id) : null;
    const selectedItinerary = findItinerary(this.preferences.itineraryId);
    const itineraryProgress = selectedItinerary
      ? getItineraryProgress(selectedItinerary, sessions, events) : null;
    const suggestedStep = selectedItinerary
      ? resolveItineraryStep(selectedItinerary, this.preferences, itineraryProgress) : null;
    const interrupted = this.activeSession?.status === "active";
    const current = interrupted ? findExercise(this.currentPlanItem()?.exercise_id) : null;
    const daily = getDailyChallenge(exercises, new Date(), "solo");
    return `
      <section class="hero stack-xl">
        <div class="eyebrow">Gimnasio de improvisación</div>
        <h1>¿Entrenamos?</h1>
        <p class="hero__lead">Elige cuánto tiempo tienes. Nosotros ordenamos el foco.</p>
        <div class="duration-picker" role="group" aria-label="Duración rápida">
          ${[5, 10, 20]
            .map(
              (minutes) => `
                <button class="chip ${this.preferences.durationMinutes === minutes ? "chip--selected" : ""}"
                  data-duration="${minutes}" aria-pressed="${this.preferences.durationMinutes === minutes}">
                  ${minutes} min
                </button>`
            )
            .join("")}
        </div>
        <button class="button button--primary button--large" data-action="train">Entréname</button>
      </section>

      ${interrupted ? `<section class="section continuity-card" aria-labelledby="resume-title">
        <div><div class="eyebrow">Sesión interrumpida</div><h2 id="resume-title">Continúa donde estabas</h2>
          <p>${escapeHtml(current?.name ?? "Entrenamiento en curso")}</p></div>
        <button class="button button--secondary" data-action="resume-session">Retomar</button>
      </section>` : ""}

      <section class="section itinerary-home" aria-labelledby="itinerary-home-title">
        <div><div class="eyebrow">Práctica progresiva · opcional</div>
          <h2 id="itinerary-home-title">${selectedItinerary ? escapeHtml(selectedItinerary.title) : "Itinerarios de entrenamiento"}</h2>
          <p>${selectedItinerary
            ? `${itineraryProgress.practicedCount} de ${itineraryProgress.totalSteps} pasos practicados · ${itineraryProgress.allPracticed ? "Puedes repetir cualquier paso." : "Siguiente foco: " + escapeHtml(findExercise(suggestedStep?.exercise_id)?.name ?? "")}`
            : "Entrena una competencia en varios intentos, a tu ritmo y sin desbloqueos."}</p>
        </div>
        <div class="itinerary-home__actions">
          ${selectedItinerary && suggestedStep
            ? `<button class="button button--primary" data-action="start-itinerary-step" data-itinerary-id="${selectedItinerary.id}" data-step-id="${suggestedStep.id}">${itineraryProgress.allPracticed ? "Repetir paso" : "Practicar siguiente"}</button>`
            : ""}
          <button class="button button--secondary" data-route="${selectedItinerary ? "/itinerary/" + selectedItinerary.id : "/itineraries"}">
            ${selectedItinerary ? "Ver itinerario" : "Explorar itinerarios"}
          </button>
        </div>
      </section>

      <section class="section stack-lg" aria-labelledby="focus-title">
        <div class="section-heading">
          <div>
            <div class="eyebrow">Foco rápido</div>
            <h2 id="focus-title">¿Qué quieres entrenar?</h2>
          </div>
        </div>
        <div class="focus-grid">
          ${focusCards()}
        </div>
      </section>

      ${daily ? `<section class="section daily-challenge" aria-labelledby="daily-title">
        <div><div class="eyebrow">Reto de hoy · opcional</div><h2 id="daily-title">${escapeHtml(daily.name)}</h2>
        <p>${escapeHtml(daily.short_description)}</p></div>
        <button class="button button--secondary" data-action="daily-challenge" data-exercise-id="${daily.id}">Probar reto</button>
      </section>` : ""}

      <section class="section continuity-card" aria-labelledby="continue-title">
        <div>
          <div class="eyebrow">Continuidad</div>
          <h2 id="continue-title">${recent ? "Repetir reciente" : "Tu primera sesión"}</h2>
          <p>${recent ? escapeHtml(recent.name) : "Empieza con una sesión breve y descubre tu perfil de práctica."}</p>
        </div>
        <button class="button button--secondary" data-action="${recent ? "repeat-recent" : "train"}" data-exercise-id="${recent?.id ?? ""}">
          ${recent ? "Repetir" : "Empezar"}
        </button>
      </section>
    `;
  }

  itinerariesTemplate() {
    return `
      <section class="page-header stack-md">
        <button class="text-button" data-route="/home">← Volver a Inicio</button>
        <div class="eyebrow">Entrenamiento guiado · libre y offline</div>
        <h1>Itinerarios</h1>
        <p>Cuatro focos por recorrido, sin desbloqueos ni puntuaciones. Puedes empezar por cualquiera, saltar o repetir. Estas primeras propuestas son de práctica individual.</p>
      </section>
      <div class="itinerary-list">
        ${itineraries.filter((itinerary) => itinerary.status === "published").map((itinerary) => `
          <article class="itinerary-card stack-md">
            <div class="eyebrow">Recorrido · ${itinerary.steps.length} focos</div>
            <h2>${escapeHtml(itinerary.title)}</h2>
            <p>${escapeHtml(itinerary.short_description)}</p>
            <button class="button button--secondary" data-route="/itinerary/${itinerary.id}">Explorar recorrido</button>
          </article>`).join("")}
      </div>
    `;
  }

  async itineraryTemplate(id) {
    const itinerary = findItinerary(id);
    if (!itinerary) return notFoundTemplate();
    const [sessions, events] = await Promise.all([
      trainingRepository.listSessions(), trainingRepository.listTrainingEvents()
    ]);
    const progress = getItineraryProgress(itinerary, sessions, events);
    const choice = resolveItineraryStep(itinerary, this.preferences, progress);
    const nextStep = itinerary.steps[itinerary.steps.findIndex((step) => step.id === choice?.id) + 1];
    const isSelectedItinerary = this.preferences.itineraryId === itinerary.id;
    return `
      <section class="page-header stack-md">
        <button class="text-button" data-route="/itineraries">← Todos los itinerarios</button>
        <div class="eyebrow">Itinerario · modalidad individual</div>
        <h1>${escapeHtml(itinerary.title)}</h1>
        <p>${escapeHtml(itinerary.objective)}</p>
        <p class="itinerary-count">${progress.practicedCount} de ${progress.totalSteps} focos practicados. No mide destreza ni calidad artística.</p>
      </section>
      <ol class="itinerary-steps" aria-label="Pasos del itinerario">
        ${itinerary.steps.map((step, index) => {
          const exercise = findExercise(step.exercise_id);
          const attempts = progress.attemptsByStep.get(step.id) ?? 0;
          const selected = choice?.id === step.id;
          return `
          <li class="itinerary-step ${selected ? "itinerary-step--selected" : ""}">
            <div class="itinerary-step__head">
              <span class="eyebrow">Foco ${index + 1}${selected ? " · elegido" : ""}</span>
              <span class="itinerary-step__status">${attempts ? "Practicado " + attempts + (attempts === 1 ? " vez" : " veces") : "Aún no practicado"}</span>
            </div>
            <h2>${escapeHtml(exercise?.name ?? step.exercise_id)}</h2>
            <p>${escapeHtml(step.why)}</p>
            <button type="button" class="text-button" data-action="select-itinerary-step" data-itinerary-id="${itinerary.id}" data-step-id="${step.id}">
              ${selected ? "Paso elegido" : attempts ? "Volver a practicar" : "Elegir este paso"}
            </button>
          </li>`;
        }).join("")}
      </ol>
      <div class="itinerary-actions stack-md">
        <button class="button button--primary button--large" data-action="start-itinerary-step" data-itinerary-id="${itinerary.id}" data-step-id="${choice?.id ?? ""}">
          Practicar: ${escapeHtml(findExercise(choice?.exercise_id)?.name ?? "este foco")}
        </button>
        ${nextStep ? `<button class="button button--secondary" data-action="skip-itinerary-step" data-itinerary-id="${itinerary.id}" data-step-id="${nextStep.id}">Saltar este paso</button>` : ""}
        ${isSelectedItinerary ? `<button class="text-button" data-action="leave-itinerary">Dejar este itinerario</button>` : ""}
        <p class="field-help">Saltar solo cambia el siguiente foco sugerido; no añade ejercicios al historial. Puedes volver a cualquiera.</p>
      </div>
    `;
  }
  exploreTemplate() {
    return `
      <section class="page-header stack-md">
        <div class="eyebrow">Catálogo V0</div>
        <h1>Explorar ejercicios</h1>
        <p>Veinte prácticas breves, filtrables por foco y modalidad.</p>
      </section>
      <section class="section itinerary-explore-link">
        <div><div class="eyebrow">Entrenamiento progresivo</div><h2>¿Quieres seguir un recorrido?</h2></div>
        <button class="button button--secondary" data-route="/itineraries">Ver itinerarios</button>
      </section>
      <section class="filter-bar" aria-label="Filtros del catálogo">
        <label>Área
          <select id="area-filter">
            <option value="all">Todas</option>
            ${["BODY", "MIND", "ACTOR", "IMPRO", "SCENE", "STORY"]
              .map((area) => `<option value="${area}">${areaLabel(area)}</option>`)
              .join("")}
          </select>
        </label>
        <label>Modalidad
          <select id="mode-filter">
            <option value="all">Todas</option>
            <option value="solo">Solo</option>
            <option value="pair">Pareja</option>
            <option value="group">Grupo</option>
          </select>
        </label>
      </section>
      <section id="exercise-list" class="card-grid" aria-live="polite">
        ${exerciseCards(exercises)}
      </section>
    `;
  }

  async progressTemplate() {
    const [events, sessions] = await Promise.all([
      trainingRepository.listTrainingEvents(), trainingRepository.listSessions()
    ]);
    const progress = calculatePracticeProgress(sessions, events, findExercise);
    const backupControls = `
      <section class="progress-card stack-lg" aria-labelledby="data-title">
        <h2 id="data-title">Tus datos</h2>
        <p>Guarda tu historial en un archivo o recupera otra copia de GIMPRO.
        Importar añade registros sin borrar ni sobrescribir los actuales.</p>
        <div class="data-actions">
          <button type="button" class="button button--secondary" data-action="export-backup">Exportar historial</button>
          <button type="button" class="button button--secondary" data-action="import-backup">Importar historial</button>
        </div>
        <input type="file" id="backup-file" accept=".json,application/json" hidden aria-label="Archivo de historial de GIMPRO">
      </section>`;
    if (events.length === 0) {
      return `
        <section class="empty-state stack-lg">
          <div class="empty-state__mark">0</div>
          <h1>Aún no hay historial</h1>
          <p>Completa un ejercicio para empezar a ver tu distribución de práctica.</p>
          <button class="button button--primary" data-action="train">Iniciar sesión</button>
        </section>
        ${backupControls}
      `;
    }
    const discoveries = events.filter((event) => typeof event.discovery_note === "string" && event.discovery_note.trim()).slice(0, 3);
    const totals = progress.secondsByArea;
    const maximum = Math.max(1, ...totals.values());
    return `
      <section class="page-header stack-md">
        <div class="eyebrow">Actividad local</div>
        <h1>Tu práctica</h1>
        <p><strong>${Math.round(progress.totalSeconds / 60)} min</strong> · ${progress.completedSessionCount} sesiones completadas</p>
      </section>
      <section class="progress-card stack-lg" aria-labelledby="distribution-title">
        <h2 id="distribution-title">Distribución por área</h2>
        ${[...totals.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([area, seconds]) => `
            <div class="progress-row">
              <div class="progress-row__labels"><span>${areaLabel(area)}</span><span>${Math.round(seconds / 60)} min</span></div>
              <div class="progress-track"><span style="width:${Math.max(8, (seconds / maximum) * 100)}%"></span></div>
            </div>`).join("")}
      </section>
      ${discoveries.length ? `<section class="section stack-lg" aria-labelledby="discoveries-title">
        <h2 id="discoveries-title">Descubrimientos recientes</h2>
        ${discoveries.map((event) => `<article class="discovery-card"><strong>${escapeHtml(findExercise(event.exercise_id)?.name ?? "Ejercicio")}</strong><p>${escapeHtml(event.discovery_note)}</p></article>`).join("")}
      </section>` : ""}
      ${backupControls}
    `;
  }

  setupTemplate() {
    return `
      <section class="page-header stack-md">
        <button class="text-button" data-route="/home">← Volver</button>
        <div class="eyebrow">Sesión rápida</div>
        <h1>Preparar sesión</h1>
        <p>El motor reservará tiempo para observar y cambiar de ejercicio.</p>
      </section>
      <form id="session-form" class="form-card stack-xl">
        <fieldset>
          <legend>Duración</legend>
          <div class="segmented">
            ${[5, 10, 20]
              .map(
                (minutes) => `<label><input type="radio" name="duration" value="${minutes}" ${this.preferences.durationMinutes === minutes ? "checked" : ""}><span>${minutes} min</span></label>`
              )
              .join("")}
          </div>
        </fieldset>
        <label>Foco
          <select name="focus">
            ${[
              ["surprise", "Sorpréndeme"],
              ["body", "Cuerpo"],
              ["mind", "Mente"],
              ["character", "Personaje"],
              ["scene", "Escena"]
            ]
              .map(([value, label]) => `<option value="${value}" ${this.preferences.focus === value ? "selected" : ""}>${label}</option>`)
              .join("")}
          </select>
        </label>
        <label>Modalidad
          <select name="mode">
            ${[
              ["solo", "Solo"],
              ["pair", "Pareja"],
              ["group", "Grupo"]
            ]
              .map(([value, label]) => `<option value="${value}" ${this.preferences.mode === value ? "selected" : ""}>${label}</option>`)
              .join("")}
          </select>
        </label>
        <button class="button button--primary button--large" type="submit">Crear sesión</button>
      </form>
    `;
  }

  async exerciseTemplate(exerciseId) {
    const exercise = findExercise(exerciseId);
    if (!exercise) return notFoundTemplate();
    const item = this.currentPlanItem(exerciseId);
    const step = exercise.progression_steps.find(
      (candidate) => candidate.id === item?.progression_step_id
    ) ?? exercise.progression_steps[0];

    const motor = await this.contextualMotorFor(exercise);
    if (this.run?.exerciseId === exerciseId && ["running", "paused"].includes(this.run.status)) {
      return runningTemplate(exercise, this.run.remainingSeconds, motor);
    }

    const position = this.activeSession
      ? `${this.activeSession.current_index + 1} de ${this.activeSession.exercises.length}`
      : "Ejercicio libre";
    return `
      <section class="exercise-intro stack-xl">
        <div class="exercise-meta"><span>${position}</span><span>${Math.round(exercise.estimated_duration_seconds / 60)} min</span></div>
        <div>
          <div class="eyebrow">${areaLabel(exercise.training_area)} · ${escapeHtml(step.label)}</div>
          <h1>${escapeHtml(exercise.name)}</h1>
          <p class="hero__lead">${escapeHtml(exercise.objective)}</p>
        </div>
        <div class="challenge-card stack-md">
          <h2>Reto</h2>
          <p>${escapeHtml(exercise.focus)}</p>
          <p class="step-cue"><strong>Variante actual:</strong> ${escapeHtml(step.changes.join(" "))}</p>
          <ol>${exercise.instructions.map((instruction) => `<li>${escapeHtml(instruction)}</li>`).join("")}</ol>
        </div>
        ${motor ? contextualMotorTemplate(motor, exercise.id) : ""}
        <div class="rules"><strong>Reglas esenciales</strong><ul>${exercise.rules.map((rule) => `<li>${escapeHtml(rule)}</li>`).join("")}</ul></div>
        <button class="button button--primary button--large" data-action="start-exercise" data-exercise-id="${exercise.id}">Iniciar</button>
        <button class="text-button" data-route="${this.activeSession?.itinerary_id ? "/itinerary/" + this.activeSession.itinerary_id : this.activeSession ? "/session/setup" : "/explore"}">Salir</button>
      </section>
    `;
  }

  async motorsTemplate() {
    if (this.toolMotors.length === 0) await this.generateToolMotors(true);
    return `
      <section class="page-header stack-md">
        <div class="eyebrow">Herramienta de entrenamiento</div>
        <h1>Motores</h1>
        <p>Un punto de partida breve. Tómalo, cámbialo o pide otro.</p>
      </section>
      <form id="motor-form" class="motor-controls stack-lg">
        <label>Tipo
          <select name="type">
            ${MOTOR_TYPES.map(
              (type) => `<option value="${type}" ${this.motorSettings.type === type ? "selected" : ""}>${MOTOR_TYPE_LABELS[type]}</option>`
            ).join("")}
          </select>
        </label>
        <label for="motor-rarity">Rareza: <output id="motor-rarity-value" for="motor-rarity">${this.motorSettings.rarity} · ${RARITY_LABELS[this.motorSettings.rarity]}</output></label>
        <input id="motor-rarity" name="rarity" type="range" min="0" max="4" step="1" value="${this.motorSettings.rarity}">
        <fieldset>
          <legend>¿Cuántos?</legend>
          <div class="segmented segmented--two">
            ${[1, 2].map(
              (count) => `<label><input type="radio" name="count" value="${count}" ${this.motorSettings.count === count ? "checked" : ""}><span>${count}</span></label>`
            ).join("")}
          </div>
        </fieldset>
        <div class="motor-actions">
          <button class="button button--primary" type="submit">Generar</button>
          <button class="button button--secondary" type="button" data-action="surprise-motors">Sorpréndeme</button>
        </div>
      </form>
      <section class="motor-results stack-lg" aria-live="polite" aria-label="Motores generados">
        ${this.toolMotors.map(motorResultTemplate).join("")}
        <button class="button button--secondary" data-action="another-motors">Otro</button>
      </section>
    `;
  }

  evaluationTemplate() {
    const exercise = this.pendingEvent ? findExercise(this.pendingEvent.exercise_id) : null;
    if (!exercise) return missingSessionTemplate();
    return `
      <section class="evaluation stack-xl">
        <div class="eyebrow">Observa lo ocurrido</div>
        <h1>${escapeHtml(exercise.name)}</h1>
        <form id="evaluation-form" class="stack-lg">
          ${exercise.self_evaluation
            .map(
              (criterion) => `
                <fieldset class="question-card">
                  <legend>${escapeHtml(criterion.question)}</legend>
                  <div class="segmented segmented--three">
                    ${[
                      ["yes", "Sí"],
                      ["sometimes", "A veces"],
                      ["no", "No"]
                    ]
                      .map(([value, label]) => `<label><input type="radio" name="${criterion.id}" value="${value}"><span>${label}</span></label>`)
                      .join("")}
                  </div>
                </fieldset>`
            )
            .join("")}
          <fieldset class="question-card">
            <legend>¿Cómo te resultó la dificultad? (opcional)</legend>
            <div class="segmented segmented--five">
              ${[1, 2, 3, 4, 5].map((number) => `<label><input type="radio" name="perceived_difficulty" value="${number}"><span>${number}</span></label>`).join("")}
            </div>
            <p class="field-help">1 = muy fácil · 5 = muy difícil. No mide calidad artística.</p>
          </fieldset>
          <details class="reflection-note">
            <summary>Guardar un descubrimiento (opcional)</summary>
            <label for="discovery-note">¿Qué te llevas de este intento?</label>
            <textarea id="discovery-note" name="discovery_note" maxlength="240" rows="2" placeholder="Una observación útil para practicar después"></textarea>
          </details>
          <button class="button button--primary" type="submit">Continuar</button>
          <button class="text-button" type="button" data-action="skip-evaluation">Saltar</button>
        </form>
      </section>
    `;
  }

  async decisionTemplate() {
    const item = this.currentPlanItem();
    const exercise = item ? findExercise(item.exercise_id) : null;
    if (!exercise || !this.activeSession) return missingSessionTemplate();
    const stepIndex = exercise.progression_steps.findIndex(
      (step) => step.id === item.progression_step_id
    );
    const nextStep = exercise.progression_steps[stepIndex + 1] ?? null;
    const sessionEvents = await trainingRepository.listEventsForSession(this.activeSession.id);
    const attempts = sessionEvents.filter((event) => event.exercise_id === exercise.id)
      .sort((left, right) => String(right.completed_at).localeCompare(String(left.completed_at)));
    const advice = recommendNextAction({
      perceivedDifficulty: attempts[0]?.perceived_difficulty ?? null,
      completedAttempts: attempts.length,
      stepIndex,
      stepCount: exercise.progression_steps.length,
      canVary: Boolean(exercise.motor_policy?.refreshable)
    });
    return `
      <section class="decision stack-xl">
        <div class="completion-mark" aria-hidden="true">✓</div>
        <div><div class="eyebrow">Ejercicio completado</div><h1>${escapeHtml(exercise.name)}</h1></div>
        <p class="practice-hint">${escapeHtml(advice.message)}</p>
        <button class="button button--primary button--large" data-action="continue-session">Continuar sesión</button>
        <div class="action-grid" aria-label="Opciones de práctica">
          <button class="button button--secondary" data-action="repeat-exercise">Repetir igual</button>
          ${exercise.motor_policy?.refreshable ? '<button class="button button--secondary" data-action="vary-exercise">Variar estímulo</button>' : ""}
          ${stepIndex > 0 ? '<button class="button button--secondary" data-action="simpler-exercise">Más sencillo</button>' : ""}
          ${nextStep ? `<button class="button button--secondary" data-action="harder-exercise">Más difícil: ${escapeHtml(nextStep.label)}</button>` : ""}
        </div>
      </section>
    `;
  }

  async summaryTemplate() {
    if (!this.activeSession) return missingSessionTemplate();
    const events = await trainingRepository.listTrainingEvents();
    const sessionEvents = events.filter((event) => event.session_id === this.activeSession.id);
    const seconds = sessionEvents.reduce(
      (total, event) => total + event.completed_duration_seconds,
      0
    );
    const areas = [...new Set(sessionEvents.map((event) => findExercise(event.exercise_id)?.training_area).filter(Boolean))];
    const itinerary = findItinerary(this.activeSession.itinerary_id);
    const discoveries = sessionEvents.filter((event) => event.discovery_note);
    return `
      <section class="summary stack-xl">
        <div class="completion-mark" aria-hidden="true">✓</div>
        <div>
          <div class="eyebrow">Sesión completada</div>
          <h1>${Math.max(1, Math.round(seconds / 60))} min de práctica</h1>
          <p>${sessionEvents.length} ejercicios · ${areas.map(areaLabel).join(" · ")}</p>
        </div>
        <div class="summary-list">
          ${sessionEvents
            .map((event) => {
              const exercise = findExercise(event.exercise_id);
              return `<div><span>${escapeHtml(exercise?.name ?? event.exercise_id)}</span><span>${Math.max(1, Math.round(event.completed_duration_seconds / 60))} min</span></div>`;
            })
            .join("")}
        </div>
        ${discoveries.length ? `<section class="stack-md"><h2>Descubrimientos de la sesión</h2>
          ${discoveries.map((event) => `<p class="discovery-card">${escapeHtml(event.discovery_note)}</p>`).join("")}
        </section>` : ""}
        ${itinerary ? `<button class="button button--secondary button--large" data-action="return-to-itinerary" data-itinerary-id="${itinerary.id}">Ver siguiente paso</button>` : ""}
        <button class="button button--primary button--large" data-action="finish-session">Volver a Inicio</button>
      </section>
    `;
  }

  async generateToolMotors(surprise = false) {
    const request = surprise
      ? { types: [...AUTOMATIC_MOTOR_TYPES], count: this.motorSettings.count }
      : {
          types: [this.motorSettings.type],
          rarity: this.motorSettings.rarity,
          count: this.motorSettings.count
        };
    this.motorMode = surprise ? "surprise" : "configured";
    this.toolMotors = await this.motorProvider.generate({
      ...request,
      locale: "es",
      history: loadMotorHistory()
    });
    rememberMotors(this.toolMotors);
  }

  async contextualMotorFor(exercise) {
    if (!exercise.motor_policy) return null;
    if (!this.contextualMotors.has(exercise.id)) {
      await this.refreshContextualMotor(exercise);
    }
    return this.contextualMotors.get(exercise.id) ?? null;
  }

  async refreshContextualMotor(exercise) {
    if (!exercise.motor_policy) return;
    const [min, max] = exercise.motor_policy.rarity;
    const [motor] = await this.motorProvider.generate({
      types: exercise.motor_policy.accepted_types,
      rarity: { min, max },
      count: 1,
      locale: "es",
      history: loadMotorHistory()
    });
    this.contextualMotors.set(exercise.id, motor);
    sessionStorage.setItem(CONTEXT_MOTORS_KEY, JSON.stringify([...this.contextualMotors]));
    rememberMotors([motor]);
  }

  bindGlobalActions() {
    this.root.querySelectorAll("[data-route]").forEach((element) => {
      element.addEventListener("click", () => navigate(element.dataset.route));
    });
    this.root.querySelector('[data-action="dismiss-notice"]')?.addEventListener("click", () => {
      this.notice = "";
      this.render();
    });
    this.root.querySelector('[data-action="apply-update"]')?.addEventListener("click", () => {
      if (this.activeSession?.status === "active") {
        this.notice = "La actualización se aplicará al terminar la sesión.";
        this.render();
        return;
      }
      this.updateAction?.();
    });
    this.root.querySelector('[data-action="toggle-sound"]')?.addEventListener("click", () => {
      this.preferences = savePreferences({ sound: !this.preferences.sound });
      this.render();
    });
    this.root.querySelectorAll('[data-action="train"]').forEach((element) => {
      element.addEventListener("click", () => navigate("/session/setup"));
    });
  }

  bindRouteActions(route) {
    if (route === "/home") this.bindHome();
    if (route === "/explore") this.bindExplore();
    if (route.startsWith("/itinerary/")) this.bindItinerary();
    if (route === "/motors") this.bindMotors();
    if (route === "/session/setup") this.bindSetup();
    if (route === "/progress") this.bindProgress();
    if (route.startsWith("/exercise/")) this.bindExercise();
    if (route === "/evaluation") this.bindEvaluation();
    if (route === "/decision") this.bindDecision();
    if (route === "/summary") this.bindSummary();
  }

  bindProgress() {
    this.root.querySelector('[data-action="export-backup"]')?.addEventListener("click", async () => {
      try {
        const backup = await createLocalBackup();
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `gimpro-historial-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      } catch {
        this.notice = "No se pudo generar la copia de seguridad.";
        this.render();
      }
    });
    const picker = this.root.querySelector("#backup-file");
    this.root.querySelector('[data-action="import-backup"]')?.addEventListener("click", () => picker?.click());
    picker?.addEventListener("change", async (event) => {
      const file = event.currentTarget.files?.[0];
      if (!file) return;
      if (file.size > BACKUP_MAX_BYTES) {
        this.notice = "El archivo supera el límite de 10 MB.";
        this.render();
        return;
      }
      try {
        const backup = JSON.parse(await file.text());
        const confirmed = window.confirm("¿Añadir los registros de esta copia a tu historial local? No se sobrescribirá ningún registro existente.");
        if (!confirmed) return;
        const result = await importLocalBackup(backup);
        this.notice = `Importación terminada: ${result.sessions} sesiones y ${result.trainingEvents} ejercicios añadidos; ${result.skipped} registros ya existentes.`;
      } catch (error) {
        this.notice = error instanceof Error ? error.message : "No se pudo importar el historial.";
      }
      this.render();
    });
  }

  bindHome() {
    this.root.querySelectorAll("[data-duration]").forEach((element) => {
      element.addEventListener("click", () => {
        this.preferences = savePreferences({ durationMinutes: Number(element.dataset.duration) });
        this.render();
      });
    });
    this.root.querySelectorAll("[data-focus]").forEach((element) => {
      element.addEventListener("click", () => {
        this.preferences = savePreferences({ focus: element.dataset.focus });
        navigate("/session/setup");
      });
    });
    this.root.querySelector('[data-action="resume-session"]')?.addEventListener("click", () => this.resumeActiveSession());
    this.bindItineraryStartActions();
    this.root.querySelector('[data-action="daily-challenge"]')?.addEventListener("click", (event) => this.createStandaloneSession(event.currentTarget.dataset.exerciseId));
    this.root.querySelector('[data-action="repeat-recent"]')?.addEventListener("click", (event) => {
      this.createStandaloneSession(event.currentTarget.dataset.exerciseId);
    });
  }

  bindItineraryStartActions() {
    this.root.querySelectorAll("[data-action=\"start-itinerary-step\"]").forEach((element) => {
      element.addEventListener("click", () => this.startItineraryStep(element.dataset.itineraryId, element.dataset.stepId));
    });
  }

  bindItinerary() {
    this.bindItineraryStartActions();
    this.root.querySelectorAll("[data-action=\"select-itinerary-step\"]").forEach((element) => {
      element.addEventListener("click", () => {
        const itinerary = findItinerary(element.dataset.itineraryId);
        if (!itinerary?.steps.some((step) => step.id === element.dataset.stepId)) return;
        this.preferences = savePreferences({ itineraryId: itinerary.id, itineraryStepId: element.dataset.stepId });
        this.render();
      });
    });
    this.root.querySelector("[data-action=\"skip-itinerary-step\"]")?.addEventListener("click", (event) => {
      const itinerary = findItinerary(event.currentTarget.dataset.itineraryId);
      if (!itinerary?.steps.some((step) => step.id === event.currentTarget.dataset.stepId)) return;
      this.preferences = savePreferences({ itineraryId: itinerary.id, itineraryStepId: event.currentTarget.dataset.stepId });
      this.render();
    });
    this.root.querySelector("[data-action=\"leave-itinerary\"]")?.addEventListener("click", () => {
      this.preferences = savePreferences({ itineraryId: null, itineraryStepId: null });
      navigate("/itineraries");
    });
  }

  async startItineraryStep(itineraryId, stepId) {
    const itinerary = findItinerary(itineraryId);
    const step = itinerary?.steps.find((item) => item.id === stepId);
    const exercise = step ? findExercise(step.exercise_id) : null;
    if (!itinerary?.modes.includes("solo") || !exercise || !exercise.modes.includes("solo") || exercise.min_players > 1 ||
        (exercise.max_players !== null && exercise.max_players < 1)) return;
    if (this.activeSession?.status === "active" &&
        !window.confirm("Hay una sesión activa. ¿Quieres abandonarla para comenzar este paso?")) return;
    this.preferences = savePreferences({ itineraryId: itinerary.id, itineraryStepId: step.id });
    await this.createStandaloneSession(exercise.id, { id: itinerary.id, stepId: step.id, contentVersion: itinerary.content_version });
  }
  bindExplore() {
    const filter = () => {
      const area = this.root.querySelector("#area-filter").value;
      const mode = this.root.querySelector("#mode-filter").value;
      const filtered = exercises.filter(
        (exercise) =>
          (area === "all" || exercise.training_area === area) &&
          (mode === "all" || exercise.modes.includes(mode))
      );
      this.root.querySelector("#exercise-list").innerHTML = exerciseCards(filtered);
      this.bindExerciseCardActions();
    };
    this.root.querySelector("#area-filter")?.addEventListener("change", filter);
    this.root.querySelector("#mode-filter")?.addEventListener("change", filter);
    this.bindExerciseCardActions();
  }

  bindMotors() {
    const form = this.root.querySelector("#motor-form");
    const readSettings = () => {
      const data = new FormData(form);
      this.motorSettings = {
        type: String(data.get("type")),
        rarity: Number(data.get("rarity")),
        count: Number(data.get("count"))
      };
    };
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      readSettings();
      await this.generateToolMotors(false);
      this.render();
    });
    this.root.querySelector("#motor-rarity")?.addEventListener("input", (event) => {
      const rarity = Number(event.currentTarget.value);
      const output = this.root.querySelector("#motor-rarity-value");
      if (output) output.textContent = `${rarity} · ${RARITY_LABELS[rarity]}`;
    });
    this.root.querySelector('[data-action="surprise-motors"]')?.addEventListener("click", async () => {
      readSettings();
      await this.generateToolMotors(true);
      this.render();
    });
    this.root.querySelector('[data-action="another-motors"]')?.addEventListener("click", async () => {
      await this.generateToolMotors(this.motorMode === "surprise");
      this.render();
    });
  }

  bindExerciseCardActions() {
    this.root.querySelectorAll('[data-action="open-exercise"]').forEach((element) => {
      element.addEventListener("click", () => this.createStandaloneSession(element.dataset.exerciseId));
    });
  }

  bindSetup() {
    this.root.querySelector("#session-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const durationMinutes = Number(data.get("duration"));
      const focus = String(data.get("focus"));
      const mode = String(data.get("mode"));
      this.preferences = savePreferences({ durationMinutes, focus, mode });

      const history = await trainingRepository.listTrainingEvents();
      await this.discardPreviousActiveSession();
      const plan = buildSession({
        durationMinutes,
        focus,
        mode,
        catalog: exercises,
        history,
        seed: crypto.randomUUID()
      });
      this.activeSession = {
        id: crypto.randomUUID(),
        status: "active",
        started_at: new Date().toISOString(),
        completed_at: null,
        current_index: 0,
        stage: "exercise",
        catalog_version: CATALOG_VERSION,
        ...plan
      };
      await this.persistActiveSession();
      navigate(`/exercise/${this.activeSession.exercises[0].exercise_id}`);
    });
  }

  bindExercise() {
    this.root.querySelector('[data-action="start-exercise"]')?.addEventListener("click", (event) => {
      const exercise = findExercise(event.currentTarget.dataset.exerciseId);
      if (!exercise) return;
      this.run = {
        exerciseId: exercise.id,
        status: "running",
        startedAt: Date.now(),
        lastResumedAt: Date.now(),
        elapsedSeconds: 0,
        endsAt: Date.now() + exercise.estimated_duration_seconds * 1000,
        remainingSeconds: exercise.estimated_duration_seconds
      };
      sessionStorage.setItem(ACTIVE_RUN_KEY, JSON.stringify(this.run));
      this.render();
    });
    this.root.querySelector('[data-action="pause-timer"]')?.addEventListener("click", () => this.toggleTimer());
    this.root.querySelector('[data-action="finish-exercise"]')?.addEventListener("click", () => this.finishExercise());
    this.root.querySelector('[data-action="refresh-context-motor"]')?.addEventListener("click", async (event) => {
      const exercise = findExercise(event.currentTarget.dataset.exerciseId);
      if (!exercise) return;
      await this.refreshContextualMotor(exercise);
      this.render();
    });
  }

  bindEvaluation() {
    this.root.querySelector("#evaluation-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      this.saveEvaluation(new FormData(event.currentTarget));
    });
    this.root.querySelector('[data-action="skip-evaluation"]')?.addEventListener("click", () => this.saveEvaluation(null));
  }

  bindDecision() {
    this.root.querySelector('[data-action="continue-session"]')?.addEventListener("click", () => this.continueSession());
    this.root.querySelector('[data-action="repeat-exercise"]')?.addEventListener("click", async () => {
      const item = this.currentPlanItem();
      if (!item) return;
      this.activeSession.stage = "exercise";
      await this.persistActiveSession();
      navigate(`/exercise/${item.exercise_id}`);
    });
    this.root.querySelector('[data-action="vary-exercise"]')?.addEventListener("click", async () => {
      const item = this.currentPlanItem();
      const exercise = item ? findExercise(item.exercise_id) : null;
      if (!exercise?.motor_policy?.refreshable) return;
      await this.refreshContextualMotor(exercise);
      this.activeSession.stage = "exercise";
      await this.persistActiveSession();
      navigate(`/exercise/${exercise.id}`);
    });
    this.root.querySelector('[data-action="simpler-exercise"]')?.addEventListener("click", async () => {
      const item = this.currentPlanItem();
      const exercise = item ? findExercise(item.exercise_id) : null;
      const index = exercise?.progression_steps.findIndex((step) => step.id === item.progression_step_id) ?? -1;
      if (!item || index <= 0) return;
      item.progression_step_id = exercise.progression_steps[index - 1].id;
      this.activeSession.stage = "exercise";
      await this.persistActiveSession();
      navigate(`/exercise/${exercise.id}`);
    });
    this.root.querySelector('[data-action="harder-exercise"]')?.addEventListener("click", async () => {
      const item = this.currentPlanItem();
      const exercise = item ? findExercise(item.exercise_id) : null;
      if (!item || !exercise) return;
      const current = exercise.progression_steps.findIndex((step) => step.id === item.progression_step_id);
      const next = exercise.progression_steps[current + 1];
      if (!next) return;
      item.progression_step_id = next.id;
      this.activeSession.stage = "exercise";
      await this.persistActiveSession();
      navigate(`/exercise/${item.exercise_id}`);
    });
  }

  bindSummary() {
    const leave = (destination) => {
      this.activeSession = null;
      this.run = null;
      this.pendingEvent = null;
      this.contextualMotors.clear();
      [ACTIVE_SESSION_KEY, ACTIVE_RUN_KEY, PENDING_EVENT_KEY, CONTEXT_MOTORS_KEY].forEach((key) => sessionStorage.removeItem(key));
      navigate(destination);
    };
    this.root.querySelector('[data-action="finish-session"]')?.addEventListener("click", () => leave("/home"));
    this.root.querySelector('[data-action="return-to-itinerary"]')?.addEventListener("click", (event) => leave("/itinerary/" + event.currentTarget.dataset.itineraryId));
  }

  async createStandaloneSession(exerciseId, itineraryContext = null) {
    const exercise = findExercise(exerciseId);
    if (!exercise) return;
    await this.discardPreviousActiveSession();
    this.activeSession = {
      id: crypto.randomUUID(),
      status: "active",
      started_at: new Date().toISOString(),
      completed_at: null,
      current_index: 0,
      stage: "exercise",
      catalog_version: CATALOG_VERSION,
      seed: crypto.randomUUID(),
      duration_minutes: Math.ceil(exercise.estimated_duration_seconds / 60),
      planned_duration_seconds: exercise.estimated_duration_seconds,
      focus: exercise.training_area.toLowerCase(),
      mode: "solo",
      ...(itineraryContext ? {
        itinerary_id: itineraryContext.id,
        itinerary_step_id: itineraryContext.stepId,
        itinerary_version: itineraryContext.contentVersion
      } : {}),
      exercises: [
        {
          order: 1,
          exercise_id: exercise.id,
          progression_step_id: exercise.progression_steps[0].id,
          planned_duration_seconds: exercise.estimated_duration_seconds,
          reasons: ["selección directa"]
        }
      ]
    };
    await this.persistActiveSession();
    navigate(`/exercise/${exercise.id}`);
  }

  resumeTimer() {
    const update = () => {
      if (!this.run || this.run.status !== "running") return;
      this.run.remainingSeconds = Math.max(0, Math.ceil((this.run.endsAt - Date.now()) / 1000));
      const timer = this.root.querySelector("[data-timer]");
      if (timer) timer.textContent = formatTime(this.run.remainingSeconds);
      if (this.run.remainingSeconds === 0) this.finishExercise();
    };
    update();
    this.timerId = window.setInterval(update, 250);
  }

  stopTimer() {
    if (this.timerId) window.clearInterval(this.timerId);
    this.timerId = null;
  }

  toggleTimer() {
    if (!this.run) return;
    if (this.run.status === "running") {
      this.run.remainingSeconds = Math.max(0, Math.ceil((this.run.endsAt - Date.now()) / 1000));
      this.run.elapsedSeconds += Math.max(0, Math.round((Date.now() - this.run.lastResumedAt) / 1000));
      this.run.status = "paused";
      this.stopTimer();
    } else {
      this.run.status = "running";
      this.run.lastResumedAt = Date.now();
      this.run.endsAt = Date.now() + this.run.remainingSeconds * 1000;
    }
    sessionStorage.setItem(ACTIVE_RUN_KEY, JSON.stringify(this.run));
    this.render();
  }

  async finishExercise() {
    if (!this.run || !this.activeSession || this.isFinishing) return;
    this.isFinishing = true;
    const item = this.currentPlanItem(this.run.exerciseId);
    const exercise = findExercise(this.run.exerciseId);
    if (!item || !exercise) { this.isFinishing = false; return; }
    const activeSegment = this.run.status === "running"
      ? Math.max(0, Math.round((Date.now() - this.run.lastResumedAt) / 1000))
      : 0;
    const elapsed = Math.max(1, this.run.elapsedSeconds + activeSegment);
    this.pendingEvent = {
      id: crypto.randomUUID(),
      session_id: this.activeSession.id,
      exercise_id: exercise.id,
      progression_step_id: item.progression_step_id,
      started_at: new Date(this.run.startedAt).toISOString(),
      completed_at: new Date().toISOString(),
      planned_duration_seconds: item.planned_duration_seconds,
      completed_duration_seconds: Math.min(elapsed, item.planned_duration_seconds),
      skills: [exercise.primary_skill, ...exercise.secondary_skills],
      self_evaluation: null,
      perceived_difficulty: null,
      discovery_note: null,
      outcome: "completed",
      content_version: exercise.content_version
    };
    this.activeSession.stage = "evaluation";
    await this.persistActiveSession();
    this.pendingEvent = await trainingRepository.saveTrainingEvent(this.pendingEvent);
    this.run = null;
    sessionStorage.removeItem(ACTIVE_RUN_KEY);
    sessionStorage.setItem(PENDING_EVENT_KEY, JSON.stringify(this.pendingEvent));
    this.isFinishing = false;
    navigate("/evaluation");
  }

  async saveEvaluation(formData) {
    if (!this.pendingEvent || this.savingEvaluation) return;
    this.savingEvaluation = true;
    const exercise = findExercise(this.pendingEvent.exercise_id);
    if (!exercise) { this.savingEvaluation = false; return; }
    this.pendingEvent.self_evaluation = Object.fromEntries(
      exercise.self_evaluation.map((criterion) => [
        criterion.id,
        formData?.get(criterion.id) ?? null
      ])
    );
    const perceived = formData?.get("perceived_difficulty");
    this.pendingEvent.perceived_difficulty = perceived == null ? null : Number(perceived);
    const discovery = String(formData?.get("discovery_note") ?? "").trim().slice(0, 240);
    this.pendingEvent.discovery_note = discovery || null;
    await trainingRepository.saveTrainingEvent(this.pendingEvent);
    this.pendingEvent = null;
    sessionStorage.removeItem(PENDING_EVENT_KEY);
    this.activeSession.stage = "decision";
    await this.persistActiveSession();
    this.savingEvaluation = false;
    navigate("/decision");
  }

  async continueSession() {
    if (!this.activeSession) return;
    const isLast = this.activeSession.current_index >= this.activeSession.exercises.length - 1;
    if (isLast) {
      this.activeSession.status = "completed";
      this.activeSession.stage = "summary";
      this.activeSession.completed_at = new Date().toISOString();
      const itinerary = findItinerary(this.activeSession.itinerary_id);
      if (itinerary && this.preferences.itineraryId === itinerary.id &&
          this.preferences.itineraryStepId === this.activeSession.itinerary_step_id) {
        this.preferences = savePreferences({ itineraryStepId: nextItineraryStepId(itinerary, this.activeSession.itinerary_step_id) });
      }
      await this.persistActiveSession();
      navigate("/summary");
      return;
    }
    this.activeSession.current_index += 1;
    this.activeSession.stage = "exercise";
    await this.persistActiveSession();
    const item = this.currentPlanItem();
    navigate(`/exercise/${item.exercise_id}`);
  }

  async discardPreviousActiveSession() {
    if (this.activeSession?.status === "active") {
      this.activeSession.status = "abandoned";
      await trainingRepository.saveSession(this.activeSession);
    }
    this.run = null;
    this.pendingEvent = null;
    this.contextualMotors.clear();
    [ACTIVE_RUN_KEY, PENDING_EVENT_KEY, CONTEXT_MOTORS_KEY].forEach((key) => sessionStorage.removeItem(key));
  }

  resumeActiveSession() {
    if (!this.activeSession || this.activeSession.status !== "active") return;
    if (this.pendingEvent || this.activeSession.stage === "evaluation") return navigate("/evaluation");
    if (this.activeSession.stage === "decision") return navigate("/decision");
    const item = this.currentPlanItem();
    if (item) navigate(`/exercise/${item.exercise_id}`);
  }

  currentPlanItem(exerciseId = null) {
    if (!this.activeSession) return null;
    if (exerciseId) {
      return this.activeSession.exercises.find((item) => item.exercise_id === exerciseId) ?? null;
    }
    return this.activeSession.exercises[this.activeSession.current_index] ?? null;
  }

  async persistActiveSession() {
    if (!this.activeSession) return;
    this.activeSession = await trainingRepository.saveSession(this.activeSession);
    sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(this.activeSession));
  }
}

function restoreSnapshot(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function restoreActiveSession() {
  return restoreSnapshot(ACTIVE_SESSION_KEY);
}

function headerTemplate(soundEnabled) {
  return `
    <header class="topbar">
      <button class="brand" data-route="/home" aria-label="Ir a Inicio"><span>G</span> Gimpro <small>beta</small></button>
      <button class="icon-button" data-action="toggle-sound" aria-label="${soundEnabled ? "Silenciar sonidos" : "Activar sonidos"}" aria-pressed="${soundEnabled}">${soundEnabled ? "Sonido" : "Silencio"}</button>
    </header>`;
}

function noticeTemplate(message, canUpdate) {
  return `<aside class="notice" role="status"><span>${escapeHtml(message)}</span><div>${canUpdate ? '<button data-action="apply-update">Actualizar</button>' : ""}<button data-action="dismiss-notice" aria-label="Cerrar aviso">×</button></div></aside>`;
}

function navigationTemplate(route) {
  return `
    <nav class="bottom-nav" aria-label="Navegación principal">
      ${[
        ["/home", "Inicio"],
        ["/explore", "Explorar"],
        ["/motors", "Motores"],
        ["/progress", "Progreso"]
      ]
        .map(([path, label]) => `<button data-route="${path}" ${route === path ? 'aria-current="page"' : ""}>${label}</button>`)
        .join("")}
    </nav>`;
}

function focusCards() {
  return [
    ["body", "Cuerpo", "Presencia, energía y espacio"],
    ["mind", "Mente", "Agilidad, asociación y memoria"],
    ["character", "Personaje", "Cuerpo, voz y conducta"],
    ["scene", "Escena", "PROL, realidad y consecuencias"]
  ]
    .map(
      ([focus, title, description]) => `
        <button class="focus-card" data-focus="${focus}">
          <strong>${title}</strong><span>${description}</span>
        </button>`
    )
    .join("");
}

function exerciseCards(list) {
  if (list.length === 0) return '<p class="empty-inline">No hay ejercicios para estos filtros.</p>';
  return list
    .map(
      (exercise) => `
        <article class="exercise-card">
          <div class="exercise-card__meta"><span>${areaLabel(exercise.training_area)}</span><span>${Math.round(exercise.estimated_duration_seconds / 60)} min</span></div>
          <h2>${escapeHtml(exercise.name)}</h2>
          <p>${escapeHtml(exercise.short_description)}</p>
          <button class="text-button" data-action="open-exercise" data-exercise-id="${exercise.id}">Entrenar →</button>
        </article>`
    )
    .join("");
}

function runningTemplate(exercise, remainingSeconds, motor) {
  return `
    <section class="running-view">
      <div class="eyebrow">${escapeHtml(exercise.name)}</div>
      <div class="timer" data-timer aria-label="Tiempo restante">${formatTime(remainingSeconds)}</div>
      ${motor ? contextualMotorTemplate(motor, exercise.id, true) : ""}
      <p class="running-prompt">${escapeHtml(exercise.focus)}</p>
      <div class="running-actions">
        <button class="button button--secondary" data-action="pause-timer">${remainingSeconds > 0 ? "Pausa / continuar" : "Continuar"}</button>
        <button class="text-button" data-action="finish-exercise">Terminar</button>
      </div>
    </section>`;
}

function motorResultTemplate(motor) {
  return `
    <article class="motor-result">
      <div class="motor-result__meta"><span>${MOTOR_TYPE_LABELS[motor.type]}</span><span>Rareza ${motor.rarity}</span></div>
      <p>${escapeHtml(motor.text)}</p>
    </article>`;
}

function contextualMotorTemplate(motor, exerciseId, compact = false) {
  return `
    <aside class="contextual-motor ${compact ? "contextual-motor--compact" : ""}" aria-label="Motor opcional">
      <div>
        <span>${MOTOR_TYPE_LABELS[motor.type]}</span>
        <strong>${escapeHtml(motor.text)}</strong>
      </div>
      <button class="text-button" data-action="refresh-context-motor" data-exercise-id="${exerciseId}">Otro motor</button>
    </aside>`;
}

function missingSessionTemplate() {
  return `<section class="empty-state stack-lg"><h1>No hay una sesión activa</h1><p>Vuelve a Inicio para crear una sesión.</p><button class="button button--primary" data-route="/home">Ir a Inicio</button></section>`;
}

function notFoundTemplate() {
  return `<section class="empty-state stack-lg"><h1>No encontramos esa pantalla</h1><button class="button button--primary" data-route="/home">Ir a Inicio</button></section>`;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
