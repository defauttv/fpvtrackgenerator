# FPV Track Generator

Генератор трасс для FPV-гонок и тренировок (веб + Android через Capacitor).

## Возможности
- Уровни сложности: **Новичок**, **Средний**, **Про**.
- Классы дронов / стили: **Tinywhoop / Cinewhoop**, **3–3.5"**, **5" Racing**, **Freestyle / Flow**.
- Фокусы тренировки элементов: **Split-S**, **Powerloop**, **Dive / Mattyflip**, **Gates & Slalom**, **Flow / Line building**.
- Интерактивный холст (Canvas): зум (колесо/пинч/кнопки), перетаскивание, нумерация и направление трассы, легенда, статистика.
- Сохранение в `localStorage` (фильтры, избранные трассы) и экспорт в **PNG** / **JSON**.

## Разработка
```bash
npm ci
npm run dev        # vite dev-server
npm run build      # tsc --noEmit && vite build -> dist/
```

## Android (Capacitor)
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

## CI
Workflow `.github/workflows/build-apk.yml` собирается по push в `main` и через `workflow_dispatch`:
Node.js 20, Java 17 (Temurin), Android SDK → `npm ci` → `npm run build` → `npx cap sync android` → `./gradlew assembleDebug` → артефакт `fpv-track-generator-debug-apk` (`app-debug.apk`).

