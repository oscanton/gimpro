# 11. Registro de decisiones V0

Decisiones aprobadas el **2026-11-15** y ampliadas el **2026-11-16**. Este
documento registra la línea base de V0 y las decisiones posteriores a v0.1.0.

## Producto

- [x] `Gimpro` será el nombre visible de V0, identificado como beta.
- [x] El reto periódico queda en V0.5.
- [x] Favoritos queda en V0.5; V0 ofrece “Repetir reciente”.
- [x] El modo grupo no tiene entrada propia: es un filtro de modalidad.

## UX

- [x] Navegación persistente: Inicio, Explorar, Motores y Progreso. Inicio contiene Entréname, Entrenar habilidad y Explorar ejercicios.
- [x] Estilo minimalista deportivo con detalles teatrales.
- [x] “Más difícil” avanza al siguiente paso de progresión significativo del mismo ejercicio.
- [x] La autoevaluación es breve, visible y omitible; una omisión se registra como `null`.

## Contenido

- [x] Taxonomía aprobada como `taxonomy-v0.1`; PERFORMANCE queda reservada para V1.
- [x] Aprobados los diez entrenadores V0.
- [x] Dos ejercicios por entrenador y al menos tres progresiones por ejercicio.
- [x] Atribución mediante tipo, título, autor, URL, licencia, adaptación y fecha de revisión.

## Técnica

- [x] JavaScript vanilla, ES Modules y JSDoc con `@ts-check`.
- [x] Hash routing ligero.
- [x] IndexedDB para sesiones y eventos; `localStorage` para preferencias y el historial acotado de motores.
- [x] Librería mínima `idb` con versiones y migraciones explícitas.
- [x] Vitest + fake-indexeddb para unidades; Playwright para flujos, PWA y offline; axe-core para accesibilidad.
- [x] Vite + pnpm + `vite-plugin-pwa` en modo `injectManifest`.

## Motores (posterior a v0.1.0)

- [x] Motor es una capacidad transversal y no un entrenador adicional.
- [x] Proveedor local curado/procedural, español inicial y funcionamiento sin IA.
- [x] Rareza 0–4 con perfil automático aproximado 30 % realista / 70 % raro.
- [x] Máximo dos motores simultáneos y `style` solo bajo petición explícita.
- [x] Historial local con anti-repetición y relajación progresiva.
- [x] Herramienta propia e integración solo en ejercicios compatibles.
- [x] Contrato de proveedor estable para una integración LLM futura.

## Validación

- [x] Dos rondas: cinco usuarios de usabilidad y doce improvisadores durante catorce días.
- [x] Métricas y umbrales definidos en `docs/10-testing-and-validation.md`.
- [x] Exportación local explícita de JSON anonimizado y resumen legible; sin envío automático.

## Convención de dificultad

- `difficulty` es una estimación normalizada de 1 a 5.
- `progression_steps` es la secuencia pedagógica propia del ejercicio y puede contener entre tres y siete pasos.
- La interfaz muestra etiquetas descriptivas y no una supuesta nota de talento.

## Preparación para cuentas futuras (2026-12-11)

- [x] ADR-005: identidad local y persistencia versionada sin login.
- [x] Repositorio de entrenamiento desacoplado de la UI.
- [x] Copia personal exportable/importable e idempotente, sin backend.
- [ ] Autenticación y vínculo explícito de historial (futuro).
- [ ] Sincronización, RLS, conflictos y bajas (futuro).


## Decisiones pendientes tras consolidación — 2026-12-15

Las siguientes son **preguntas de producto abiertas**, no acuerdos aprobados. El código publicado en `main` conserva la arquitectura local-first.

| ID | Decisión pendiente | Recomendación a contrastar |
| --- | --- | --- |
| P01 | ¿Cuándo registrar dificultad y observación? | Pregunta observable y dificultad opcionales al cerrar ejercicio; una reflexión global solo al terminar sesión. Validar fricción antes de cambiar. |
| P02 | ¿Cuántas ejecuciones y qué ventana histórica activan una propuesta de progresión? | Umbrales de dificultad percibida conservadores y razonamiento visible; contar ejecución entre sesiones y mantener confirmación explícita. |
| P03 | ¿Cómo modelar avance en itinerarios libres? | Catálogo declarativo versionado con avance sugerido derivable de eventos y estado mínimo de continuación; sin bloqueos. |
| P04 | ¿Cómo representar pausas y variantes en sesiones manuales grupales? | Extender los elementos de la sesión existente; definir tamaño real de grupo para aplicar min/max y seguridad. |
| P05 | ¿Qué significado tienen preferencias positivas/negativas de Motores? | Diferenciar elección explícita y exposiciones recientes, con pesos reversibles; sin IA. |
| P06 | ¿Qué 10–20 ejercicios adicionales aportan más transferencia? | Auditar los 20 actuales antes de ampliar a 30–40; priorizar cuerpo/espacio, escucha y aceptación colectiva. |
| P07 | ¿Cuándo iniciar cuentas y sincronización? | Mantener invitado offline y copias JSON; posponer backend/autenticación hasta demostrar necesidad en piloto. |
| P08 | ¿Cómo calibrar la UX y la identidad visual? | Prototipos mobile-first: Home, final de ejercicio, resumen y reto, con pruebas reales; sin gamificación agresiva. |
| P09 | ¿Cuándo cerrar la versión y crear nueva etiqueta? | Etiquetar release posterior al piloto y checklist de calidad; `main` sigue siendo fuente técnica de verdad. |

Validación obligatoria: pruebas técnicas y sesiones con improvisadores, según `docs/10-testing-and-validation.md`. Registrar aprobación y actualizar contratos antes de implementar cada decisión.


## Experimento H3 propuesto — 2026-12-15

**P03 (decisión de implementación provisional; validación pedagógica pendiente):** el avance visible de itinerarios se deriva de `TrainingSession.itinerary_id`, `itinerary_step_id` y sus eventos completados. La única selección adicional se guarda como preferencia pequeña. No hay nuevo store ni versión de IndexedDB. El usuario puede elegir un paso anterior, saltar o salir libremente. Se crean inicialmente tres itinerarios **individuales** a modo de piloto. El salto sin ejecución no cuenta como práctica. Tras un ejercicio se sugiere el siguiente paso, sin desbloqueos ni valoración artística.

Queda por decidir tras pruebas con improvisadores si se mantiene un cursor explícito en preferencias o se deriva totalmente del historial, cuánta repetición es pedagógicamente conveniente y cómo extender el modelo a itinerarios de pareja y grupo. Las demás decisiones P01–P02 y P04–P09 permanecen abiertas.
