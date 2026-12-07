import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { Ledger, type ActivityEntry } from '@entities/ledger';
import { injectMessages } from '@shared/i18n';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

/** Removes an income, an expense or a transfer, after saying what that does to the money. */
@Component({
  selector: 'kp-delete-entry-button',
  imports: [VdAlertDialog, VdButton, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './delete-entry-button.html',
})
export class DeleteEntryButton {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);

  readonly entry = input.required<ActivityEntry>();
  readonly deleted = output<void>();
  protected readonly confirming = signal(false);

  protected readonly remove = async (): Promise<void> => {
    const entry = this.entry();
    if (entry.kind === 'expense') await this.ledger.deleteExpense(entry.id);
    else if (entry.kind === 'income') await this.ledger.deleteIncome(entry.id);
    else await this.ledger.deleteAllocation(entry.id);
    this.deleted.emit();
  };
}
