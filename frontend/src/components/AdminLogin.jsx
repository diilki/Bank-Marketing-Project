import { useState } from 'react'
import { Landmark, LockKeyhole, ShieldCheck } from 'lucide-react'
import { apiUrl } from '../services/api.js'

function AdminLogin() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(apiUrl('/admin/login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Unable to sign in.')
      }

      window.location.assign('/admin')
    } catch (loginError) {
      setError(
        loginError instanceof TypeError
          ? 'Could not connect to the backend. Check that Flask is running.'
          : loginError.message || 'Unable to sign in. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="admin-auth-shell">
      <section className="admin-auth-aside">
        <a className="admin-brand" href="/">
          <span className="brand-mark"><Landmark size={21} /></span>
          <span className="brand-name">bankwise<span>.</span></span>
        </a>
        <div className="auth-aside-copy">
          <span className="auth-kicker">ADMINISTRATION</span>
          <h1>Insights for thoughtful outreach.</h1>
          <p>
            Review prediction activity and customer records in your private
            administration workspace.
          </p>
        </div>
        <div className="auth-privacy-note">
          <ShieldCheck size={17} />
          <span>Admin access is protected by your local backend.</span>
        </div>
      </section>

      <section className="admin-auth-main">
        <div className="admin-auth-card">
          <div className="auth-lock-icon"><LockKeyhole size={21} /></div>
          <span className="card-overline">SECURE WORKSPACE</span>
          <h2>Admin sign in</h2>
          <p className="auth-description">
            Enter the admin credentials configured for this application.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field-label">Username</span>
              <input
                autoComplete="username"
                className="form-control"
                name="username"
                onChange={(event) => setUsername(event.target.value)}
                required
                value={username}
              />
            </label>
            <label className="field">
              <span className="field-label">Password</span>
              <input
                autoComplete="current-password"
                className="form-control"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="button button-primary auth-submit" disabled={loading} type="submit">
              {loading ? 'Signing in…' : 'Sign in to dashboard'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}

export default AdminLogin
