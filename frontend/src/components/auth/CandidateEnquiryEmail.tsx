import { useState } from 'react'
import emailjs from '@emailjs/browser'

const CandidateEnquiryEmail = () => {
  const [showPopup, setShowPopup] = useState(false)
  const [recipient, setRecipient] = useState('')
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')

  const sendEmail = async () => {
    const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID
    const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID
    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY

    if (!serviceId || !templateId || !publicKey) {
      setMessage('EmailJS configuration is missing.')
      return
    }

    setSending(true)
    setMessage('')

    try {
      await emailjs.send(
        serviceId,
        templateId,
        {
          to_email: recipient.trim(),
          subject: 'Candidate Enquiry Form',
          form_link: `${window.location.origin}${window.location.pathname}`
        },
        { publicKey }
      )
      setMessage('Email sent successfully.')
      setRecipient('')
    } catch (error: unknown) {
      console.error('EmailJS send failed:', error)
      const errorMessage =
        typeof error === 'object' &&
        error !== null &&
        'text' in error &&
        typeof error.text === 'string'
          ? error.text
          : error instanceof Error
            ? error.message
            : 'See the browser console for details.'
      setMessage(`Unable to send email: ${errorMessage}`)
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button
          type="button"
          className="btn btn-outline-primary"
          onClick={() => {
            setRecipient('')
            setMessage('')
            setShowPopup(true)
          }}
        >
          Send Form Via Email
        </button>
      </div>

      {showPopup && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Send Candidate Enquiry Form"
          style={{ backgroundColor: 'rgba(33, 37, 41, 0.5)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h2 className="modal-title fs-5">Send Candidate Enquiry Form</h2>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setShowPopup(false)}
                />
              </div>
              <div className="modal-body">
                <label className="form-label" htmlFor="candidate-email-recipient">
                  Recipient email
                </label>
                <input
                  id="candidate-email-recipient"
                  className="form-control"
                  type="email"
                  value={recipient}
                  onChange={(event) => setRecipient(event.currentTarget.value)}
                  placeholder="candidate@example.com"
                  required
                />
                {message && (
                  <p className={`small mb-0 mt-3 ${message.includes('successfully') ? 'text-success' : 'text-danger'}`} role="status">
                    {message}
                  </p>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPopup(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!recipient.trim() || sending}
                  onClick={sendEmail}
                >
                  {sending ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default CandidateEnquiryEmail
