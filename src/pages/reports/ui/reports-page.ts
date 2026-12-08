import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Ledger, monthlyTotals, periodTotals, savingsRate } from '@entities/ledger';
import { Membership } from '@entities/session';
import { Rates } from '@shared/api';
import { I18n, LOCALE_TAGS, formatPeriod, injectMessages, injectMoneyFormat } from '@shared/i18n';
import {
  localDate,
  monthOf,
  monthPeriod,
  monthsIn,
  monthsPeriod,
  shiftMonth,
  type Period,
} from '@shared/lib';
import { VdButton } from '@vadem/ui/button';
import { VD_CARD } from '@vadem/ui/card';
import { VdBarChart } from '@vadem/ui/chart';
import { VdDateRangePicker, type VdDateRange } from '@vadem/ui/date-range-picker';
import { VdIcon } from '@vadem/ui/icon';
import { VdStat } from '@vadem/ui/stat';
import { MonthBreakdown } from '@widgets/month-breakdown';
import { MonthPlanCard } from '@widgets/month-plan';
import { MESSAGES } from '../i18n/messages';

/** The trend shows at least this many months, ending with the period's last month. */
const TREND_MONTHS = 6;

/** How the arrows move a period: by its own length; a custom span has no arrows. */
type Unit = 'month' | 'quarter' | 'year' | 'custom';
type Preset = 'thisMonth' | 'lastMonth' | 'quarter' | 'year' | 'custom';

const STEP: Record<Exclude<Unit, 'custom'>, number> = { month: 1, quarter: 3, year: 12 };

@Component({
  selector: 'kp-reports-page',
  imports: [
    VdButton,
    VD_CARD,
    VdBarChart,
    VdDateRangePicker,
    VdIcon,
    VdStat,
    MonthBreakdown,
    MonthPlanCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './reports-page.scss',
  templateUrl: './reports-page.html',
})
export class ReportsPage {
  protected readonly t = injectMessages(MESSAGES);
  private readonly ledger = inject(Ledger);
  private readonly membership = inject(Membership);
  private readonly rates = inject(Rates);
  protected readonly i18n = inject(I18n);
  private readonly money = injectMoneyFormat();

  protected readonly today = localDate();
  private readonly current = monthOf(this.today);

  protected readonly presets: readonly Preset[] = [
    'thisMonth',
    'lastMonth',
    'quarter',
    'year',
    'custom',
  ];

  protected readonly unit = signal<Unit>('month');
  protected readonly period = signal<Period>(monthPeriod(this.current));

  protected readonly active = computed<Preset | null>(() => {
    if (this.unit() === 'custom') return 'custom';
    const period = this.period();
    return (
      (['thisMonth', 'lastMonth', 'quarter', 'year'] as const).find((preset) => {
        const value = this.presetValue(preset);
        return value.unit === this.unit() && same(value.period, period);
      }) ?? null
    );
  });

  /** The unit the arrows step by; a custom span has none, so its arrows are hidden. */
  protected readonly step = computed(() => {
    const unit = this.unit();
    return unit === 'custom' ? 'month' : unit;
  });

  protected readonly canNext = computed(() => {
    const unit = this.unit();
    return unit !== 'custom' && this.shifted(unit, 1).from <= this.today;
  });

  protected readonly base = computed(() => this.membership.household()?.baseCurrency ?? 'UAH');
  /** Charts take major units; their labels go through the same money format. */
  protected readonly format = (major: number) => this.money(Math.round(major * 100), this.base());

  protected readonly periodLabel = computed(() => formatPeriod(this.period(), this.i18n.locale()));
  protected readonly range = computed<VdDateRange>(() => ({
    start: this.period().from,
    end: this.period().to,
  }));

  protected readonly stats = computed(() => {
    const totals = periodTotals(
      this.period(),
      this.ledger.incomes(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      this.base(),
      this.rates.table(),
    );
    const rate = savingsRate(totals);
    return {
      income: this.money(totals.income, this.base()),
      spending: this.money(totals.spending, this.base()),
      rate: rate === null ? '—' : `${Math.round(rate * 100)}%`,
      sentiment:
        rate === null ? 'neutral' : rate >= 0.2 ? 'positive' : rate < 0.1 ? 'negative' : 'neutral',
    } as const;
  });

  protected readonly trend = computed(() => {
    let months = monthsIn(this.period());
    if (months.length < TREND_MONTHS) {
      const last = months[months.length - 1];
      months = Array.from({ length: TREND_MONTHS }, (_, i) =>
        shiftMonth(last, i - TREND_MONTHS + 1),
      );
    }
    const totals = monthlyTotals(
      months,
      this.ledger.incomes(),
      this.ledger.expenses(),
      this.ledger.envelopes(),
      this.base(),
      this.rates.table(),
    );
    const short = new Intl.DateTimeFormat(LOCALE_TAGS[this.i18n.locale()], {
      month: 'short',
      ...(months[0].slice(0, 4) !== months[months.length - 1].slice(0, 4)
        ? { year: '2-digit' as const }
        : {}),
    });
    return {
      categories: months.map((m) => short.format(new Date(`${m}-15T12:00:00`))),
      series: [
        { name: this.t().income, values: totals.income.map((v) => v / 100) },
        { name: this.t().spending, values: totals.spending.map((v) => v / 100) },
      ],
    };
  });

  protected readonly ratesNote = computed(() => {
    const mixed =
      this.ledger.envelopes().some((e) => e.currency !== this.base()) ||
      this.ledger.incomes().some((i) => i.currency !== this.base());
    const date = this.rates.date();
    return mixed && date ? this.t().rates(date) : '';
  });

  protected choose(preset: Preset): void {
    if (preset === 'custom') {
      this.unit.set('custom');
      return;
    }
    const { unit, period } = this.presetValue(preset);
    this.unit.set(unit);
    this.period.set(period);
  }

  protected pick(range: VdDateRange | null): void {
    if (!range) return;
    this.unit.set('custom');
    this.period.set({ from: range.start, to: range.end });
  }

  protected shift(offset: number): void {
    const unit = this.unit();
    if (unit === 'custom') return;
    const next = this.shifted(unit, offset);
    if (next.from <= this.today) this.period.set(next);
  }

  private shifted(unit: Exclude<Unit, 'custom'>, offset: number): Period {
    const step = STEP[unit] * offset;
    const { from, to } = this.period();
    return monthsPeriod(shiftMonth(monthOf(from), step), shiftMonth(monthOf(to), step));
  }

  private presetValue(preset: Exclude<Preset, 'custom'>): {
    unit: Exclude<Unit, 'custom'>;
    period: Period;
  } {
    const year = this.current.slice(0, 4);
    const month = Number(this.current.slice(5, 7));
    switch (preset) {
      case 'thisMonth':
        return { unit: 'month', period: monthPeriod(this.current) };
      case 'lastMonth':
        return { unit: 'month', period: monthPeriod(shiftMonth(this.current, -1)) };
      case 'quarter': {
        const first = `${year}-${String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, '0')}`;
        return { unit: 'quarter', period: monthsPeriod(first, shiftMonth(first, 2)) };
      }
      case 'year':
        return { unit: 'year', period: monthsPeriod(`${year}-01`, `${year}-12`) };
    }
  }
}

const same = (a: Period, b: Period) => a.from === b.from && a.to === b.to;
