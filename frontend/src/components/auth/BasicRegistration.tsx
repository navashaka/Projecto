import { useState, type FormEvent } from 'react'
import axios from 'axios'
import { registerUser, type RegistrationDetails } from '../../actions/dbActions'

type BasicRegistrationProps = {
  onBack: () => void
}

type RegistrationStatus = {
  succeeded: boolean
  message: string
}

const BasicRegistration = ({ onBack }: BasicRegistrationProps) => {
  const [organizationName, setOrganizationName] = useState('')
  const [authorizedPerson, setAuthorizedPerson] = useState('')
  const [email, setEmail] = useState('')
  const [mobileNumber, setMobileNumber] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [panNumber, setPanNumber] = useState('')
  const [status, setStatus] = useState<RegistrationStatus | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus(null)

    if (password !== confirmPassword) {
      setStatus({ succeeded: false, message: 'Passwords do not match.' })
      return
    }

    setIsSubmitting(true)
    try {
      const payload: RegistrationDetails = {
        organization_name: organizationName.trim(),
        authorized_person: authorizedPerson.trim(),
        email: email.trim(),
        mobile_number: mobileNumber.trim(),
        password,
        organization_pan: panNumber.trim().toUpperCase()
      }
      const response = await registerUser(payload)
      setStatus({
        succeeded: true,
        message: response.data.message
      })
    } catch (registrationError: unknown) {
      if (axios.isAxiosError<{ detail?: string | Array<{ msg?: string }> }>(registrationError)) {
        const detail = registrationError.response?.data?.detail
        const backendMessage = Array.isArray(detail)
          ? detail.map((issue) => issue.msg).filter(Boolean).join(' ')
          : detail
        setStatus({
          succeeded: false,
          message:
            backendMessage ||
            registrationError.message ||
            'Unable to connect to the registration service. Please try again.'
        })
      } else {
        setStatus({
          succeeded: false,
          message:
            registrationError instanceof Error
              ? registrationError.message
              : 'Unable to create your account. Please try again.'
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="login-page bg-light min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card shadow-sm border-0" style={{ width: '100%', maxWidth: '480px' }}>
        <div className="card-body p-4 p-md-5">
          <div className="d-flex align-items-center justify-content-center gap-2 mb-4">
            <div className="brand-mark">P</div>
            <h1 className="h3 mb-0">Projecto</h1>
          </div>

          <h2 className="h3 text-center mb-2">Create your account</h2>
          <p className="text-muted text-center mb-4">
            Register to continue to your workspace
          </p>

          <form className="row g-3" onSubmit={(event) => void handleSubmit(event)}>
            <div className="col-12">
              <label className="form-label" htmlFor="register-organization">Name of the organization</label>
              <input
                id="register-organization"
                className="form-control"
                type="text"
                value={organizationName}
                onChange={(event) => setOrganizationName(event.target.value)}
                maxLength={200}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="register-pan">Organization PAN</label>
              <input
                id="register-pan"
                className="form-control"
                type="text"
                value={panNumber}
                onChange={(event) => setPanNumber(event.target.value.toUpperCase())}
                maxLength={10}
                pattern="[A-Z]{5}[0-9]{4}[A-Z]"
                title="Enter a valid 10-character PAN number."
                autoComplete="off"
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="register-authorized-person">Authorized person</label>
              <input
                id="register-authorized-person"
                className="form-control"
                type="text"
                value={authorizedPerson}
                onChange={(event) => setAuthorizedPerson(event.target.value)}
                maxLength={200}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="register-email">Email</label>
              <input
                id="register-email"
                className="form-control"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={320}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="register-mobile">Mobile number</label>
              <input
                id="register-mobile"
                className="form-control"
                type="tel"
                inputMode="numeric"
                value={mobileNumber}
                onChange={(event) =>
                  setMobileNumber(event.target.value.replace(/\D/g, '').slice(0, 10))
                }
                maxLength={10}
                pattern="[6-9][0-9]{9}"
                title="Enter a valid 10-digit mobile number."
                autoComplete="tel"
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="register-password">Password</label>
              <input
                id="register-password"
                className="form-control"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                maxLength={256}
                required
              />
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="register-confirm-password">
                Confirm password
              </label>
              <input
                id="register-confirm-password"
                className="form-control"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                maxLength={256}
                required
              />
            </div>

            <div className="col-12 mt-3">
              <button
                type="submit"
                className="btn btn-primary w-100"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Creating account…' : 'Register'}
              </button>
            </div>
          </form>

          <p className="text-center text-muted mt-4 mb-0">
            Already have an account?{' '}
            <button type="button" className="btn btn-link p-0 align-baseline" onClick={onBack}>
              Back to Login
            </button>
          </p>
        </div>
      </div>

      {status && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="registration-status-title"
          style={{ backgroundColor: 'rgba(33, 37, 41, 0.5)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h2
                  id="registration-status-title"
                  className="modal-title fs-5"
                >
                  {status.succeeded ? 'Registration successful' : 'Registration failed'}
                </h2>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setStatus(null)}
                />
              </div>
              <div className="modal-body">
                <p className={status.succeeded ? 'text-success mb-0' : 'text-danger mb-0'} role="status">
                  {status.message}
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStatus(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default BasicRegistration
