# 09. Roadmap

## Fase 0 — Especificación

- [x] cerrar alcance;
- [x] cerrar modelo de ejercicio;
- [x] cerrar taxonomía;
- [x] definir wireframes;
- [x] decidir estrategia de persistencia;
- [x] aprobar ADRs;
- [x] definir constructor de sesiones y validación de contenido.

## V0 — Gym

- 10 entrenadores;
- motor universal;
- temporizador;
- autoevaluación;
- progresión;
- constructor de sesiones;
- historial local;
- PWA offline.

Objetivo: probar utilidad real y repetición voluntaria.

## V0.5 — Retención

- reto periódico;
- favoritos;
- descubrimientos;
- recomendaciones deterministas;
- mejora de perfil de práctica;
- pulido UX.

Favoritos y reto periódico no se adelantan a V0.

## V1 — Coach / grupo

- herramientas de entrenador;
- constructor manual de sesiones;
- más filtros;
- Catch / Match;
- modos de grupo;
- exportación/importación local de sesiones;
- catálogo ampliado.

## V2 — Audio

- instrucciones habladas;
- grabación de voz;
- ejercicios de ritmo, proyección y gibberish;
- primeras integraciones IA de bajo riesgo/coste.

## V3 — IA

- partner conversacional;
- coach posterior a escena;
- entrevista de personaje;
- propuestas adaptativas;
- análisis de transcripción;
- backend/serverless.

## V4 — Multimodal

- vídeo;
- análisis corporal experimental;
- mímica asistida;
- observación espacial;
- entrenamiento colectivo avanzado.

## Principio de roadmap

No avanzar una fase porque sea tecnológicamente atractiva. Avanzar cuando la fase anterior haya validado comportamiento de entrenamiento y exista un caso de uso claro que la siguiente tecnología mejore.

## Estado de consolidación — 2026-12-15

- **Implementado en `main`, validado el 2026-12-15 en CI:** recuperación de sesiones, dificultad percibida y observaciones, repetición/variación, recomendaciones deterministas, reto diario opcional, perfil local v2 y exportación/importación JSON.
- **Pendiente:** favoritos, descubrimientos pedagógicos más allá de notas, itinerarios declarativos, constructor manual grupal, ampliación de catálogo y piloto con improvisadores.
- **Fuera de alcance de esta integración:** cuentas reales, backend, sincronización entre dispositivos, IA obligatoria o puntuación artística.


## Desarrollo H3 — itinerarios individuales (rama de trabajo, 2026-12-15)

Primera entrega propuesta: tres recorridos cortos sin puntuación artística y sin desbloqueos, derivados de ejercicios ya publicados. Estado **implementado en rama y pendiente de superar pruebas y revisión para integrar en `main`**. Pendientes: evaluación con improvisadores reales, itinerarios de pareja/grupo, constructor manual grupal H4 y ampliación auditada del catálogo. No implica adelantar cuentas, sincronización ni IA.
