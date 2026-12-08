-- Índices opcionales para las búsquedas públicas actuales.
-- Ejecutar manualmente en la base de datos correcta, fuera de una transacción.
-- Requiere privilegios para instalar pg_trgm y crear índices.
-- Validar primero el coste con EXPLAIN (ANALYZE, BUFFERS) y datos representativos.
-- CREATE INDEX CONCURRENTLY no bloquea escrituras normales, pero tarda más y consume recursos.
-- Si falla, revisar si quedó un índice INVALID antes de volver a intentarlo.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pokemon_public_name_trgm ON pokemon USING gin ((translate(lower(coalesce(name, '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_name_trgm ON teams USING gin ((translate(lower(coalesce(team_name, '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_poke1_trgm ON teams USING gin ((translate(lower(coalesce(replace(replace(regexp_replace(regexp_replace(split_part(split_part(poke1, '?', 1), '#', 1), '^.*/', ''), '\.[^.]*$', ''), '-', ' '), '_', ' '), '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_poke2_trgm ON teams USING gin ((translate(lower(coalesce(replace(replace(regexp_replace(regexp_replace(split_part(split_part(poke2, '?', 1), '#', 1), '^.*/', ''), '\.[^.]*$', ''), '-', ' '), '_', ' '), '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_poke3_trgm ON teams USING gin ((translate(lower(coalesce(replace(replace(regexp_replace(regexp_replace(split_part(split_part(poke3, '?', 1), '#', 1), '^.*/', ''), '\.[^.]*$', ''), '-', ' '), '_', ' '), '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_poke4_trgm ON teams USING gin ((translate(lower(coalesce(replace(replace(regexp_replace(regexp_replace(split_part(split_part(poke4, '?', 1), '#', 1), '^.*/', ''), '\.[^.]*$', ''), '-', ' '), '_', ' '), '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_poke5_trgm ON teams USING gin ((translate(lower(coalesce(replace(replace(regexp_replace(regexp_replace(split_part(split_part(poke5, '?', 1), '#', 1), '^.*/', ''), '\.[^.]*$', ''), '-', ' '), '_', ' '), '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teams_public_poke6_trgm ON teams USING gin ((translate(lower(coalesce(replace(replace(regexp_replace(regexp_replace(split_part(split_part(poke6, '?', 1), '#', 1), '^.*/', ''), '\.[^.]*$', ''), '-', ' '), '_', ' '), '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')) gin_trgm_ops);

-- Estos índices son completos: también incluyen filas privadas.
-- El planificador puede no utilizarlos para búsquedas cortas o tablas pequeñas.
-- Verificar que la extensión esté instalada en un esquema incluido en search_path.
-- Tras la creación, analizar las tablas y comparar los planes de ambas consultas.
ANALYZE pokemon;
ANALYZE teams;

