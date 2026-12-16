import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, buildTips, type Tip } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, formatNumber, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { localDate } from '@shared/lib';
import { VD_ALERT } from '@vadem/ui/alert';
import { VdButton } from '@vadem/ui/button';
import { MESSAGES } from '../../i18n/messages';

interface TipView {
  tip: Tip;
  text: string;
  action: { label: string; link: string[]; query?: Record<string, string> } | null;
}

const VARIANTS = { warning: 'warning', info: 'info', success: 'success' } as const;

/** Tips shown before "more": the most urgent come first. */
const SHOWN = 3;

/** The rules' findings in words, each with the one step that addresses it. */
@Component({
  selector: 'kp-tips-panel',
  imports: [RouterLink, VD_ALERT, VdButton],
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
  protected readonly variants = VARIANTS;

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
        case 'overspent':
          return {
            tip,
            text: `${t.overspent(name(tip.envelopeId), this.money(tip.deficit, tip.currency))} ${
              tip.donorId ? t.overspentFix(name(tip.donorId)) : t.overspentNoDonor
            }`,
            action: tip.donorId
              ? {
                  label: t.transfer,
                  link: ['/envelopes', tip.donorId],
                  query: { transferTo: tip.envelopeId },
                }
              : null,
          };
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
