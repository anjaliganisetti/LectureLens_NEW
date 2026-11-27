# LectureLens AI

AI-Powered Lecture Recording to Notes, Summaries, Interactive Quizzes, and Grounded Q&A.

## Project Architecture

- **Frontend (`/`)**: React.js, Vite, JavaScript, Tailwind CSS, React Router DOM, Lucide React, and Recharts.
- **Backend (`/backend`)**: Python Flask, Flask-CORS, Flask-SQLAlchemy (SQLite `lecturelens.db`), Flask-JWT-Extended, and the Google Gemini Python SDK (`google-genai`).

## Running Locally in VS Code

### 1. Start the Python Flask Backend

Open a terminal in VS Code and navigate to `backend/`:

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

- **Windows (PowerShell)**: `.\venv\Scripts\Activate.ps1`
- **macOS / Linux**: `source venv/bin/activate`

Install Python dependencies and configure environment variables:

```bash
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and set your `GEMINI_API_KEY`, `FLASK_SECRET_KEY`, and `JWT_SECRET_KEY`.
*(Optional: install `ffmpeg` on your system PATH if you want to upload video files such as MP4/MOV/MKV so audio can be extracted automatically.)*

Start the Flask server on port `5000`:

```bash
python app.py
```

On startup, SQLAlchemy automatically creates `backend/lecturelens.db` with the `users`, `lectures`, `transcripts`, `notes`, `quizzes`, `quiz_results`, and `chat_history` tables.

### 2. Start the React + Vite Frontend

Open a second terminal at the project root:

```bash
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:3000` and proxies `/api/*` requests directly to `http://127.0.0.1:5000`.
