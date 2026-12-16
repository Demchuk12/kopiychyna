import { ChangeDetectionStrategy, Component, inject, input, model, output } from '@angular/core';
import { Ledger, type ActivityEntry } from '@entities/ledger';
import { injectMessages } from '@shared/i18n';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { MESSAGES } from '../../i18n/messages';

/** Removes an income, an expense or a transfer, after saying what that does to the money. */
@Component({
  selector: 'kp-delete-entry-dialog',
  imports: [VdAlertDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './delete-entry-dialog.html',
})
export class DeleteEntryDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);

  readonly open = model(false);
  readonly entry = input.required<ActivityEntry>();
  readonly deleted = output<void>();

  protected readonly remove = async (): Promise<void> => {
    const entry = this.entry();
    if (entry.kind === 'expense') await this.ledger.deleteExpense(entry.id);
    else if (entry.kind === 'income') await this.ledger.deleteIncome(entry.id);
    else await this.ledger.deleteAllocation(entry.id);
    this.deleted.emit();
  };
}
