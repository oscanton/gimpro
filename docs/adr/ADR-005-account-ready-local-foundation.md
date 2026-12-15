# ADR-005 — Preparación local-first para cuentas opcionales

**Estado:** aceptado — 2026-12-11

## Contexto

GIMPRO funciona sin cuenta, backend ni conexión. Una autenticación futura debe poder
vincular el historial preexistente sin cambiar UUID ni introducir una dependencia
cloud en el motor pedagógico.

## Decisión

- Mantener IndexedDB como fuente operativa offline.
- Desacoplar la UI mediante un repositorio de acceso al historial.
- Añadir perfil anónimo persistente, sin correo ni credenciales.
- Versionar el esquema de registros sin alterar su identidad.
- Extraer las estadísticas de práctica a funciones de dominio puras.
- Permitir exportación/importación JSON versionada, aditiva e idempotente.
- No integrar todavía AWS, OAuth, PostgreSQL, sync ni cuentas.

## Futuro

La identidad autenticada validada por el backend será distinta de la identidad
local. La asociación de historiales requerirá consentimiento. Nunca se confiará
en el identificador de perfil proporcionado por el cliente para autorizar el
acceso remoto: se usará la identidad verificada y políticas RLS.

La sincronización futura deberá decidir cola de pendientes, idempotencia,
conflictos, bajas, aislamiento de cuentas y migración entre dominios.

## Compatibilidad y validación

Migración IndexedDB v1→v2 sin pérdida de registros ni cambio de UUID.
Pruebas de migración, copias, progreso, offline, accesibilidad y CI.
