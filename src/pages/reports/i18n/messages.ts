import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Звіти',
    previous: 'Попередній місяць',
    next: 'Наступний місяць',
    income: 'Дохід',
    spending: 'Витрати',
    savingsRate: 'Не витрачено',
    savingsCaption: 'орієнтир — від 20%',
    trend: 'Дохід і витрати',
    trendText: (base: string) => `Останні 6 місяців, ${base}`,
    month: 'Місяць',
    rates: (date: string) => `Інші валюти перераховано за курсом НБУ на ${date}.`,
  },
  en: {
    title: 'Reports',
    previous: 'Previous month',
    next: 'Next month',
    income: 'Income',
    spending: 'Spending',
    savingsRate: 'Left unspent',
    savingsCaption: 'aim for 20% or more',
    trend: 'Income and spending',
    trendText: (base: string) => `Last 6 months, ${base}`,
    month: 'Month',
    rates: (date: string) => `Other currencies converted at the NBU rate of ${date}.`,
  },
});
