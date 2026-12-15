# 21. Itinerarios de entrenamiento — H3 (piloto)

**Estado:** propuesta implementada en la rama `feature/h3-flexible-itineraries`; requiere CI y pilotaje pedagógico. **Fecha:** 2026-12-15.

## Propósito

Un itinerario es un orden sugerido de focos prácticos. No es un nivel, una puntuación, un curso obligatorio ni una certificación. Cada paso remite a un ejercicio existente del catálogo y conserva sus instrucciones, progresiones y criterios observables. Aumenta la continuidad sin perder la capacidad de Entréname de proponer sesiones libres.

## Contenido piloto

`data/itineraries.json` (versión `0.1.0`, locale `es`) contiene:
- **Cuerpo y espacio:** objeto con peso → mapa invisible → transformación de objeto → habitación persistente.
- **Personaje en acción:** centro en marcha → personaje por contrastes → acción primero → cuatro anclas.
- **Asociación e historia:** rebote instantáneo → puentes imposibles → causa y consecuencia → historia en cinco golpes.

Los tres son **individuales**. No simulan escucha interpersonal, apoyo de ensemble ni group mind. Otras modalidades requieren un flujo grupal real y una validación de sus restricciones.

Los ID de itinerarios y pasos son estables e independientes del idioma; las descripciones son localizables por catálogo. El esquema `data/schema/itinerary-catalog.schema.json` valida estructura/versiones. `scripts/validate-content.mjs` comprueba además referencias a ejercicios publicados, pasos únicos y compatibilidad real de modalidades.

## Modelo de datos y estado

**Sesiones:** un paso crea una sesión convencional de un ejercicio con `itinerary_id`, `itinerary_step_id`, `itinerary_version`; no se añaden campos obligatorios a sesiones libres ni eventos V0. **Eventos:** se correlacionan por `session_id` y `exercise_id`. Un paso se considera *practicado* si existe al menos un evento `outcome=completed` de la sesión vinculada al paso; múltiples intentos se cuentan pero no se convierten en puntuaciones. La dificultad percibida y la autoevaluación no influyen en si se marca como practicado. Un ejercicio libre del mismo catálogo no cuenta para el itinerario.

**Selección actual:** `itineraryId` y `itineraryStepId` en la clave existente de preferencias `gimpro.preferences.v1`. No es un progreso certificado. Si faltan o ya no corresponden a un paso válido, se sugiere el primer paso sin práctica (o el último cuando todos se han practicado). Tras completar una sesión, se elige el siguiente paso de ese recorrido, pero los pasos anteriores siguen accesibles. Saltar cambia selección sin escribir historial; abandonar limpia solo la selección.

**Compatibilidad:** IndexedDB v2 sin migración; el backup JSON incorpora los metadatos de sesiones automáticamente, pero no aplica preferencias al importar. Sin backend, IA ni dependencia de red.

## Flujos de usuario

1. Inicio mantiene **Entréname** como acción principal. Debajo de la recuperación de sesión activa aparece el itinerario seleccionado o un acceso opcional a explorar.
2. En `#/itineraries`, seleccionar un recorrido. En `#/itinerary/:id`, ver todos los focos, su propósito y los intentos registrados.
3. Elegir cualquier paso, practicarlo, repetirlo o saltarlo. No hay bloqueos.
4. Si hay una sesión activa, iniciar otra solicita confirmación de abandono; cerrar o refrescar sigue el mecanismo vigente de recuperación.
5. Tras evaluación y resumen, **Ver siguiente paso** devuelve al itinerario, con el próximo foco sugerido y el historial de práctica conservado.

## Verificación y límites

Pruebas automatizadas: contenido y referencias, compatibilidad del catálogo, historial real frente a saltos, repetición sin duplicar pasos, selección persistente, flujos E2E offline y accesibilidad. La validación pedagógica real debe comprobar: comprensión de objetivos, utilidad del orden, proporción práctica/lectura y disposición a repetir. No declarar aprendizaje artístico medido a partir de un evento.

**Pendiente:** itinerarios grupales/pareja y su número real de participantes, configuración de tiempos/pausas, ampliación de ejercicios, personalización por historial y calibración con improvisadores. El alcance H3 aquí es solo una primera vertical, no cierre de H4.
