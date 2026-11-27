import { Activity, CircleAlert, CircleCheck, CircleHelp } from 'lucide-react'

function ResultCard({ error, loading, prediction }) {
  return (
    <section className={`result-card ${prediction ? `result-${prediction.prediction.toLowerCase()}` : ''}`}>
      <div className="result-heading">
        <span className="result-icon">
          {error ? <CircleAlert size={18} /> : <Activity size={18} />}
        </span>
        <span className="card-overline">PREDICTION RESULT</span>
      </div>

      {loading ? (
        <div className="result-state" role="status" aria-live="polite">
          <span className="result-loader" />
          <h2>Analyzing profile</h2>
          <p>The model is evaluating the customer information.</p>
        </div>
      ) : error ? (
        <div className="result-state result-error" role="alert">
          <h2>Prediction unavailable</h2>
          <p>{error}</p>
        </div>
      ) : prediction ? (
        <div className="result-state" aria-live="polite">
          <span className="result-status">
            <CircleCheck size={20} />
            {prediction.prediction === 'Yes'
              ? 'Likely to subscribe'
              : 'Unlikely to subscribe'}
          </span>
          <h2>{prediction.prediction}</h2>
          <p>{prediction.explanation}</p>
        </div>
      ) : (
        <div className="result-state result-empty">
          <span className="empty-icon"><CircleHelp size={23} /></span>
          <h2>Ready when you are</h2>
          <p>Your prediction will appear here after you complete the customer profile.</p>
        </div>
      )}
    </section>
  )
}

export default ResultCard
