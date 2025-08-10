# Opendoor CRM — Cloud (Firebase + Roles)

## Что это
Командная CRM: вход по Google, общая Firestore-база, роли (owner/manager/warehouse/accountant/courier), PWA (офлайн, установка на Домой).

## Шаги запуска (10 минут)
1) Firebase Console → создать проект → Firestore (Production).
2) Project settings → Your apps → Web app → **скопировать конфиг** и вставить в `firebase-config.js`.
3) Firestore → Rules → вставить `firestore.rules` → Publish.
4) Залить всё содержимое папки в GitHub Pages (заменить старые файлы).
5) Открыть сайт → **Войти** (Google).
6) Для сотрудников: в коллекции `users/{uid}` создать документы и выдать поле `role`.

## Роли
- owner: полный доступ.
- manager: создание/редактирование сделок и клиентов.
- warehouse: поля `warehouse.*` и `stage` (Доставка/Установка).
- accountant: поля `payment.*`.
- courier: поля `delivery.*`.

## Где править
- UI/логика: `app.js`
- Стили: `styles.css`
- Иконки PWA: `apple-touch-icon.png`, `assets/icon-192.png`, `assets/icon-512.png`
- Правила: `firestore.rules`

