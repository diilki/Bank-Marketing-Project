# Bankwise frontend

React, Vite, and Tailwind CSS interface for the bank marketing subscription prediction API.

## Run locally

Start the Flask API in a separate terminal first:

```powershell
cd backend
python app.py
```

Then start the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://127.0.0.1:5173`.

The Vite development server proxies `/api` requests to Flask on
`http://127.0.0.1:5000`. To use a separately hosted API, set
`VITE_API_BASE_URL` in `.env` to the API base URL.

## Check the frontend

```powershell
npm run lint
npm run build
```
