# 04. UX y arquitectura de información

## 1. Principio UX

La pantalla debe empujar a **hacer**, no a leer.

Regla orientativa: una persona debe poder iniciar entrenamiento en tres interacciones o menos desde Home.

## 2. Navegación persistente

- Inicio
- Explorar
- Motores
- Progreso

## 3. Home aprobada

### Bloque principal
**Entréname**

Duración rápida:
- 5 min
- 10 min
- 20 min

### Bloque secundario
**¿Qué quieres entrenar?**
- Cuerpo
- Mente
- Personaje
- Escena
- Grupo

“Grupo” actúa como modalidad/filtro, no como sección principal.

### Bloque de exploración

- Entrenar habilidad
- Explorar ejercicios

### Bloque de continuidad
- Última sesión
- Poco trabajado
- Repetir reciente

## 4. Pantalla de ejercicio

Jerarquía visual:

1. nombre;
2. objetivo en una línea;
3. reto/consigna;
4. reglas esenciales;
5. temporizador;
6. botón iniciar;
7. controles mínimos durante ejecución.

Durante la ejecución deben desaparecer los elementos no necesarios.

## 5. Estado de ejecución

Controles:

- pausa;
- terminar;
- siguiente fase si manual;
- repetir instrucción si existe audio en fases futuras.

No debe haber navegación compleja mientras corre el ejercicio.

## 6. Final de ejercicio

Orden:

1. autoevaluación;
2. decisión rápida: continuar / repetir / más difícil;
3. variante opcional.

La autoevaluación muestra de dos a tres criterios y siempre ofrece “Saltar”.
“Más difícil” muestra la etiqueta del siguiente paso antes de aplicarlo.

## 7. Progreso

La vista debe responder:

- ¿Qué estoy entrenando?
- ¿Qué he trabajado últimamente?
- ¿Qué estoy dejando de lado?
- ¿Qué puedo probar después?

No debe responder:

- ¿Soy mejor que otros?
- ¿Qué puesto tengo?

## 8. Lenguaje visual

Estilo minimalista deportivo con detalles teatrales: jerarquía tipográfica
fuerte, superficies limpias, un color de energía y transiciones breves. Se
evitan decoraciones literales como telones y máscaras si reducen claridad.

## 9. Motores

La herramienta `Motores` ofrece tipo, rareza y uno o dos resultados sin
convertirse en un formulario complejo. `Sorpréndeme` genera con el perfil
creativo por defecto y `Otro` conserva el modo actual.

Los ejercicios compatibles muestran un único motor opcional con `Otro motor`.
Tipo y rareza proceden del perfil del ejercicio y no añaden decisiones durante
la práctica.

## 10. Accesibilidad

Desde V0:

- contraste suficiente;
- texto ampliable;
- botones grandes;
- no depender solo del color;
- vibración opcional, nunca necesaria;
- temporizadores comprensibles visualmente;
- capacidad de silenciar sonidos.

Los wireframes funcionales se encuentran en `docs/13-wireframes.md`.

## Benchmark de entrenamiento artístico — implementación incremental (2026-12-13)

La experiencia se mejora sin crear un segundo motor de sesiones. Se incorpora recuperación de sesión activa desde IndexedDB (con estado transitorio en sessionStorage), reto local opcional de hoy, variante de progresión visible y elección explícita de repetir, variar estímulo, simplificar o aumentar dificultad. Las propuestas de dificultad son sugerencias, no cambios automáticos. La autoevaluación registra por separado dificultad percibida (1–5, `null` si se omite), respuestas observables y un descubrimiento textual opcional (máximo 240 caracteres). La práctica continúa offline. No se asigna puntuación de calidad artística.


## 10. Itinerarios H3: navegación y foco (piloto)

- Inicio mantiene **Entréname** como acción principal y, si existe, la **sesión interrumpida**. Después ofrece la continuidad del itinerario seleccionado o un acceso opcional a explorar recorridos.
- Explorar añade acceso a itinerarios, sin quinta pestaña persistente.
- `#/itineraries`: tres tarjetas breves de recorridos individuales. `#/itinerary/:id`: objetivo, pasos, explicación de cada foco, intentos registrados y controles grandes.
- Acciones: **Practicar** (inicia ejercicio real), **Elegir este paso** (permite repetir/ir atrás), **Saltar este paso** (solo modifica selección) y **Dejar este itinerario** (sin borrar prácticas). Repetir un paso conserva su identidad de foco y no asigna nota.
- Resumen de una práctica de itinerario ofrece **Ver siguiente paso**; regreso a Inicio permanece disponible.
- Estados de ausencia de historial, pasos ya practicados y URL inválida; uso offline y accesibilidad móvil son requisitos de aceptación.
