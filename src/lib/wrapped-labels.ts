// A névazonosságot feloldó zárójeles adat (pl. születési dátum) nem publikus.
// Ugyanaz a szűrő védi az exportot, a tanárlistát és a régi, tárolt fájlokat.
export function wrappedTeacherName(value: string): string {
  return value.replace(/\s*\([^)]*\)\s*/g, " ").trim();
}

// A sorszám és az elmélet/projekt különbség megmarad.
export function wrappedSubjectName(value: string): string {
  return value.trim().replace(/\s+altantárgy(?=\s+\d+$|$)/i, "");
}
