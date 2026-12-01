# Fitness

Home strength training with ready-made programs, guided workouts and local progress tracking.

## About

Fitness is a browser app for training at home with dumbbells, a barbell, body weight and the floor.

The app provides complete eight-week programs for three, four or five sessions per week. It guides you through warm-ups, exercises, sets and rest periods, then saves your results and uses them to suggest the next training load. Programs are fixed and sequential, with a calendar and workout history.

## Features

- three complete training programs with automatic scheduling
- a five-day program with weekend rest and leg training in sessions 1, 3 and 5
- step-by-step workouts with rest timers, pause and session recovery
- 26 exercises with technique instructions and embedded video demonstrations
- progression based on completed sets, available weights and effort feedback
- weekly program overview, workout history, personal records and progress charts
- body weight tracking, a BMI gauge and configurable in-app measurement reminders
- Russian and English interfaces with a persistent language switcher
- local data storage and JSON backup import/export
- responsive layout, light/dark themes and installable PWA support

## Tech Stack

- Vue 3
- TypeScript
- Vite
- Tailwind CSS
- Vue Router
- Pinia
- Dexie.js / IndexedDB
- Chart.js
- Lucide Icons
- Vite PWA
- Vitest and Playwright

## Getting Started

Requires Node.js 22.12+.

```sh
npm install
npm run dev
```

Vite opens the app in your browser and selects the next available port if its default port is busy. The actual address is printed in the terminal.

Choose a program and enter your height, age and current weight. Equipment settings are preconfigured and can be edited in Settings. Start the next workout from the home screen.

To create and preview a production build:

```sh
npm run build
npm run preview
```

## Data and Offline Use

Workout history, equipment settings, language preferences and body measurements are stored locally in your browser. Use JSON export/import in Settings to back up or transfer your data. Different devices, browsers and site addresses, including different ports, have separate storage.

PWA offline caching is enabled in production builds. Exercise videos are embedded from YouTube and require an internet connection; written technique instructions remain available with the app. In-app reminders appear while the app is open.

## References

Training principles and exercise technique references include [ACSM](https://acsm.org/resistance-training-guidelines-update-2026/) and the [ACE exercise library](https://www.acefitness.org/resources/everyone/exercise-library/). The programs are adapted for this app's equipment and schedule.

Video authors and source links are shown with each demonstration. Videos use the official YouTube player; the app does not host or redistribute the video files.
