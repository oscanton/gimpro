# 07. Motivación y progreso

## 1. Objetivo

Crear recurrencia porque el entrenamiento resulta útil, accesible y variado; no porque el usuario tema perder puntos o una racha.

## 2. Elementos recomendados

### Tiempo entrenado
Minutos por competencia y periodo.

### Diversidad
Número de tipos de ejercicio practicados.

### Dificultad explorada
Hasta qué variantes o niveles se ha llegado.

### Descubrimientos
Primera práctica de una técnica o variante.

### Poco trabajado
Competencias con baja presencia reciente.

### Continuidad suave
Mostrar frecuencia reciente sin castigo por interrupciones.

### Recomendación
Proponer una sesión siguiente basada en equilibrio y preferencias.

## 3. Elementos a evitar

- XP como métrica central;
- vidas;
- pérdida de progreso por faltar;
- rankings públicos;
- presión diaria agresiva;
- puntuación global de improvisador;
- badges desconectadas del entrenamiento real.

## 4. Reto periódico

V0.5 puede incluir un "Reto de hoy" o "Reto de esta semana".

Condiciones:

- puede cambiarse;
- puede guardarse;
- no expira con penalización;
- no genera deuda;
- debe durar poco;
- debe explicar qué habilidad entrena.

## 5. Perfil de práctica

La representación recomendada es una distribución de trabajo, no una nota.

Ejemplo conceptual:

- Mímica: frecuente
- Agilidad: frecuente
- Personaje: media
- Storytelling: baja
- Escucha: pendiente de trabajo colectivo

## 6. Recomendaciones

Reglas iniciales, sin IA:

- favorecer competencias poco trabajadas;
- evitar repetir siempre el mismo ejercicio;
- respetar favoritos sin monopolizar la sesión;
- alternar cuerpo y mente;
- aumentar dificultad solo si hubo repetición o elección explícita;
- incluir integración escénica en sesiones largas.

## Implementación

`src/core/progress.js` calcula tiempo y distribución por áreas desde las
sesiones y eventos. Son métricas derivadas, no notas de calidad artística.

## Benchmark de entrenamiento artístico — implementación incremental (2026-12-13)

La experiencia se mejora sin crear un segundo motor de sesiones. Se incorpora recuperación de sesión activa desde IndexedDB (con estado transitorio en sessionStorage), reto local opcional de hoy, variante de progresión visible y elección explícita de repetir, variar estímulo, simplificar o aumentar dificultad. Las propuestas de dificultad son sugerencias, no cambios automáticos. La autoevaluación registra por separado dificultad percibida (1–5, `null` si se omite), respuestas observables y un descubrimiento textual opcional (máximo 240 caracteres). La práctica continúa offline. No se asigna puntuación de calidad artística.
