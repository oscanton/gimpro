# H0 — Cierre de especificación para la siguiente evolución de GIMPRO

Estado (actualizado el 2026-12-15): **especificación aprobada; H1 y parte de H2 implementados y validados en `main`; H3 en implementación piloto (sin validación pedagógica); H4–H6 pendientes**.
Fecha: 2026-12-10. Base: `main`, decisiones V0 (2026-11-15/16).
Este documento registra las decisiones confirmadas en el cuestionario de 50 preguntas y las seis aclaraciones posteriores; las secciones finales contienen la actualización posterior de implementación.

## 1. Objetivo y límites

Convertir GIMPRO en una práctica recurrente con itinerarios flexibles, personalización determinista, evaluación no artística y herramientas colectivas desde un único dispositivo. Público prioritario: improvisadores intermedios sin excluir principiantes. Mantener solo, pareja y grupo; sesiones rápidas 5/10/20 minutos; JavaScript vanilla, PWA, offline y sin IA obligatoria.

Priorizar calidad pedagógica, ampliación validada del catálogo de 20 a 30–40 ejercicios (especialmente cuerpo/espacio), escucha y aceptación colectiva. No adelantar Catch/Match/Theatresports, IA remota, grabación de voz ni múltiples idiomas. Instrucciones habladas y temas intercambiables quedan posteriores.

## 2. Registro de decisiones confirmadas

- **D01 Continuidad:** en Home, sesión interrumpida recuperable tiene prioridad sobre continuación del itinerario; después acceso a «Entréname» siempre visible. No duplicar eventos ni convertir pausas en abandonos.
- **D02 Evaluación:** dificultad percibida de 1 a 5 y pregunta observable opcional; ambas omitibles y almacenadas separadamente, `null` significa ausencia de respuesta. No medir talento. UX propuesta pendiente de validación: captura mínima al cerrar ejercicio y reflexión consolidada al cerrar sesión.
- **D03 Progresión:** propuesta explicable por historial y dificultad percibida, nunca aumento automático sin confirmación; un paso significativo por vez. La dificultad alta debe ofrecer repetir, simplificar o cambiar. Los umbrales exactos son hipótesis calibrables, no decisiones cerradas.
- **D04 Itinerarios:** orden pedagógico recomendado, pero libre: saltar, repetir y abandonar sin desbloqueos ni castigos. IDs estables, independencia de locale, continuidad entre sesiones.
- **D05 Constructor grupal:** desde un solo móvil, seleccionar/reordenar ejercicios, tiempos, pausas y variantes compatibles. Sin cuentas de participantes, sincronización entre móviles ni puntuación artística.
- **D06 Motores contextuales:** proveedor local existente enriquecido con contexto e historial de preferencias. Preferencia explícita no equivale a frecuencia de uso. Respetar `motor_policy`, máximo dos motores, anti-repetición, funcionamiento offline y contrato actual de salida.

## 3. Contratos y compatibilidad: trabajo de diseño obligatorio antes de H1

- Revisar `data/schema/exercise.schema.json`, `data/exercises.json` y modelo de `TrainingEvent`; separar `perceived_difficulty` (1..5 o null) de evaluación observable. Preservar lectura de eventos V0 sin ese campo.
- Revisar `TrainingSession` y stores IndexedDB `sessions` / `training_events` (v1): definir si el itinerario se deriva de eventos o necesita estado persistente; solo entonces diseñar migración versionada y pruebas. No inventar stores antes de revisar implementación.
- Modelar itinerarios como contenido declarativo versionado y con identificadores estables; distinguir avance sugerido de ejercicio ejecutado. Mantener selección libre y sesiones existentes inmutables.
- Extender el constructor determinista actual sin alterar restricciones obligatorias de modalidad, número de participantes, seguridad, estado publicado y presupuesto temporal. Explicar razones de selección y propuesta de progresión.
- Para sesiones manuales grupales, evaluar si pausas y variantes pueden representarse con el modelo actual de elementos de sesión; evitar motor paralelo.
- Para Motores, reutilizar `src/core/motors/localProvider.js`, `data/motors/es.json`, `motor_policy` y el historial local acotado. Diferenciar preferencias explícitas y recientes; no introducir LLM.
- Mantener `src/core/` independiente de DOM y persistencia, y separar UI, dominio, datos e infraestructura.

