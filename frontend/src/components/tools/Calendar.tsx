import { useState } from 'react'

const Calendar = () => {
  const [selectedDate, setSelectedDate] = useState('')

  return (
    <section aria-label="Calendar">
      <h2 className="h6 mb-3">Calendar</h2>
      <label className="form-label small" htmlFor="quick-calendar-date">
        Select a date
      </label>
      <input
        id="quick-calendar-date"
        className="form-control"
        type="date"
        value={selectedDate}
        onChange={(event) => setSelectedDate(event.currentTarget.value)}
      />
      {selectedDate && (
        <p className="small text-muted mb-0 mt-2" role="status">
          Selected: {new Date(`${selectedDate}T00:00:00`).toLocaleDateString()}
        </p>
      )}
    </section>
  )
}

export default Calendar
