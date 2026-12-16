import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Ledger, type Income } from '@entities/ledger';
import { Membership } from '@entities/session';
import { IncomeDialog } from '@features/add-income';
import { Rates } from '@shared/api';
import { I18n, LOCALE_TAGS, capitalize, injectMessages, injectMoneyFormat } from '@shared/i18n';
import { monthOf, total } from '@shared/lib';
import { VdBadge } from '@vadem/ui/badge';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VD_EMPTY_STATE } from '@vadem/ui/empty-state';
import { VdIcon } from '@vadem/ui/icon';
import { MESSAGES } from '../i18n/messages';

interface MonthGroup {
  month: string;
  label: string;
  total: string;
  incomes: Income[];
}

@Component({
  selector: 'kp-incomes-page',
  imports: [RouterLink, IncomeDialog, VdBadge, VdButton, VD_CARD, VD_EMPTY_STATE, VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './incomes-page.scss',
  templateUrl: './incomes-page.html',
})
export class IncomesPage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  private readonly i18n = inject(I18n);
  protected readonly money = injectMoneyFormat();
  protected readonly adding = signal(false);
  protected readonly unallocated = this.ledger.unallocated;

  protected readonly groups = computed<MonthGroup[]>(() => {
    const tag = LOCALE_TAGS[this.i18n.locale()];
    const months = new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' });
    const base = this.membership.household()?.baseCurrency ?? 'UAH';
    const groups = new Map<string, Income[]>();
    for (const income of this.ledger.incomes()) {
      const month = monthOf(income.receivedOn);
      groups.set(month, [...(groups.get(month) ?? []), income]);
    }
    return [...groups]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, incomes]) => ({
        month,
        label: capitalize(months.format(new Date(`${month}-15T12:00:00`))),
        total: this.money(total(incomes, base, this.rates.table()).amount, base),
        incomes,
      }));
  });

  private readonly days = computed(
    () =>
      new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], { day: 'numeric', month: 'short' }),
  );

  protected day(date: string): string {
    return this.days().format(new Date(`${date}T12:00:00`));
  }

  protected left(income: Income): number {
    return this.ledger.remaining().get(income.id) ?? 0;
  }
}
