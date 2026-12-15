# Changelog

Todos los cambios relevantes de Gimpro se documentan en este archivo.

## [Sin publicar] — 2026-12-15 · H3 itinerarios (rama de desarrollo)

### Añadido

- Tres itinerarios individuales de cuatro focos, declarativos y versionados, enlazados con ejercicios existentes y validados por JSON Schema.
- Navegación Inicio → Itinerarios, selección de pasos, saltos sin registrar práctica, repetición libre y continuidad entre sesiones.
- Historial de prácticas por itinerario derivado de sesiones/eventos reales; sin puntuación, bloqueos ni nueva migración de base de datos.
- Pruebas unitarias de procedencia del progreso y E2E de continuidad, selección, accesibilidad y offline.

## [Sin publicar] — 2026-12-15

### Integración de trabajo previo

- Base local-first preparada para cuentas futuras, sin autenticación: IndexedDB v2, perfil invitado y migración sin cambiar los UUID.
- Repositorio de entrenamiento desacoplado de la UI, estadísticas puras y copia JSON local explícita, aditiva e idempotente.
- Consolidación de la auditoría técnica H0 y corrección de la ventana de pérdida de eventos al cerrar ejercicios.

## [Sin publicar] — 2026-12-13

### Mejorado (benchmark de entrenamiento artístico)

- Recuperación de sesiones activas y estados de ejercicio/evaluación entre recargas, sin duplicar intentos.
- Dificultad percibida opcional (1–5) separada de criterios observables y pequeños descubrimientos guardados en el historial.
- Variantes de progresión visibles durante la práctica y decisiones de repetir, variar, simplificar o subir dificultad.
- Sugerencias locales explicables basadas en dificultad percibida e intentos previos; sin notas artísticas.
- Reto diario opcional y estable con ejercicios existentes; sin nuevas dependencias, sin IA y offline.
- Corrección de orden del historial en el constructor y preferencia por habilidades poco practicadas.

## [Sin publicar] — 2026-11-16

### Añadido

- Proveedor local de Motores basado en contenido curado y plantillas ponderadas.
- Tipos título, frase, lugar, personaje, situación, relación, palabra y objeto;
  estilo disponible únicamente como opción avanzada explícita.
- Rareza 0–4, generación de uno o dos motores y modo `Sorpréndeme` con perfil
  aproximado 30 % realista / 70 % raro.
- Anti-repetición con fallback y penalización por saturación semántica.
- Ruta `#/motors` integrada en navegación y ayuda contextual en ejercicios
  compatibles.
- Catálogo español y esquema ejecutable, contrato estable para proveedores
  futuros y ADR de decisión local sin LLM en el MVP.
- Pruebas unitarias del proveedor y flujo E2E de la herramienta e integración.

### Cambiado

- El catálogo de ejercicios avanza a `0.2.0` para declarar políticas opcionales
  de motores.
- `validate:content` valida también el catálogo lingüístico y sus plantillas.

## [0.1.0] — MVP — 2026-11-15

### Incluido

- PWA mobile-first instalable y local-first.
- Catálogo declarativo de veinte ejercicios, dos por entrenador.
- Sesiones deterministas de 5, 10 y 20 minutos.
- Filtros por foco y modalidad.
- Temporizador con pausa y finalización manual.
- Autoevaluación breve y omitible.
- Repetición y progresión de dificultad.
- Historial y distribución local de práctica.
- Funcionamiento offline tras la primera carga.
- Validación JSON Schema, pruebas unitarias, E2E y accesibilidad.
- Despliegue automatizado a GitHub Pages.

### Limitaciones conocidas

- No existen cuentas ni sincronización entre dispositivos.
- Favoritos y reto periódico quedan para V0.5.
- La prueba offline automatizada se ejecuta en Chromium; WebKit conserva las
  pruebas de flujo y accesibilidad.
- El contenido necesita validación pedagógica con el grupo piloto.

[0.1.0]: https://github.com/oscanton/gimpro/releases/tag/v0.1.0
