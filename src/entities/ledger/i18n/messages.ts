import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    goal: (target: string) => `Ціль ${target}`,
    goalProgress: (name: string) => `Прогрес цілі «${name}»`,
    overspent: 'Перевитрата',
    saving: 'Відкладення',
  },
  en: {
    goal: (target: string) => `Goal ${target}`,
    goalProgress: (name: string) => `Progress toward "${name}"`,
    overspent: 'Overspent',
    saving: 'Savings',
  },
});
