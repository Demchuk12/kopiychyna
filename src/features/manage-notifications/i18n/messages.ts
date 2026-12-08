import { defineMessages } from '@shared/i18n';

export const MESSAGES = defineMessages({
  uk: {
    title: 'Сповіщення',
    device: 'Сповіщення на цьому пристрої',
    unsupported:
      'Тут сповіщення недоступні. На iPhone спершу встановіть застосунок на головний екран і відкрийте його звідти.',
    denied:
      'Сповіщення заборонено в налаштуваннях браузера або телефона. Дозвольте їх для Копійчини й оновіть сторінку.',
    topicsLabel: 'Про що сповіщати',
    topics: {
      recurring: 'Регулярні платежі, о 9:00 у день платежу',
      overspent: 'Конверт пішов у мінус після витрати партнера',
      partner_income: 'Партнер записав дохід',
    },
    test: 'Надіслати пробне',
    testSent: 'Пробне сповіщення надіслано.',
    testNone: 'Жоден пристрій не отримав сповіщення.',
    failed: 'Не вдалося змінити сповіщення',
  },
  en: {
    title: 'Notifications',
    device: 'Notifications on this device',
    unsupported:
      'Notifications are not available here. On an iPhone, add the app to the home screen first and open it from there.',
    denied:
      'Notifications are blocked in the browser or phone settings. Allow them for Kopiychyna and reload the page.',
    topicsLabel: 'Notify about',
    topics: {
      recurring: 'Recurring payments, at 9:00 on the day',
      overspent: "An envelope went into the red after the partner's expense",
      partner_income: 'The partner recorded income',
    },
    test: 'Send a test',
    testSent: 'Test notification sent.',
    testNone: 'No device received the notification.',
    failed: 'Could not change notifications',
  },
});
