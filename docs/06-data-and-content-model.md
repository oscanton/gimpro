# 06. Modelo de datos y contenido

## 1. Principio

El contenido pedagógico debe ser declarativo y versionable. Añadir un ejercicio nuevo no debería exigir crear una pantalla nueva.

## 2. Entidades principales

### Exercise
Define un ejercicio reutilizable.

Campos funcionales previstos:

- id
- slug
- name
- short_description
- primary_skill
- secondary_skills
- training_area
- mode
- min_players
- max_players
- difficulty
- estimated_duration
- objective
- instructions
- rules
- phases
- stimuli_sources
- self_evaluation
- variants
- progression
- prerequisites
- requirements
- tags
- source_notes
- status
- content_version

El contrato ejecutable está en `data/schema/exercise.schema.json`. El catálogo
inicial se mantiene en `data/exercises.json` y se valida antes de cada build.

### Variant
Modifica un ejercicio manteniendo su identidad pedagógica.

### ProgressionStep
Describe un salto de dificultad coherente.

### TrainingSession
Secuencia de ejercicios.

### SessionTemplate
Regla reusable para construir sesiones.

### TrainingEvent
Ejecución real de un ejercicio por parte del usuario.

Campos mínimos: `id`, `session_id`, `exercise_id`, `progression_step_id`,
`started_at`, `completed_at`, `planned_duration_seconds`,
`completed_duration_seconds`, `skills`, `self_evaluation`, `outcome` y
`content_version`.

### Skill
Competencia entrenable.

### Motor

Estímulo breve reutilizable de tipo título, frase, lugar, personaje, situación,
relación, palabra u objeto. Su salida estable contiene `id`, `type`, `text`,
`locale`, `rarity`, `source`, `recipeId`, `tags`, `parts` y `contentVersion`.

El catálogo lingüístico español se mantiene en `data/motors/es.json`. Separa
motores completos curados, piezas semánticas y plantillas específicas del
idioma. El contrato completo está en `docs/18-motor-generator.md`.

Un ejercicio compatible declara opcionalmente `motor_policy` con tipos
aceptados, rango de rareza y capacidad de renovar el estímulo.

## 3. Reglas de modelado

- IDs estables y no dependientes del nombre visible.
- Separar texto de presentación y lógica de selección.
- Una competencia principal por ejercicio; secundarias opcionales.
- No duplicar listas de estímulos entre ejercicios.
- Dificultad independiente de "nivel del usuario".
- Conservar versión de contenido para poder interpretar históricos.
- Distinguir `null` (sin responder) de `false` en autoevaluación.
- Validar el catálogo completo contra JSON Schema en CI.

## 4. Persistencia V0

IndexedDB `gimpro`, versión 2:

- `sessions`, clave `id`, índices `status` y `started_at`;
- `training_events`, clave `id`, índices `session_id`, `exercise_id` y `started_at`.
- `profile_context`, clave `key`, almacena identidad local anónima.

Sesiones y eventos llevan `local_profile_id`, `record_schema_version` y `updated_at`.
La migración v1→v2 asigna estos metadatos sin cambiar IDs ni observaciones.
El identificador de invitado no es una credencial.

`localStorage` conserva preferencias (modalidad, sonido y última duración/foco)
y un historial acotado a 60 motores para anti-repetición. Los catálogos se
distribuyen con la aplicación y no se copian a la base de usuario.

## 4.1 Copias y futura vinculación de cuentas

El archivo `gimpro-local-backup` v1 incluye sesiones, eventos, identidad
local de origen y preferencias informativas. Importar es explícito, aditivo
e idempotente: mantiene los UUID, omite existentes sin sobrescribirlos y
reasigna únicamente la partición local. Las preferencias NO se aplican.
No hay sincronización ni identidad autenticada. Un backend futuro deberá
verificar los usuarios por sí mismo y no confiar en IDs de origen del cliente.

## 5. Autoevaluación

Cada criterio debe ser:

- observable;
- breve;
- relacionado con el foco;
- preferiblemente sí/no o escala corta;
- no moralizante;
- no basado en "ser gracioso".

## 6. Fuentes

Los ejercicios adaptados de tradiciones o referencias deben conservar notas internas de procedencia y transformación. No se copiarán textos extensos protegidos; se redactarán consignas propias basadas en principios y prácticas de entrenamiento.

Campos: `source_type`, `title`, `author`, `url`, `license`,
`adaptation_notes` y `reviewed_at`. `source_type` puede ser `original`,
`adaptation`, `tradition`, `public_domain` o `reference`.

## Benchmark de entrenamiento artístico — implementación incremental (2026-12-13)

La experiencia se mejora sin crear un segundo motor de sesiones. Se incorpora recuperación de sesión activa desde IndexedDB (con estado transitorio en sessionStorage), reto local opcional de hoy, variante de progresión visible y elección explícita de repetir, variar estímulo, simplificar o aumentar dificultad. Las propuestas de dificultad son sugerencias, no cambios automáticos. La autoevaluación registra por separado dificultad percibida (1–5, `null` si se omite), respuestas observables y un descubrimiento textual opcional (máximo 240 caracteres). La práctica continúa offline. No se asigna puntuación de calidad artística.


## 7. Itinerarios declarativos (H3)

Contrato ejecutable: `data/itineraries.json` validado por `data/schema/itinerary-catalog.schema.json` desde `scripts/validate-content.mjs`. Cada itinerario tiene `id` estable, `catalog_version` del fichero, `content_version`, `modes`, estado y pasos ordenados con `id`, `exercise_id` y finalidad breve `why`. Los textos pueden localizarse en catálogos por idioma posteriormente; los IDs, enlaces y datos de usuario son independientes del locale.

La sesión existente `TrainingSession` incluye, **solo si se origina en itinerario**, `itinerary_id`, `itinerary_step_id` e `itinerary_version`; el evento conserva `session_id` y `exercise_id`, sin cambio de contrato obligatorio. El dominio deriva el número de intentos y los pasos practicados relacionando sesiones y eventos completados. Un salto no escribe evento. La elección actual se guarda en las preferencias pequeñas `itineraryId` / `itineraryStepId`; su ausencia permite derivar el primer paso sin práctica.

No se crea un store ni se incrementa IndexedDB v2. La copia JSON existente contiene las sesiones con metadatos de itinerario y sus eventos automáticamente; su importación es aditiva y no aplica preferencias de origen. El historial antiguo no tiene estos campos y permanece válido.
