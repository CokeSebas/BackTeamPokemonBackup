// The frontend performs case- and accent-insensitive searches.
export function normalizedSql(expression: string): string {
  return `translate(lower(coalesce(${expression}, '')), 'áéíóúüñàèìòùâêîôûäëïöÿç', 'aeiouunaeiouaeiouaeioyc')`;
}

export function searchPattern(value: string): string {
  const normalized = value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return `%${normalized.replace(/[\\%_]/g, '\\$&')}%`;
}
