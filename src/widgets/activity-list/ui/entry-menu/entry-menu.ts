import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { ActivityEntry } from '@entities/ledger';
import { ExpenseDialog } from '@features/add-expense';
import { IncomeDialog } from '@features/add-income';
import { DeleteEntryDialog } from '@features/delete-entry';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { VD_MENU } from '@vadem/ui/menu';
import { MESSAGES } from '../../i18n/messages';

/** What can be done with one entry: correct it (an income, an expense) or delete it. */
@Component({
  selector: 'kp-entry-menu',
  imports: [ExpenseDialog, IncomeDialog, DeleteEntryDialog, VdButton, VdIcon, VD_MENU],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './entry-menu.html',
})
export class EntryMenu {
  protected readonly t = injectMessages(MESSAGES);

  readonly entry = input.required<ActivityEntry>();
  /** The entry in words, for the button's name. */
  readonly name = input.required<string>();
  readonly deleted = output<void>();

  /** The dialogs exist only once asked for: a list holds many entries. */
  protected readonly dialog = signal<'edit' | 'delete' | null>(null);
  protected readonly open = signal(false);
  protected readonly expense = computed(() => {
    const entry = this.entry();
    return entry.kind === 'expense' ? entry.expense : null;
  });
  protected readonly income = computed(() => {
    const entry = this.entry();
    return entry.kind === 'income' ? entry.income : null;
  });

  protected show(dialog: 'edit' | 'delete'): void {
    this.dialog.set(dialog);
    this.open.set(true);
  }
}
