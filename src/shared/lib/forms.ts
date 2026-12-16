/**
 * Sets the named fields of a form. Not `form.reset()`: that restores fields bound through
 * Angular (a date set to today) to their empty markup values, behind the bindings' backs.
 */
export function fillFields(form: HTMLFormElement, values: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(values)) {
    const field = form.elements.namedItem(name);
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
      field.value = value;
    }
  }
}

/** Empties the named fields of a form. */
export function clearFields(form: HTMLFormElement, names: readonly string[]): void {
  fillFields(form, Object.fromEntries(names.map((name) => [name, ''])));
}
