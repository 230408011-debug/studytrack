# StudyTrack – Course and Task Tracker

CMP309 Web Programming – Final Project  
**Author:** Özcan Öztürk  
**Student ID:** 230408011  
**GitHub Repository:** https://github.com/230408011-debug/studytrack

StudyTrack is a local, single-user course and task tracker built for university students to manage courses and assignment deadlines in one place.

## Features

- **User Authentication (Login / Register):** Register a new account or sign in with email and password (salted `scrypt` password hashing and persistent SQLite sessions). Each user manages their own courses, tasks, and saved notes.
- **Save Panel:** Dedicated Save Panel to write and save persistent study notes in SQLite with last-saved timestamp and unsaved-changes status, plus one-click **JSON backup export and import/restore** of all saved courses, tasks, and notes.
- **Dashboard & Progress:** Displays Total, Pending, Completed, and Overdue counts, overall and per-course completion progress bars, up to five unfinished tasks ordered by due date, and a built-in **Pomodoro Study Timer** (25m Focus / 5m Short Break / 15m Long Break).
- **Search, Filters & Sorting:** Case-insensitive title search combined with Course, State (`All`, `Pending`, `Completed`, `Overdue`), and Sort (`Due date`, `Priority`, `Title`) controls.
- **Productivity Extras:** Persistent **Dark / Light theme toggle**, quick due-date presets (`Today`, `Tomorrow`, `+3 days`, `+1 week`), `"Due today"` badges, and **keyboard shortcuts** (`1–4`, `N`, `?`, `Esc`).
- **Courses:** Add, view, edit, and delete courses with a required code and title. Courses that still have tasks cannot be deleted until their tasks are removed (`409 Conflict`).
- **Tasks:** Add and edit tasks with a title, existing course, due date (`YYYY-MM-DD`), priority (`Low`, `Normal`, or `High`), and an optional description.
- **Task actions:** Mark tasks complete, reopen completed tasks, or delete tasks with a confirmation prompt (cancelling leaves the record unchanged).
- **Search and filters:** Case-insensitive title search combined with Course and State (`All`, `Pending`, `Completed`, `Overdue`) filters.
- **Dashboard:** Displays Total, Pending, Completed, and Overdue counts plus up to five unfinished tasks ordered by due date. An unfinished task is overdue if its due date is before today's local date (tasks due today are not overdue).
- **Persistence and feedback:** Stores records in SQLite (`server/data/studytrack.db`) so data remains after restart. Includes client and server validation, loading/empty/error states, and keeps form values intact on failed saves.
- **Responsive layout:** Works on desktop and phone screens, with labelled inputs and text + colour status badges.

## Tech Stack

- **Frontend:** React, Vite, plain CSS (`Navigation`, `SummaryCard`, `CourseList`, `TaskList`, `TaskForm`, `FilterBar`)
- **Backend:** Node.js, Express 5
- **Database:** SQLite (`sqlite3`)

## Project Structure

```text
.
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # Navigation, SummaryCard, CourseList, TaskList, TaskForm, FilterBar, ConfirmDialog
│   │   ├── utils/          # Local date and overdue helpers
│   │   ├── api.js          # Fetch API wrapper
│   │   ├── App.jsx         # Main application state and views
│   │   └── styles.css      # Plain CSS responsive styling
│   └── vite.config.js      # Vite config with /api proxy to Express
├── server/                 # Express 5 + SQLite backend
│   ├── src/
│   │   ├── routes/         # /api/courses and /api/tasks routers
│   │   ├── db.js           # SQLite initialization and query helpers
│   │   ├── validation.js   # Input and calendar date validation
│   │   ├── app.js          # Express app and static build serving
│   │   └── index.js        # Server entry point
│   └── test/               # Automated API and persistence tests
└── package.json            # Root convenience scripts
```

## Setup and Running

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Development mode (Vite dev server + Express API)

Run the backend and frontend in two separate terminals:

```bash
npm run dev:server
```

```bash
npm run dev:client
```

Open `http://localhost:5173`. Vite forwards `/api/*` requests to `http://localhost:3001`.

### 3. Production build (single local server)

Build the React app and let Express serve both the built frontend and the API:

```bash
npm run build
npm start
```

Open `http://localhost:3001`.

### 4. Run automated tests

```bash
npm test
```

## API Reference

All endpoints return JSON.

| Method | Endpoint | Description | Status Codes |
| ------ | -------- | ----------- | ------------ |
| `POST` | `/api/auth/register` | Create a new user account and start a session | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | Log in with email and password | `200`, `400`, `401` |
| `GET` | `/api/auth/me` | Return the currently authenticated user | `200`, `401` |
| `POST` | `/api/auth/logout` | End the current session | `200`, `401` |
| `PUT` | `/api/auth/notes` | Save study notes in the Save Panel | `200`, `400`, `401` |
| `POST` | `/api/auth/import` | Restore courses, tasks, and notes from a JSON backup | `200`, `400`, `401` |
| `GET` | `/api/courses` | List all courses with task counts | `200`, `401` |
| `POST` | `/api/courses` | Create a course (`code`, `title`) | `201`, `400` |
| `PUT` | `/api/courses/:id` | Update a course | `200`, `400`, `404` |
| `DELETE` | `/api/courses/:id` | Delete a course (only if it has no tasks) | `200`, `400`, `404`, `409` |
| `GET` | `/api/tasks` | List all tasks | `200` |
| `POST` | `/api/tasks` | Create a task (`title`, `courseId`, `dueDate`, `priority`, optional `description`) | `201`, `400` |
| `PUT` | `/api/tasks/:id` | Update a task or toggle `completed` (`0` or `1`) | `200`, `400`, `404` |
| `DELETE` | `/api/tasks/:id` | Delete a task | `200`, `400`, `404` |

## Database Schema

- **`courses`**: `id`, `code`, `title`
- **`tasks`**: `id`, `courseId` (FK -> `courses.id` with `ON DELETE RESTRICT`), `title`, `description`, `dueDate` (`YYYY-MM-DD`), `priority` (`Low` | `Normal` | `High`), `completed` (`0` | `1`)
