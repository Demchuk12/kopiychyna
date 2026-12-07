import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Встановіть Копійчину',
    text: 'Вона відкриватиметься з головного екрана на весь екран, як звичайний застосунок.',
    install: 'Встановити',
    dismiss: 'Не зараз',
    ios: {
      step1: 'Натисніть «Поділитися»',
      step2: 'Оберіть «На початковий екран»',
      step3: 'Натисніть «Додати»',
    },
    menu: {
      step1: 'Відкрийте меню браузера',
      step2: 'Оберіть «Встановити застосунок» або «Додати на головний екран»',
    },
    inApp:
      'Цей вбудований браузер не вміє встановлювати застосунки. Відкрийте посилання в Chrome або Safari: меню «⋯» → «Відкрити в браузері».',
  },
  en: {
    title: 'Install Kopiychyna',
    text: 'It will open from the home screen, full screen, like a regular app.',
    install: 'Install',
    dismiss: 'Not now',
    ios: {
      step1: 'Tap Share',
      step2: 'Choose Add to Home Screen',
      step3: 'Tap Add',
    },
    menu: {
      step1: "Open the browser's menu",
      step2: 'Choose Install app or Add to Home screen',
    },
    inApp:
      "This built-in browser can't install apps. Open the link in Chrome or Safari: the ⋯ menu → Open in browser.",
  },
});