## 4. Backlog ordenado por dependencias

| ID | Hito | Tarea | Aceptación mínima |
| --- | --- | --- | --- |
| H0-01 | H0 | Documentar D01–D06 y conflictos con V0 | Registro trazable y sin atribuir implementación |
| H0-02 | H0 | Especificar flujos de Home, fin de ejercicio y resumen | Estados vacíos, activos, interrumpidos y omitidos |
| H0-03 | H0 | Diseñar contratos/migraciones y pruebas | Compatibilidad de datos V0 verificada antes de programar |
| H0-04 | H0 | Reconciliar roadmap y validación | Dependencias y umbrales de salida claros |
| H1-01 | H1 | Recuperar sesión y continuidad | Sin pérdida ni duplicación tras recarga |
| H1-02 | H1 | Dificultad 1–5, observación opcional, resumen | Null preservado; sin nota artística |
| H2-01 | H2 | Reglas de recomendación/progresión | Deterministas, explicables y con confirmación |
| H2-02 | H2 | Manejo de dificultad alta y ausencia de datos | Repetir, variar, simplificar o sustituir |
| H3-01 | H3 | Itinerarios declarativos y avance flexible | Saltar/repetir sin bloquear; IDs/versiones estables |
| H3-02 | H3 | Home con prioridades de continuidad | Recuperar > itinerario > iniciar libre |
| H4-01 | H4 | Auditar 20 ejercicios y ampliar a 30–40 | Foco, progresión, seguridad y fuente revisados |
| H4-02 | H4 | Constructor grupal manual | Orden, tiempos, pausas, variantes, un dispositivo |
| H5-01 | H5 | Contextualizar Motores con preferencias | Compatible, offline, sin saturación semántica |
| H5-02 | H5 | Pulir UX móvil y resumen | Inicio rápido y controles accesibles |
| H6-01 | H6 | Piloto individual y colectivo | Evidencia pedagógica y UX; informe de hallazgos |

H4 de contenido puede avanzar en paralelo cuando se congelen contratos. Cada entrega incluye validación continua; H6 no sustituye pruebas previas.

## 5. Criterios de aceptación transversales

1. **Continuidad:** recuperar sesión interrumpida sin duplicados; la navegación conserva «Entréname».
2. **Evaluación:** escala 1–5 opcional, pregunta observable opcional, `null` distinto de `false`; sin calificación artística.
3. **Progresión:** propuesta basada en historial + dificultad percibida, confirmación obligatoria, máximo un paso, fallback cuando no existe siguiente paso.
4. **Itinerarios:** orden sugerido, no bloqueante; repetir/saltar/abandonar; recuperación tras recarga.
5. **Grupo:** desde un móvil; orden, duración, pausas y variantes compatibles; no dependencia de conexión.
6. **Motores:** respeto de políticas de ejercicio, elecciones explícitas, anti-repetición y salida local válida.
7. **Contenido:** ejercicios con competencia principal, criterio observable, variantes/progresión significativa, seguridad y procedencia.
8. **Regresión:** `pnpm check`, `pnpm test:e2e`, pruebas de offline y accesibilidad; sin pérdida de historial.
9. **Piloto:** mantener umbrales vigentes de `docs/10-testing-and-validation.md` (mediana inicio ≤30 s, ≥70 % sesiones completas, ≥80 % consigna sin ayuda, ≥70 % utilidad ≥4/5, ≥30 % repetición voluntaria, cero pérdidas críticas, 100 % flujos offline CI). Pruebas iniciales del propietario no sustituyen validación con improvisadores reales.

## 6. Documentación a reconciliar antes de implementar

