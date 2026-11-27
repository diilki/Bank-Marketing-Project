function FormField({ field, value, onChange }) {
  const inputId = `customer-${field.name}`
  const helperId = field.helper ? `${inputId}-help` : undefined
  const commonProps = {
    id: inputId,
    name: field.name,
    value,
    onChange,
    required: true,
    'aria-describedby': helperId,
    className: 'form-control',
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        {field.label}
        <span className="required-mark" aria-hidden="true">*</span>
      </label>
      {field.type === 'select' ? (
        <select {...commonProps}>
          <option value="" disabled>Select {field.label.toLowerCase()}</option>
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...commonProps}
          type="number"
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={field.placeholder}
          inputMode={field.step === 'any' ? 'decimal' : 'numeric'}
        />
      )}
      {field.helper && (
        <small className="field-helper" id={helperId}>{field.helper}</small>
      )}
    </div>
  )
}

export default FormField
