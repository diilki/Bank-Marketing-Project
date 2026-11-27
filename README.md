# Bankwise Bank Marketing Prediction

Bankwise is a local web application for estimating whether a bank customer may subscribe to a term deposit. It includes an administrator sign-in, a customer prediction form, and a dashboard with saved prediction history.

## Features

- Admin sign-in backed by Flask sessions
- Customer profile form with input validation
- Subscription predictions from the included scikit-learn model
- Dashboard with prediction totals, searchable customer records, and prediction filters
- SQLite history stored locally by the backend
- React and Vite frontend with a development proxy to Flask

## Dataset

The model is based on the [UCI Bank Marketing dataset](https://archive.ics.uci.edu/dataset/222/bank%2Bmarketing), which records phone-based direct marketing campaigns for a Portuguese bank. The full `bank-full` variant contains 45,211 customer records and the prediction target `y`, indicating whether a customer subscribed to a term deposit (`yes` or `no`). UCI lists 16 input attributes for this variant.

The application collects a subset of 14 source attributes. The original dataset also includes `duration` (call length) and `campaign` (number of contacts in the current campaign); those fields are not entered in this form.

| Category | Fields |
| --- | --- |
| Customer profile | `age`, `job`, `marital`, `education` |
| Banking details | `default`, `balance`, `housing`, `loan` |
| Current contact | `contact`, `day`, `month` |
| Previous contact history | `pdays`, `previous`, `poutcome` |

`unknown` is a category value in the source data. For `pdays`, this application accepts `999` to mean the customer has never been contacted; the backend converts that value and adds a derived `previously_contacted` feature before prediction. The source CSV is not included in this repository; the fitted model and preprocessor are included under `backend/model_artifacts/`.

## Requirements

- Python 3.12 recommended
- Node.js 20 or newer
- npm

## Setup

### Backend

From the project root, create and activate a virtual environment, install the backend packages, and copy the environment template:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and replace the placeholder Flask secret and admin password with private values. The password must be at least 12 characters; the secret key must be at least 32 characters.

Start Flask from the `backend` directory:

```powershell
python app.py
```

### Frontend

In a second terminal, from the project root:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite, usually <http://127.0.0.1:5173>.

The Vite development server proxies API requests to Flask on `127.0.0.1:5000`. If the backend runs elsewhere, set `VITE_API_BASE_URL` in `frontend/.env` to its base URL.

## Local data and model files

The fitted model and preprocessor are included in `backend/model_artifacts/`. Prediction history is created at `backend/data/predictions.sqlite3` and is ignored by Git so local customer records are not published.

## Checks

Frontend lint and production build:

```powershell
cd frontend
npm run lint
npm run build
```

Backend tests:

```powershell
cd backend
python -m unittest
```

## Security

Never commit `.env` files, real admin passwords, session secrets, or customer records. Configure new secrets for each deployment. The included Flask development server is intended for local use; use an appropriate production server and HTTPS for deployment.