**P0:** `docs/11-open-decisions.md`, `docs/02-functional-specification.md`, `docs/03-training-model.md`, `docs/06-data-and-content-model.md`, `docs/12-session-builder.md`, `docs/04-ux-and-information-architecture.md`, `docs/09-roadmap.md`, `docs/10-testing-and-validation.md`.

**P1:** `docs/13-wireframes.md`, `docs/18-motor-generator.md`, `docs/07-motivation-and-progress.md`, `docs/05-technical-architecture.md` (solo si cambia contrato arquitectónico), ADRs necesarios.

Este documento es el punto de conciliación: no modifica retrospectivamente el comportamiento V0. Cuando se programe cada hito, actualizar simultáneamente la especificación vigente correspondiente y las pruebas.

## 7. Cuestiones abiertas de implementación (no bloquean cierre de planificación H0)

- Umbrales exactos y ventana temporal para recomendar dificultad.
- Forma persistente mínima del avance de itinerarios.
- Semántica de pausas y variantes en sesiones manuales.
- Dónde se solicita la evaluación sin interrumpir el juego.
- Pesos de preferencias contextuales de Motores y su reversibilidad.
- Calibración visual del tema teatral contemporáneo.

Se resolverán con inspección de contratos, pruebas y evidencia de uso, no mediante nueva arquitectura preventiva.

## 8. Condición de cierre

**H0 documental:** decisiones y alcance consolidados; backlog y criterios definidos. **H0 técnico:** requiere ejecutar y registrar baseline de pruebas y validar contratos/migraciones antes de iniciar H1. Este archivo no certifica que las pruebas hayan pasado.

No hay cambios funcionales ni de código en este hito.

## 9. Estado posterior al benchmark (rama de desarrollo, 2026-12-13)

La PR #4 inicialmente propuso implementar H1-01, H1-02 y una primera parte de H2 reutilizando los stores existentes, sin modificar la versión de IndexedDB por estos campos opcionales. La integración con la PR #3 adopta IndexedDB v2 por la identidad local y su migración, no por el feedback. Alcance: recuperar la sesión activa, persistir ejecución y evaluación pendiente durante recargas, registrar dificultad percibida y observaciones textuales opcionales, y sugerir pasos de repetición, variación o simplificación. Las recomendaciones se basan en hechos registrados y requieren elección explícita. El reto diario local opcional se adelanta desde V0.5 como experimento UX independiente, sin gamificación. En diciembre de 2026 la integración fue completada en `main`; el alcance técnico se verificó por CI, pero la eficacia pedagógica sigue pendiente de piloto.

## 10. Consolidación de ramas (2026-12-15)

Se combinan las propuestas de H0 (#2), base local preparada para cuentas (#3) y ciclo de práctica (#4) sobre los contratos existentes. La versión operativa se consolidó en `main` el 2026-12-15; las ramas anteriores representan historial de desarrollo, no productos alternativos. La adaptación de dificultad continúa como recomendación de usuario, nunca como juicio artístico. En el cierre de ejercicio se escribe el evento en IndexedDB antes de pasar a evaluación, preservando el mismo ID para la evaluación posterior. Integración validada en el commit `f452e12536061ed74c08685552002cf34d6a8867`: CI de rama 49654341321, CI de `main` 49654659012 y Pages 49654658951, todos exitosos. La validación pedagógica con usuarios no se ha realizado.


## 11. H3 — Primera entrega de itinerarios (rama de desarrollo, 2026-12-15)

H3-01/H3-02 se aborda con tres recorridos individuales de cuatro pasos, IDs estables, catálogo declarativo y validación de referencias. La elección actual se almacena como preferencia pequeña y el número de pasos practicados se **deriva** de eventos de sesiones con metadatos de itinerario. Saltar no simula un evento, repetir no asigna nota y salir no elimina el historial. Home conserva acceso rápido a Entréname y prioriza sesiones interrumpidas; itinerarios son una vía opcional. Se reutiliza `TrainingSession`, su recuperación y sus eventos; no se crea un segundo constructor. La integración depende de CI, pruebas offline/accesibilidad y posterior validación pedagógica. El alcance colectivo sigue en H4.
