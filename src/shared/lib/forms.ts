/**
 * Empties the named fields of a form. Not `form.reset()`: that restores fields bound through
 * Angular (a date set to today) to their empty markup values, behind the bindings' backs.
 */
export function clearFields(form: HTMLFormElement, names: readonly string[]): void {
  for (const name of names) {
    const field = form.elements.namedItem(name);
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = '';
  }
}
