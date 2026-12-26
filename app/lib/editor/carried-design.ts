/**
 * The visitor's design, kept in memory while they move between templates, so
 * that going back to the gallery does not lose it. It is only ever set in the
 * browser, and a reload clears it.
 */
let design: File | null = null;

export const carriedDesign = () => design;

export function carryDesign(next: File | null): void {
  design = next;
}
