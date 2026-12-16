import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, buildTips, type Tip } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, formatNumber, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate } from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../../i18n/messages';

interface TipView {
  tip: Tip;
  text: string;
  action: { label: string; link: string[] } | null;
}

const ICONS = { warning: 'alert-triangle', info: 'info', success: 'check-circle' } as const;

/** Tips shown before "more": the most urgent come first. */
const SHOWN = 3;

/** The rules' findings in words, to think over rather than act on. Renders nothing without them. */
@Component({
  selector: 'kp-tips-panel',
  imports: [RouterLink, VdButton, VD_CARD, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tips-panel.scss',
  templateUrl: './tips-panel.html',
})
export class TipsPanel {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);
  private readonly money = injectMoneyFormat();
  protected readonly icons = ICONS;

  protected readonly tips = computed<TipView[]>(() => {
    const t = this.t();
    const envelopes = this.ledger.envelopes();
    const name = (id: string) => envelopes.find((e) => e.id === id)?.name ?? '';
    const tips = buildTips({
      today: localDate(),
      envelopes,
      incomes: this.ledger.incomes(),
      expenses: this.ledger.expenses(),
      baseCurrency: this.membership.household()?.baseCurrency ?? 'UAH',
      rates: this.rates.table(),
    });

    return tips.map((tip): TipView => {
      switch (tip.kind) {
        case 'spike':
          return {
            tip,
            text: t.spike(
              name(tip.envelopeId),
              this.money(tip.spent, tip.currency),
              this.money(tip.usual, tip.currency),
            ),
            action: { label: t.open, link: ['/envelopes', tip.envelopeId] },
          };
        case 'savingsLow':
          return { tip, text: t.savingsLow(tip.rate), action: null };
        case 'savingsGood':
          return { tip, text: t.savingsGood(tip.rate), action: null };
        case 'cushion':
          return {
            tip,
            text: t.cushion(
              formatNumber(tip.months, this.i18n.locale()),
              this.money(tip.target, tip.currency),
            ),
            action: null,
          };
        case 'goalPace':
          return {
            tip,
            text: t.goalPace(
              name(tip.envelopeId),
              this.money(tip.monthly, tip.currency),
              tip.monthsLeft,
            ),
            action: { label: t.open, link: ['/envelopes', tip.envelopeId] },
          };
        case 'goalReached':
          return { tip, text: t.goalReached(name(tip.envelopeId)), action: null };
        case 'noSavings':
          return { tip, text: t.noSavings, action: null };
      }
    });
  });

  protected readonly expanded = signal(false);
  protected readonly shown = computed(() =>
    this.expanded() ? this.tips() : this.tips().slice(0, SHOWN),
  );
  protected readonly hidden = computed(() => this.tips().length - this.shown().length);
}
