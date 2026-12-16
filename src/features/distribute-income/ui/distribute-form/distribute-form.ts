import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  EnvelopeIcon,
  Ledger,
  planDistribution,
  type DistributionLine,
  type EnvelopeWithBalance,
  type Income,
} from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates, apiAction } from '@shared/api';
import {
  I18n,
  currencySymbol,
  injectMessages,
  injectMoneyFormat,
  moneyInputValue,
  parseMoney,
} from '@shared/i18n';
import { convert } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VdField } from '@vadem/ui/field';
import { VdInput } from '@vadem/ui/input';
import { VdOption, VdSelect } from '@vadem/ui/select';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';

interface LineText {
  /** In the income's currency. */
  from: string;
  /** In the envelope's currency, for a foreign envelope; follows `from` until edited. */
  to: string;
  toEdited: boolean;
}

const MANUAL = '';

/** Gives each part of an income its envelope: from a template, by hand, or both. */
@Component({
  selector: 'kp-distribute-form',
  imports: [EnvelopeIcon, VdButton, VdField, VdInput, VdSelect, VdOption],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './distribute-form.scss',
  templateUrl: './distribute-form.html',
})
export class DistributeForm {
  protected readonly t = injectMessages(MESSAGES);
  private readonly i18n = inject(I18n);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly toaster = inject(VdToaster);
  protected readonly money = injectMoneyFormat();
  private readonly action = apiAction();

  readonly income = input.required<Income>();
  /** What is still to distribute, in the income's currency. */
  readonly remaining = input.required<number>();

  protected readonly templates = this.ledger.templates;
  protected readonly envelopes = this.ledger.activeEnvelopes;
  protected readonly template = signal(MANUAL);
  protected readonly lines = signal<Record<string, LineText>>({});
  protected readonly error = signal('');
  protected readonly busy = this.action.busy;
  /** Sums typed by hand and not saved yet; a template's own sums cost nothing to lose. */
  readonly dirty = signal(false);
  private autoApplied = false;

  protected readonly incomeSymbol = computed(() => this.symbol(this.income().currency));

  /** The typed lines as numbers; null where a sum does not parse. */
  private readonly parsed = computed(() => {
    const locale = this.i18n.locale();
    const result = new Map<string, { from: number | null; to: number | null }>();
    for (const [id, line] of Object.entries(this.lines())) {
      if (!line.from.trim()) continue;
      result.set(id, {
        from: parseMoney(line.from, locale),
        to: parseMoney(line.to || line.from, locale),
      });
    }
    return result;
  });

  protected readonly used = computed(() =>
    [...this.parsed().values()].reduce((sum, line) => sum + (line.from ?? 0), 0),
  );
  protected readonly left = computed(() => this.remaining() - this.used());

  constructor() {
    // A first visit starts from the first template: usually the salary split.
    effect(() => {
      const first = this.templates()[0];
      if (!first) return;
      untracked(() => {
        if (this.autoApplied) return;
        this.autoApplied = true;
        this.apply(first.id);
      });
    });
  }

  protected symbol(currency: string): string {
    return currencySymbol(currency, this.i18n.locale());
  }

  protected foreign(envelope: EnvelopeWithBalance): boolean {
    return envelope.currency !== this.income().currency;
  }

  protected lineOf(id: string): LineText {
    return this.lines()[id] ?? { from: '', to: '', toEdited: false };
  }

  /** A template fills the lines; "manual" starts from empty ones. */
  protected chooseTemplate(id: string | null): void {
    if (id) this.apply(id);
    else this.clear();
  }

  private apply(templateId: string): void {
    const template = this.templates().find((item) => item.id === templateId);
    if (!template) return;
    this.template.set(templateId);
    const plan = planDistribution({
      amount: this.remaining(),
      currency: this.income().currency,
      template,
      envelopes: this.envelopes(),
      baseCurrency: this.membership.household()?.baseCurrency ?? 'UAH',
      rates: this.rates.table(),
    });
    const locale = this.i18n.locale();
    const lines: Record<string, LineText> = {};
    for (const item of plan) {
      lines[item.envelopeId] = {
        from: moneyInputValue(item.amountFrom, locale),
        to: item.amountTo ? moneyInputValue(item.amountTo, locale) : '',
        toEdited: false,
      };
    }
    this.lines.set(lines);
    this.dirty.set(false);
    this.error.set('');
  }

  protected setFrom(envelope: EnvelopeWithBalance, text: string): void {
    const current = this.lineOf(envelope.id);
    const to = current.toEdited ? current.to : this.converted(envelope, text);
    this.dirty.set(true);
    this.lines.update((lines) => ({ ...lines, [envelope.id]: { ...current, from: text, to } }));
  }

  protected setTo(envelope: EnvelopeWithBalance, text: string): void {
    const current = this.lineOf(envelope.id);
    this.dirty.set(true);
    this.lines.update((lines) => ({
      ...lines,
      [envelope.id]: { ...current, to: text, toEdited: true },
    }));
  }

  /** Puts whatever is still left into this envelope. */
  protected rest(envelope: EnvelopeWithBalance): void {
    const mine = this.parsed().get(envelope.id)?.from ?? 0;
    const amount = this.left() + mine;
    if (amount <= 0) return;
    this.setFrom(envelope, moneyInputValue(amount, this.i18n.locale()));
  }

  protected clear(): void {
    this.lines.set({});
    this.dirty.set(false);
    this.template.set(MANUAL);
  }

  private converted(envelope: EnvelopeWithBalance, text: string): string {
    if (!this.foreign(envelope)) return '';
    const amount = parseMoney(text, this.i18n.locale());
    const value =
      amount === null
        ? null
        : convert(amount, this.income().currency, envelope.currency, this.rates.table());
    return value ? moneyInputValue(value, this.i18n.locale()) : '';
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const income = this.income();
    const lines: DistributionLine[] = [];
    for (const envelope of this.envelopes()) {
      const line = this.parsed().get(envelope.id);
      if (!line) continue;
      if (line.from === null) return this.error.set(this.t().invalid);
      const to = this.foreign(envelope) ? line.to : line.from;
      if (to === null)
        return this.error.set(this.foreign(envelope) ? this.t().missingRate : this.t().invalid);
      lines.push({ envelopeId: envelope.id, amountFrom: line.from, amountTo: to });
    }
    if (lines.length === 0 || this.left() < 0) return;
    this.error.set('');

    const ok = await this.action.run(() => this.ledger.distribute(income, lines), {
      errorTitle: this.t().failed,
    });
    if (!ok) return;
    this.toaster.success(this.t().saved);
    this.clear();
  }
}
