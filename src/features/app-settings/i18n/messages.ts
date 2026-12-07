import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    language: 'Мова',
    theme: 'Тема',
    themes: { dark: 'Темна', light: 'Світла' },
    languages: { uk: 'Українська', en: 'English' },
    install: 'Встановити застосунок',
    installText: 'Копійчина відкриватиметься з головного екрана, як звичайний застосунок.',
    iosSteps: 'На iPhone: «Поділитися» → «На початковий екран» у Safari.',
  },
  en: {
    language: 'Language',
    theme: 'Theme',
    themes: { dark: 'Dark', light: 'Light' },
    languages: { uk: 'Українська', en: 'English' },
    install: 'Install the app',
    installText: 'Kopiychyna will open from the home screen like a regular app.',
    iosSteps: 'On iPhone: Share → Add to Home Screen in Safari.',
  },
});
