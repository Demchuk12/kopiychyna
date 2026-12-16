import { defineMessages } from '@shared/i18n';

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

export const MESSAGES = defineMessages({
  uk: {
    title: 'Поради',
    spike: (name: string, spent: string, usual: string) =>
      `«${name}»: цього місяця вже ${spent}, хоча зазвичай ${usual} за весь місяць.`,
    savingsLow: (rate: number) =>
      `Минулого місяця відкладено лише ${percent(rate)} доходу. Орієнтир — 20%: почніть хоча б з 10%.`,
    savingsGood: (rate: number) => `Минулого місяця не витрачено ${percent(rate)} доходу.`,
    cushion: (months: string, target: string) =>
      `Заощаджень вистачить на ${months} міс. звичних витрат. Подушка безпеки — 3 місяці, тобто ${target}.`,
    goalPace: (name: string, monthly: string, months: number) =>
      `Щоб встигнути з ціллю «${name}», відкладайте ${monthly} на місяць ще ${months} міс.`,
    goalReached: (name: string) => `Ціль «${name}» досягнута!`,
    noSavings: 'Немає жодного конверта для відкладень. Створіть хоча б подушку безпеки.',
    more: (count: number) => `Показати ще ${count}`,
    open: 'Відкрити',
  },
  en: {
    title: 'Tips',
    spike: (name: string, spent: string, usual: string) =>
      `"${name}": ${spent} already this month, while a whole month usually takes ${usual}.`,
    savingsLow: (rate: number) =>
      `Last month only ${percent(rate)} of income was saved. Aim for 20%; start with at least 10%.`,
    savingsGood: (rate: number) => `Last month ${percent(rate)} of income was left unspent.`,
    cushion: (months: string, target: string) =>
      `Savings cover ${months} months of usual spending. An emergency fund is 3 months: ${target}.`,
    goalPace: (name: string, monthly: string, months: number) =>
      `To reach "${name}" in time, put aside ${monthly} a month for ${months} more months.`,
    goalReached: (name: string) => `Goal "${name}" reached!`,
    noSavings: 'There is no savings envelope. Create at least an emergency fund.',
    more: (count: number) => `Show ${count} more`,
    open: 'Open',
  },
});
