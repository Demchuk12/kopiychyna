import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import {
  ENVELOPE_ICONS,
  EnvelopeIcon,
  Ledger,
  type EnvelopeKind,
  type EnvelopeWithBalance,
} from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import { I18n, injectMessages, moneyInputValue, parseMoney } from '@shared/i18n';
import { CURRENCIES, clearFields, localDate } from '@shared/lib';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VdDatePicker } from '@vadem/ui/calendar';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdSegment, VdSegmented } from '@vadem/ui/segmented';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { ENVELOPE_HUES } from '../../config/hues';
import { MESSAGES } from '../../i18n/messages';

/** Creates an envelope, or edits one (`envelope` set), including archiving it. */
@Component({
  selector: 'kp-envelope-dialog',
  imports: [
    EnvelopeIcon,
    VdAlertDialog,
    VdButton,
    VdDatePicker,
    VD_DIALOG,
    VdField,
    VdInput,
    VdSegmented,
    VdSegment,
    VdSelect,
    VdOption,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-dialog.scss',
  templateUrl: './envelope-dialog.html',
})
export class EnvelopeDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly action = apiAction();

  readonly open = model(false);
  readonly envelope = input<EnvelopeWithBalance | null>(null);
  /** The purpose a new envelope starts with. */
  readonly kind = input<EnvelopeKind>('spending');

  protected readonly icons = ENVELOPE_ICONS;
  protected readonly hues = ENVELOPE_HUES;
  protected readonly currencies = CURRENCIES;
  protected readonly busy = this.action.busy;

  protected readonly chosenKind = signal<EnvelopeKind>('spending');
  protected readonly currency = signal('UAH');
  protected readonly icon = signal<string>('tag');
  protected readonly hue = signal<number | null>(null);
  protected readonly targetError = signal(false);
  protected readonly targetDate = signal<string | null>(null);
  protected readonly today = localDate();
  protected readonly localeTag = this.i18n.tag;
  protected readonly confirmingArchive = signal(false);
  protected readonly targetText = computed(() => {
    const target = this.envelope()?.targetAmount;
    return target ? moneyInputValue(target, this.i18n.locale()) : '';
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const envelope = this.envelope();
      untracked(() => {
        this.chosenKind.set(envelope?.kind ?? this.kind());
        this.currency.set(envelope?.currency ?? this.membership.household()?.baseCurrency ?? 'UAH');
        this.icon.set(envelope?.icon ?? 'tag');
        this.hue.set(envelope?.color ?? null);
        this.targetDate.set(envelope?.targetDate ?? null);
        this.targetError.set(false);
      });
    });
  }

  protected setKind(value: string | null): void {
    if (value === 'spending' || value === 'saving') this.chosenKind.set(value);
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);
    const saving = this.chosenKind() === 'saving';
    const targetText = String(data.get('target') ?? '').trim();
    const target = saving && targetText ? parseMoney(targetText, this.i18n.locale()) : null;
    this.targetError.set(saving && targetText !== '' && target === null);
    if (this.targetError()) return;

    const existing = this.envelope();
    const ok = await this.action.run(
      () =>
        this.ledger.saveEnvelope({
          id: existing?.id ?? crypto.randomUUID(),
          name: String(data.get('name') ?? '').trim(),
          kind: this.chosenKind(),
          currency: this.currency(),
          icon: this.icon(),
          color: this.hue(),
          targetAmount: target,
          targetDate: saving ? this.targetDate() : null,
          sort: existing ? undefined : this.ledger.envelopes().length,
        }),
      { errorTitle: this.t().failed },
    );
    if (ok) {
      if (!existing) clearFields(form, ['name', 'target']);
      this.open.set(false);
    }
  }

  protected readonly archive = async (): Promise<void> => {
    const envelope = this.envelope();
    if (!envelope) return;
    await this.ledger.setArchived(envelope.id, !envelope.archived);
    this.open.set(false);
  };

  protected restore(): void {
    void this.action.run(this.archive);
  }
}
