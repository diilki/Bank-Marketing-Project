import { RotateCcw, Send } from 'lucide-react'
import { CUSTOMER_FIELD_GROUPS } from '../data/customerFields.js'
import FormField from './FormField.jsx'

function CustomerForm({ customer, loading, onChange, onReset, onSubmit }) {
  return (
    <section className="form-card">
      <div className="form-card-heading">
        <div>
          <span className="card-overline">CUSTOMER DETAILS</span>
          <h2>Build a customer profile</h2>
          <p>Enter the available information to generate a prediction.</p>
        </div>
        <span className="required-hint"><span>*</span> Required</span>
      </div>

      <form onSubmit={onSubmit}>
        {CUSTOMER_FIELD_GROUPS.map((group) => (
          <fieldset className="field-group" key={group.title} disabled={loading}>
            <legend className="group-heading">
              <span>{group.title}</span>
              <small>{group.description}</small>
            </legend>
            <div className="field-grid">
              {group.fields.map((field) => (
                <FormField
                  key={field.name}
                  field={field}
                  value={customer[field.name]}
                  onChange={onChange}
                />
              ))}
            </div>
          </fieldset>
        ))}

        <div className="form-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={onReset}
            disabled={loading}
          >
            <RotateCcw size={16} />
            Reset form
          </button>
          <button className="button button-primary" type="submit" disabled={loading}>
            {loading ? (
              <>
                <span className="button-spinner" aria-hidden="true" />
                Generating prediction…
              </>
            ) : (
              <>
                Generate prediction
                <Send size={16} />
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  )
}

export default CustomerForm
