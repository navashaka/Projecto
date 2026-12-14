import { useState, type FormEvent } from 'react'

type Assignment = {
  id: number
  employeeCode: string
  employeeName: string
  structure: string
  effectiveFrom: string
  monthlyCtc: string
  status: 'Pending Approval' | 'Approved'
}

const EmployeeStructureAssignment = () => {
  const [employeeCode, setEmployeeCode] = useState('')
  const [employeeName, setEmployeeName] = useState('')
  const [structure, setStructure] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [monthlyCtc, setMonthlyCtc] = useState('')
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [message, setMessage] = useState('')

  const submitAssignment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAssignments((current) => [
      ...current,
      {
        id: Date.now(),
        employeeCode,
        employeeName: employeeName || 'Not provided',
        structure,
        effectiveFrom,
        monthlyCtc,
        status: 'Pending Approval'
      }
    ])
    setMessage('Employee pay structure assignment submitted.')
    setEmployeeCode('')
    setEmployeeName('')
    setStructure('')
    setEffectiveFrom('')
    setMonthlyCtc('')
  }

  return (
    <div>
      <form className="row g-3" onSubmit={submitAssignment}>
        <div className="col-md-3">
          <label className="form-label" htmlFor="assignment-employee-code">Employee Code</label>
          <input
            id="assignment-employee-code"
            className="form-control"
            value={employeeCode}
            onChange={(event) => setEmployeeCode(event.currentTarget.value)}
            required
          />
        </div>
        <div className="col-md-3">
          <label className="form-label" htmlFor="assignment-employee-name">Employee Name</label>
          <input
            id="assignment-employee-name"
            className="form-control"
            value={employeeName}
            onChange={(event) => setEmployeeName(event.currentTarget.value)}
            required
          />
        </div>
        <div className="col-md-3">
          <label className="form-label" htmlFor="assignment-pay-structure">Pay Structure</label>
          <select
            id="assignment-pay-structure"
            className="form-select"
            value={structure}
            onChange={(event) => setStructure(event.currentTarget.value)}
            required
          >
            <option value="">Select pay structure</option>
            <option value="Standard Employee">Standard Employee</option>
            <option value="Management">Management</option>
            <option value="Contract">Contract</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label" htmlFor="assignment-effective">Effective From</label>
          <input
            id="assignment-effective"
            className="form-control"
            type="date"
            value={effectiveFrom}
            onChange={(event) => setEffectiveFrom(event.currentTarget.value)}
            required
          />
        </div>
        <div className="col-md-3">
          <label className="form-label" htmlFor="assignment-ctc">Monthly CTC</label>
          <input
            id="assignment-ctc"
            className="form-control"
            type="number"
            step="any"
            value={monthlyCtc}
            onChange={(event) => setMonthlyCtc(event.currentTarget.value)}
            required
          />
        </div>
        <div className="col-12">
          <button className="btn btn-primary" type="submit">Submit Assignment</button>
        </div>
      </form>

      {message && <p className="text-success mt-3" role="status">{message}</p>}

      <h2 className="h5 mt-4">Assignment History</h2>
      <div className="table-responsive">
        <table className="table table-striped align-middle">
          <thead>
            <tr>
              <th>Employee Code</th>
              <th>Employee Name</th>
              <th>Pay Structure</th>
              <th>Effective From</th>
              <th>Monthly CTC</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {assignments.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-muted py-4">
                  No salary structure assignments have been submitted.
                </td>
              </tr>
            ) : assignments.map((assignment) => (
              <tr key={assignment.id}>
                <td>{assignment.employeeCode}</td>
                <td>{assignment.employeeName}</td>
                <td>{assignment.structure}</td>
                <td>{assignment.effectiveFrom}</td>
                <td>{assignment.monthlyCtc}</td>
                <td>
                  <span className="badge bg-warning text-dark">{assignment.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default EmployeeStructureAssignment
