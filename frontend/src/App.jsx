import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Landmark,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import AdminDashboard from './components/AdminDashboard.jsx'
import AdminLogin from './components/AdminLogin.jsx'
import CustomerForm from './components/CustomerForm.jsx'
import ResultCard from './components/ResultCard.jsx'
import { NUMERIC_FIELDS } from './data/customerFields.js'
import { apiUrl } from './services/api.js'

const EMPTY_CUSTOMER = {
  age: '',
  job: '',
  marital: '',
  education: '',
  default: '',
  balance: '',
  housing: '',
  loan: '',
  contact: '',
  day: '',
  month: '',
  pdays: '',
  previous: '',
  poutcome: '',
}

function PredictionPage() {
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER)
  const [prediction, setPrediction] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [apiStatus, setApiStatus] = useState('checking')
  const [accessStatus, setAccessStatus] = useState('checking')

  useEffect(() => {
    const controller = new AbortController()

    async function checkApi() {
      try {
        const response = await fetch(apiUrl('/health'), {
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error('Health check failed')
        }
        const health = await response.json()
        setApiStatus(health.status === 'ok' && health.model_loaded ? 'online' : 'offline')
      } catch {
        if (!controller.signal.aborted) {
          setApiStatus('offline')
        }
      }
    }

    checkApi()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function verifyAdminSession() {
      try {
        const response = await fetch(apiUrl('/admin/session'), {
          credentials: 'include',
          signal: controller.signal,
        })
        if (response.status === 401) {
          window.location.replace('/')
          return
        }
        if (!response.ok) {
          throw new Error('Could not verify administrator access.')
        }
        setAccessStatus('authorized')
      } catch {
        if (!controller.signal.aborted) {
          setAccessStatus('offline')
        }
      }
    }

    verifyAdminSession()
    return () => controller.abort()
  }, [])

  function handleChange(event) {
    const { name, value } = event.target
    setCustomer((current) => ({ ...current, [name]: value }))
    setPrediction(null)
    setError('')
  }

  function handleReset() {
    setCustomer({ ...EMPTY_CUSTOMER })
    setPrediction(null)
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setPrediction(null)

    const payload = Object.fromEntries(
      Object.entries(customer).map(([field, value]) => [
        field,
        NUMERIC_FIELDS.has(field) ? Number(value) : value,
      ]),
    )

    try {
      const response = await fetch(apiUrl('/predict'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()

      if (!response.ok) {
        const details = data.details
        let detailMessage = ''
        if (details && typeof details === 'object') {
          detailMessage = Object.entries(details)
            .map(([field, message]) =>
              Array.isArray(message)
                ? `${field.replaceAll('_', ' ')}: ${message.join(', ')}`
                : `${field}: ${message}`,
            )
            .join(' ')
        }
        throw new Error(
          [data.error || 'The prediction request failed.', detailMessage]
            .filter(Boolean)
            .join(' '),
        )
      }

      if (!['Yes', 'No'].includes(data.prediction)) {
        throw new Error('The server returned an unexpected prediction response.')
      }

      setPrediction(data)
      setApiStatus('online')
    } catch (requestError) {
      if (requestError instanceof TypeError) {
        setApiStatus('offline')
        setError(
          'Could not reach the prediction service. Check that the Flask backend is running at http://127.0.0.1:5000.',
        )
      } else {
        setError(requestError.message || 'Prediction failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (accessStatus !== 'authorized') {
    return (
      <main className="access-check-page">
        <div className="auth-lock-icon"><ShieldCheck size={21} /></div>
        <h1>{accessStatus === 'checking' ? 'Verifying admin access' : 'Backend unavailable'}</h1>
        <p>
          {accessStatus === 'checking'
            ? 'Checking your secure session before opening the prediction form.'
            : 'Could not verify your admin session. Start the Flask backend and sign in again.'}
        </p>
        {accessStatus === 'offline' && (
          <a className="button button-primary" href="/">Return to admin sign in</a>
        )}
      </main>
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Bankwise home">
          <span className="brand-mark">
            <Landmark size={21} strokeWidth={2.2} />
          </span>
          <span className="brand-name">
            bankwise<span>.</span>
          </span>
        </a>
        <div className="topbar-right">
          <span className="workspace-label">MARKETING INTELLIGENCE</span>
          <a className="button button-secondary topbar-admin-link" href="/admin">
            <ShieldCheck size={15} />
            Dashboard
          </a>
          <span className={`api-indicator api-${apiStatus}`}>
            <span className="status-dot" />
            {apiStatus === 'checking'
              ? 'Checking API'
              : apiStatus === 'online'
                ? 'API connected'
                : 'API offline'}
          </span>
          <div className="profile-avatar" aria-label="Analyst workspace">
            A
          </div>
        </div>
      </header>

      <main className="page-content">
        <section className="page-heading">
          <div>
            <div className="eyebrow">
              <span className="eyebrow-line" />
              DECISION SUPPORT · CUSTOMER OUTREACH
            </div>
            <h1>Subscription <span>predictor</span></h1>
            <p className="page-description">
              Explore the likelihood of a term deposit subscription using customer
              and historical campaign details.
            </p>
          </div>
          <div className="model-badge">
            <span className="model-badge-icon"><Sparkles size={15} /></span>
            <span><strong>Original SVM</strong><small>Selected model</small></span>
          </div>
        </section>

        <div className="dashboard-grid">
          <CustomerForm
            customer={customer}
            loading={loading}
            onChange={handleChange}
            onReset={handleReset}
            onSubmit={handleSubmit}
          />

          <aside className="insight-column" aria-label="Prediction insights">
            <ResultCard error={error} loading={loading} prediction={prediction} />

            <section className="metrics-card">
              <div className="card-overline">
                <span className="metric-icon"><BarChart3 size={16} /></span>
                MODEL SNAPSHOT
              </div>
              <div className="metric-main">
                <span className="metric-value">83.78<span>%</span></span>
                <span className="metric-label">Overall accuracy</span>
              </div>
              <div className="metric-divider" />
              <div className="metric-row">
                <div>
                  <span className="metric-row-value">46.17%</span>
                  <span className="metric-row-label">Yes-class F1-score</span>
                </div>
                <span className="metric-check"><BadgeCheck size={17} /></span>
              </div>
              <div className="metric-note">
                <ShieldCheck size={15} />
                <span>Evaluation on held-out data</span>
              </div>
            </section>

            <section className="guidance-card">
              <span className="guidance-icon"><ArrowUpRight size={17} /></span>
              <div>
                <h3>Use as a guide</h3>
                <p>
                  Predictions support campaign planning and are not a guarantee
                  of customer behavior.
                </p>
              </div>
            </section>
          </aside>
        </div>

        <footer className="page-footer">
          <span>Bank Marketing Subscription Prediction</span>
          <span>IT3051 · Fundamentals of Data Mining</span>
        </footer>
      </main>
    </div>
  )
}

function App() {
  const [path, setPath] = useState(window.location.pathname)

  useEffect(() => {
    function updatePath() {
      setPath(window.location.pathname)
    }

    window.addEventListener('popstate', updatePath)
    return () => window.removeEventListener('popstate', updatePath)
  }, [])

  if (path === '/admin') {
    return <AdminDashboard />
  }
  if (path === '/predict') {
    return <PredictionPage />
  }
  return <AdminLogin />
}

export default App
