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
import { EnvelopeIcon, Ledger, type Template, type TemplateItem } from '@entities/ledger';
import { Membership } from '@entities/session';
import { apiAction } from '@shared/api';
import {
  I18n,
  currencySymbol,
  formatNumber,
  injectMessages,
  moneyInputValue,
  parseMoney,
  parseNumber,
} from '@shared/i18n';
import { VdAlertDialog } from '@vadem/ui/alert-dialog';
import { VdButton } from '@vadem/ui/button';
import { VD_DIALOG } from '@vadem/ui/dialog';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdSegment, VdSegmented } from '@vadem/ui/segmented';
import { MESSAGES } from '../../i18n/messages';

type Mode = 'none' | 'percent' | 'fixed';

interface Row {
  mode: Mode;
  value: string;
}

/** How an income is usually split: a share or a fixed sum per envelope. */
@Component({
  selector: 'kp-template-dialog',
  imports: [
    EnvelopeIcon,
    VdAlertDialog,
    VdButton,
    VD_DIALOG,
    VdField,
    VdInput,
    VdSegment,
    VdSegmented,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './template-dialog.scss',
  templateUrl: './template-dialog.html',
})
export class TemplateDialog {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly action = apiAction();

  readonly open = model(false);
  readonly template = input<Template | null>(null);

  protected readonly envelopes = this.ledger.activeEnvelopes;
  protected readonly rows = signal<Record<string, Row>>({});
  protected readonly error = signal('');
  protected readonly confirmingRemove = signal(false);
  protected readonly busy = this.action.busy;
  protected readonly modes: readonly Mode[] = ['none', 'percent', 'fixed'];
  protected readonly baseSymbol = computed(() =>
    currencySymbol(this.membership.household()?.baseCurrency ?? 'UAH', this.i18n.locale()),
  );

  protected readonly percentTotal = computed(() =>
    Object.values(this.rows())
      .filter((row) => row.mode === 'percent')
      .reduce((sum, row) => sum + (parseNumber(row.value, this.i18n.locale()) ?? 0), 0),
  );
  protected readonly percentText = computed(
    () => `${formatNumber(this.percentTotal(), this.i18n.locale())}%`,
  );

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const template = this.template();
      untracked(() => {
        const locale = this.i18n.locale();
        const rows: Record<string, Row> = {};
        for (const item of template?.items ?? []) {
          rows[item.envelopeId] =
            item.percent !== null
              ? { mode: 'percent', value: formatNumber(item.percent, locale) }
              : { mode: 'fixed', value: moneyInputValue(item.fixedAmount ?? 0, locale) };
        }
        this.rows.set(rows);
        this.error.set('');
      });
    });
  }

  protected row(id: string): Row {
    return this.rows()[id] ?? { mode: 'none', value: '' };
  }

  protected setMode(id: string, mode: string | null): void {
    const value = mode === 'percent' || mode === 'fixed' ? mode : 'none';
    this.rows.update((rows) => ({ ...rows, [id]: { mode: value, value: this.row(id).value } }));
  }

  protected setValue(id: string, value: string): void {
    this.rows.update((rows) => ({ ...rows, [id]: { ...this.row(id), value } }));
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const locale = this.i18n.locale();
    const items: TemplateItem[] = [];
    for (const envelope of this.envelopes()) {
      const row = this.row(envelope.id);
      if (row.mode === 'percent') {
        const percent = parseNumber(row.value, locale);
        if (percent === null || percent <= 0 || percent > 100)
          return this.error.set(this.t().invalid);
        items.push({
          envelopeId: envelope.id,
          percent: Math.round(percent * 100) / 100,
          fixedAmount: null,
        });
      } else if (row.mode === 'fixed') {
        const fixed = parseMoney(row.value, locale);
        if (fixed === null) return this.error.set(this.t().invalid);
        items.push({ envelopeId: envelope.id, percent: null, fixedAmount: fixed });
      }
    }
    if (items.length === 0) return this.error.set(this.t().empty);
    this.error.set('');

    const ok = await this.action.run(
      () =>
        this.ledger.saveTemplate({
          id: this.template()?.id ?? crypto.randomUUID(),
          name: String(data.get('name') ?? '').trim(),
          items,
        }),
      { errorTitle: this.t().failed },
    );
    if (ok) this.open.set(false);
  }

  protected readonly remove = async (): Promise<void> => {
    const template = this.template();
    if (!template) return;
    await this.ledger.deleteTemplate(template.id);
    this.open.set(false);
  };
}
