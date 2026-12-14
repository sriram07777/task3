# InternHub — Full-Stack Internship Portal

**Tagline:** *Find Your Opportunity. Build Your Future.*

InternHub is structured into two separate deployable folders (`frontend/` and `backend/`) so you can deploy them independently on Vercel:

- **Frontend:** `frontend/` (Target: `https://internship-find.vercel.app/`)
- **Backend:** `backend/` (Target: `https://internship-back.vercel.app/`)

## Project Structure

```text
InternHub/
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   └── vercel.json
│
├── backend/
│   ├── api/
│   │   └── index.js
│   ├── data/
│   │   └── internships.json
│   ├── server.js
│   ├── package.json
│   ├── vercel.json
│   ├── .gitignore
│   └── README.md
│
└── README.md
```

## Running Locally

### 1. Start the Backend (`http://localhost:5000`)

```bash
cd backend
node server.js
```

### 2. Start the Frontend (`http://localhost:3000`)

```bash
cd frontend
python -m http.server 3000
```

Then open `http://localhost:3000` in your browser. When running on `localhost` or `127.0.0.1`, `frontend/script.js` automatically connects to `http://localhost:5000`.

## Deploying to Vercel

Deploy **`backend/`** and **`frontend/`** as two separate Vercel projects:

### 1. Deploy Backend (`internship-back`)

1. Sign in to [Vercel](https://vercel.com) (or run `npx vercel login` in your terminal).
2. Deploy the `backend/` folder:
   - **Via CLI:**
     ```bash
     cd backend
     npx vercel --prod
     ```
   - **Via GitHub + Vercel Dashboard:** Push `InternHub` to GitHub, click **Add New → Project**, set **Root Directory** to `backend`, and name the project `internship-back` (if available on Vercel).
3. Copy your live backend URL (for example `https://internship-back.vercel.app`).

### 2. Deploy Frontend (`internship-find`)

1. Check `API_BASE_URL` at the top of `frontend/script.js` — it defaults to `https://internship-back.vercel.app` when hosted outside `localhost`. Update it if Vercel assigns a different backend URL.
2. Deploy the `frontend/` folder:
   - **Via CLI:**
     ```bash
     cd frontend
     npx vercel --prod
     ```
   - **Via GitHub + Vercel Dashboard:** Import the same repo again, set **Root Directory** to `frontend`, and name the project `internship-find` (if available on Vercel).
