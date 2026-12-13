type AuthFieldProps = {
  name: string
  label: string
  autoComplete: string
  type?: 'text' | 'email' | 'password'
  error?: string
}

export function AuthField({ name, label, autoComplete, type = 'text', error }: AuthFieldProps) {
  const errorId = `${name}-error`

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        autoCapitalize="none"
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && <p className="field-error" id={errorId}>{error}</p>}
    </div>
  )
}
