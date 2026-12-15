# H0 — Auditoría técnica de contratos y baseline (2026-12-11)

Estado del informe original (2026-12-11): **revisión estática realizada; baseline de ejecución pendiente**. Rama entonces auditada: `main` posterior a PR #1. Sin cambios de código. **Actualización al 2026-12-15 al final de este documento.**

## Evidencia inspeccionada

- `src/storage/db.js`: IndexedDB `gimpro` v1, stores `sessions` y `training_events`; persistencia por `put`; consultas y ordenación.
- `src/ui/app.js`: flujo sesión/ejercicio/evaluación/decisión/resumen, temporizador, recuperación, historial, Motores.
- `src/core/sessionBuilder.js`: selección determinista, filtros y puntuaciones.
- `src/core/motors/localProvider.js`: proveedor local con filtros, rareza, anti-repetición.
- `data/schema/exercise.schema.json`: contrato de catálogo y evaluación.
- `package.json`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `playwright.config.js`: comandos y configuración de validación.
- `docs/12-session-builder.md`, `docs/19-h0-evolution-plan.md`: especificación y acuerdos.

## Hallazgos priorizados

**H0-T01 / Alta — recuperación de sesión no durable.** `restoreActiveSession()` lee únicamente `sessionStorage`, aunque `persistActiveSession()` también escribe IndexedDB. El estado de ejecución `run` no se restaura. El cierre de pestaña o recarga en ejecución puede perder continuidad. Para H1: recuperación desde IndexedDB con estado de ejecución explícito y tests de recarga/cierre.

**H0-T02 / Alta — ventana de pérdida de evento.** `finishExercise()` deja `pendingEvent` en memoria y `saveTrainingEvent()` se llama solo desde `saveEvaluation()`. Una recarga entre fin de ejercicio y evaluación pierde el evento no persistido. Para H1: guardar evento completado con evaluación nula de forma inmediata y actualizarlo por ID al evaluar; definir idempotencia.

**H0-T03 / Media — discrepancias constructor/especificación.** `buildSession()` filtra `status`, `modes`, duración y pasos, pero no valida explícitamente `min_players/max_players`; no incorpora todas las ponderaciones documentadas en `docs/12-session-builder.md`; inicia en primer paso sin selección histórica; fija tres ejercicios en 20 min; exige área `SCENE` pero no garantiza integración pedagógica. Antes de H2: reconciliar reglas, testear filtros y casos límite, evitar cambios silenciosos de comportamiento.

**H0-T04 / Media — esquema de evaluación.** `self_evaluation` del ejercicio es una lista de criterios observables; el evento usa objeto de respuestas o null. D02 necesita `perceived_difficulty: 1..5|null` separado de observaciones. No se requiere necesariamente nuevo store ni subida de DB_VERSION para añadir un campo opcional; sí lectura compatible, validación y tests con eventos antiguos.

**H0-T05 / Media — sesiones grupales.** El modelo actual representa ejercicios y duraciones pero no pausas ni variantes manuales; evaluar extensión de los elementos de sesión sin duplicar motor. Mantener compatibilidad con planes V0.

**H0-T06 / Baja — Motores.** Proveedor local reutilizable; añadir preferencias explícitas sin confundirlas con historial anti-repetición, preservar `generate()` y el contrato de salida.

## Baseline de ejecución: no certificado

La ejecución local `git clone` no pudo completarse por fallo DNS de acceso a github.com en el entorno de ejecución. La consulta de estados de commit mediante conector no devolvió estados; ello **no demuestra** éxito ni fracaso de GitHub Actions. Por tanto no se han ejecutado ni certificado `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test:e2e`, pruebas de offline ni accesibilidad. La configuración de CI sí contempla validación de contenido, lint, unitarias, build y E2E Chromium/WebKit.

### Comprobación reproducible pendiente

En checkout limpio de `main` con Node 24 y pnpm 11.25.0:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm exec playwright install --with-deps chromium webkit
pnpm test:e2e
```

Guardar SHA, versión de Node/pnpm, logs, número de pruebas, fallos y resultados de offline/accesibilidad. Confirmar workflows de CI y Pages en GitHub Actions. Ejecutar pruebas de migración con base v1 real/simulada antes de cualquier cambio de persistencia.

## Decisión de diseño recomendada para H1

- Reutilizar stores existentes y `saveSession`/`saveTrainingEvent`; no crear stores nuevos sin necesidad.
- Añadir `perceived_difficulty` opcional y preservar `null` y respuestas históricas.
- Persistir fin de ejercicio antes de navegar a evaluación y actualizar por ID; probar doble click/recarga.
- Separar reanudación de sesión de reanudación del temporizador; definir pausa segura tras recarga.
- Mantener `src/core/` independiente de DOM/IndexedDB.

## Puerta de salida H0

- [x] Revisión estática de contratos principales.
- [x] Hallazgos priorizados y plan de corrección.
- [ ] Baseline real de tests registrado.
- [ ] CI/Pages comprobados con resultados verificables.
- [ ] Casos de compatibilidad/migración probados.
- [ ] Documentación funcional vigente reconciliada con `docs/19-h0-evolution-plan.md`.

**Conclusión:** H0 técnico no puede declararse cerrado aún. H1 puede diseñarse, pero no debería integrarse en `main` hasta registrar baseline y pruebas de compatibilidad.


## Estado tras la consolidación — 2026-12-15

Este informe conserva sus hallazgos históricos. La rama `main` incorpora después las PR #2, #3 y #4 en el commit `f452e12536061ed74c08685552002cf34d6a8867`. Las verificaciones CI en PR (run 49654341321) y `main` (run 49654659012) finalizaron correctamente, al igual que GitHub Pages (run 49654658951). CI incluye validación, lint, unitarias, compilación y E2E Chromium/WebKit, incluida migración v1→v2 simulada.

- **H0-T01:** recuperación de sesiones activas desde IndexedDB; temporizador en misma pestaña desde estado transitorio. Reapertura completa del reloj sin estado temporal sigue fuera de alcance.
- **H0-T02:** al terminar ejercicio, evento escrito en IndexedDB antes de evaluación; el mismo ID se actualiza al responder. La evaluación pendiente se reconstruye desde la base si la pestaña se cierra.
- **H0-T03:** mejora parcial del historial/variedad; faltan comprobación estricta de número de participantes en el constructor y reconciliación de ponderaciones documentadas.
- **H0-T04:** dificultad percibida nullable e independiente de criterios escénicos; compatibilidad con eventos antiguos.
- **H0-T05 y H0-T06:** constructor grupal manual y preferencias explícitas de Motores aún pendientes.

La baseline técnica automatizada queda registrada. No equivale a validar eficacia escénica: sigue pendiente el piloto con improvisadores reales. La lista de decisiones abiertas vive en `docs/11-open-decisions.md` y `docs/19-h0-evolution-plan.md`.
