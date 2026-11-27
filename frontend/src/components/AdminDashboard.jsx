import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowRight,
  Eye,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Landmark,
  ListFilter,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { apiUrl } from '../services/api.js'

const PAGE_SIZE = 15
const FIELD_LABELS = {
  age: 'Age',
  job: 'Occupation',
  marital: 'Marital status',
  education: 'Education',
  default: 'Credit in default',
  balance: 'Account balance',
  housing: 'Housing loan',
  loan: 'Personal loan',
  contact: 'Contact method',
  day: 'Contact day',
  month: 'Contact month',
  pdays: 'Days since previous contact',
  previous: 'Previous contacts',
  poutcome: 'Previous campaign outcome',
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString()
}

function formatCustomerValue(field, value) {
  if (field === 'pdays' && value === 999) {
    return '999 (never contacted)'
  }
  return String(value)
}

function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [refreshNumber, setRefreshNumber] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [predictionFilter, setPredictionFilter] = useState('')
  const [selectedRecord, setSelectedRecord] = useState(null)
  const dialogRef = useRef(null)
  const returnFocusRef = useRef(null)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setOffset(0)
      setSearchQuery(searchInput.trim())
    }, 250)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  useEffect(() => {
    if (!selectedRecord) return undefined

    const focusableSelector = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'
    const focusableElements = dialogRef.current?.querySelectorAll(focusableSelector)
    const firstFocusable = focusableElements?.[0]
    const lastFocusable = focusableElements?.[focusableElements.length - 1]

    firstFocusable?.focus()

    function closeOnKeydown(event) {
      if (event.key === 'Escape') {
        setSelectedRecord(null)
        window.requestAnimationFrame(() => returnFocusRef.current?.focus())
        return
      }

      if (event.key === 'Tab' && firstFocusable && lastFocusable) {
        if (event.shiftKey && document.activeElement === firstFocusable) {
          event.preventDefault()
          lastFocusable.focus()
        } else if (!event.shiftKey && document.activeElement === lastFocusable) {
          event.preventDefault()
          firstFocusable.focus()
        }
      }
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnKeydown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnKeydown)
    }
  }, [selectedRecord])

  function closeRecordDetails() {
    setSelectedRecord(null)
    window.requestAnimationFrame(() => returnFocusRef.current?.focus())
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadDashboard() {
      setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({
          limit: String(PAGE_SIZE),
          offset: String(offset),
        })
        if (searchQuery) params.set('search', searchQuery)
        if (predictionFilter) params.set('prediction', predictionFilter)

        const response = await fetch(
          `${apiUrl('/admin/dashboard')}?${params}`,
          { credentials: 'include', signal: controller.signal },
        )
        const result = await response.json()

        if (response.status === 401) {
          window.location.replace('/admin/login')
          return
        }
        if (!response.ok) {
          throw new Error(result.error || 'Could not load the admin dashboard.')
        }
        setDashboard(result)
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof TypeError
              ? 'Could not connect to the backend. Check that Flask is running.'
              : loadError.message || 'Could not load dashboard data.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadDashboard()
    return () => controller.abort()
  }, [offset, predictionFilter, refreshNumber, searchQuery])

  async function handleLogout() {
    setLoggingOut(true)
    try {
      const response = await fetch(apiUrl('/admin/logout'), {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok && response.status !== 401) {
        throw new Error('Could not sign out. Please try again.')
      }
      window.location.assign('/')
    } catch (logoutError) {
      setError(logoutError.message || 'Could not sign out. Please try again.')
      setLoggingOut(false)
    }
  }

  const total = dashboard?.total_predictions ?? 0
  const yesCount = dashboard?.yes_predictions ?? 0
  const noCount = dashboard?.no_predictions ?? 0
  const historyTotal = dashboard?.history_total ?? total
  const hasPreviousPage = offset > 0
  const hasNextPage = offset + (dashboard?.history.length ?? 0) < historyTotal

  return (
    <div className="admin-page">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark"><Landmark size={21} strokeWidth={2.2} /></span>
          <span className="brand-name">bankwise<span>.</span></span>
        </a>
        <div className="admin-topbar-actions">
          <span className="admin-access-label"><ShieldCheck size={15} /> ADMIN WORKSPACE</span>
          <button
            className="button button-secondary"
            disabled={loggingOut}
            onClick={handleLogout}
            type="button"
          >
            <LogOut size={15} />
            {loggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>

      <main className="admin-content">
        <section className="admin-heading">
          <div>
            <span className="eyebrow"><span className="eyebrow-line" />OVERVIEW</span>
            <h1>Admin <span>dashboard</span></h1>
            <p className="page-description">
              Monitor prediction activity and review saved customer records.
            </p>
          </div>
          <div className="admin-heading-actions">
            <a className="button button-primary" href="/predict">
              Open prediction form <ArrowRight size={16} />
            </a>
            <button
              className="button button-secondary refresh-button"
              disabled={loading}
              onClick={() => setRefreshNumber((current) => current + 1)}
              type="button"
            >
              <RefreshCw size={15} className={loading ? 'refreshing' : ''} />
              Refresh
            </button>
          </div>
        </section>

        {error && <p className="dashboard-error" role="alert">{error}</p>}

        <section className="dashboard-stats" aria-label="Prediction totals">
          <article className="admin-stat">
            <span className="admin-stat-icon stat-blue"><Users size={18} /></span>
            <span className="admin-stat-label">Total predictions</span>
            <strong>{loading && !dashboard ? '—' : total}</strong>
            <small>Saved prediction records</small>
          </article>
          <article className="admin-stat">
            <span className="admin-stat-icon stat-green"><ArrowDownToLine size={18} /></span>
            <span className="admin-stat-label">Predicted Yes</span>
            <strong>{loading && !dashboard ? '—' : yesCount}</strong>
            <small>Likely to subscribe</small>
          </article>
          <article className="admin-stat">
            <span className="admin-stat-icon stat-slate"><CircleHelp size={18} /></span>
            <span className="admin-stat-label">Predicted No</span>
            <strong>{loading && !dashboard ? '—' : noCount}</strong>
            <small>Unlikely to subscribe</small>
          </article>
          <article className="admin-stat admin-stat-breakdown">
            <span className="admin-stat-label">Prediction breakdown</span>
            <div className="breakdown-track" aria-label="Predicted Yes vs No">
              <span style={{ width: `${total ? (yesCount / total) * 100 : 0}%` }} />
            </div>
            <div className="breakdown-legend">
              <span><i className="legend-yes" /> Yes</span>
              <span><i className="legend-no" /> No</span>
            </div>
            <small>Based on saved model predictions</small>
          </article>
        </section>

        <section className="history-panel">
          <div className="history-heading">
            <div>
              <span className="card-overline">PREDICTION LOG</span>
              <h2>Recent customer records</h2>
              <p>Customer details are stored locally in the backend SQLite database.</p>
            </div>
          </div>

          <div className="history-toolbar">
            <label className="history-search">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Search customer records</span>
              <input
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search customers, jobs, outcomes…"
                type="search"
                value={searchInput}
              />
            </label>
            <label className="history-filter">
              <ListFilter size={16} aria-hidden="true" />
              <span className="sr-only">Filter by prediction</span>
              <select
                onChange={(event) => {
                  setPredictionFilter(event.target.value)
                  setOffset(0)
                }}
                value={predictionFilter}
              >
                <option value="">All predictions</option>
                <option value="yes">Likely to subscribe</option>
                <option value="no">Unlikely to subscribe</option>
              </select>
            </label>
            <span className="history-count">{historyTotal} {historyTotal === 1 ? 'record' : 'records'}</span>
          </div>

          {loading && !dashboard ? (
            <div className="admin-empty-state">Loading prediction history…</div>
          ) : dashboard?.history.length ? (
            <>
              <div className="admin-table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Date &amp; time</th>
                      <th>Customer</th>
                      <th>Balance</th>
                      <th>Last outcome</th>
                      <th>Prediction</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboard.history.map((record) => (
                      <tr key={record.id}>
                        <td className="record-date">{formatTimestamp(record.created_at)}</td>
                        <td>
                          <strong className="record-customer">
                            {record.customer_data.age} · {record.customer_data.job}
                          </strong>
                          <span className="record-subtitle">
                            {record.customer_data.marital} · {record.customer_data.education}
                          </span>
                        </td>
                        <td>{record.customer_data.balance}</td>
                        <td className="record-outcome">{record.customer_data.poutcome}</td>
                        <td>
                          <span className={`prediction-pill prediction-${record.prediction.toLowerCase()}`}>
                            {record.prediction === 'Yes' ? 'Likely' : 'Unlikely'}
                          </span>
                        </td>
                        <td>
                          <button
                            className="record-details-button"
                            onClick={(event) => {
                              returnFocusRef.current = event.currentTarget
                              setSelectedRecord(record)
                            }}
                            type="button"
                          >
                            <Eye size={15} />
                            View details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="history-pagination">
                <span>
                  Showing {historyTotal ? offset + 1 : 0}–{Math.min(offset + PAGE_SIZE, historyTotal)} of {historyTotal}
                </span>
                <div>
                  <button
                    className="pagination-button"
                    disabled={!hasPreviousPage || loading}
                    onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
                    type="button"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    className="pagination-button"
                    disabled={!hasNextPage || loading}
                    onClick={() => setOffset((current) => current + PAGE_SIZE)}
                    type="button"
                    aria-label="Next page"
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="admin-empty-state">
              {searchQuery || predictionFilter
                ? 'No records match these search and filter settings.'
                : 'No prediction records yet. Submit a customer profile to see it here.'}
              {(searchQuery || predictionFilter) && (
                <button
                  className="button button-secondary clear-filters-button"
                  onClick={() => {
                    setSearchInput('')
                    setSearchQuery('')
                    setPredictionFilter('')
                    setOffset(0)
                  }}
                  type="button"
                >
                  Clear search and filters
                </button>
              )}
            </div>
          )}
        </section>

        <footer className="page-footer">
          <span>Bank Marketing Subscription Prediction</span>
          <span>Admin access · Local prediction history</span>
        </footer>
      </main>
      {selectedRecord && (
        <div
          className="record-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeRecordDetails()
          }}
        >
          <section
            aria-labelledby="record-modal-title"
            aria-modal="true"
            className="record-modal"
            ref={dialogRef}
            role="dialog"
            tabIndex={-1}
          >
            <header className="record-modal-header">
              <div>
                <span className="card-overline">CUSTOMER PROFILE</span>
                <h2 id="record-modal-title">
                  {selectedRecord.customer_data.age} · {selectedRecord.customer_data.job}
                </h2>
                <p>
                  {selectedRecord.customer_data.marital} · {selectedRecord.customer_data.education}
                  <span>Added {formatTimestamp(selectedRecord.created_at)}</span>
                </p>
              </div>
              <div className="record-modal-actions">
                <span className={`prediction-pill prediction-${selectedRecord.prediction.toLowerCase()}`}>
                  {selectedRecord.prediction === 'Yes' ? 'Likely to subscribe' : 'Unlikely to subscribe'}
                </span>
                <button
                  aria-label="Close customer details"
                  className="record-modal-close"
                  onClick={closeRecordDetails}
                  type="button"
                >
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className="record-modal-content">
              <dl className="record-modal-grid">
                {Object.entries(selectedRecord.customer_data).map(([field, value]) => (
                  <div className="record-detail-item" key={field}>
                    <dt>{FIELD_LABELS[field] || field}</dt>
                    <dd>{formatCustomerValue(field, value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <footer className="record-modal-footer">
              <span>Prediction record #{selectedRecord.id}</span>
              <button
                className="button button-secondary"
                onClick={closeRecordDetails}
                type="button"
              >
                Close details
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard
