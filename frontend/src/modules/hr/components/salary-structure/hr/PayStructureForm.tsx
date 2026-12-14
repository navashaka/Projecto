import { useState, type FormEvent } from 'react'

type PayComponent = {
  id: number
  name: string
  type: 'Earning' | 'Deduction' | 'Employer Contribution'
  calculation: 'Fixed Amount' | 'Percentage of CTC' | 'Percentage of Basic'
  value: string
  costElement: string
  glAccount: string
}

const initialComponents: PayComponent[] = [
  {
    id: 1,
    name: 'Basic',
    type: 'Earning',
    calculation: 'Percentage of CTC',
    value: '50',
    costElement: 'Employee Cost',
    glAccount: 'Salary Expense'
  }
]

const PayStructureForm = () => {
  const [name, setName] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [components, setComponents] = useState(initialComponents)
  const [message, setMessage] = useState('')

  const updateComponent = (id: number, field: keyof PayComponent, value: string) => {
    setComponents((current) =>
      current.map((component) =>
        component.id === id ? { ...component, [field]: value } : component
      )
    )
  }

  const addComponent = () => {
    setComponents((current) => [
      ...current,
      {
        id: Date.now(),
        name: '',
        type: 'Earning',
        calculation: 'Fixed Amount',
        value: '',
        costElement: '',
        glAccount: ''
      }
    ])
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage(`Pay structure "${name}" saved as Draft.`)
  }

  return (
    <form className="row g-3" onSubmit={save}>
      <div className="col-md-8">
        <label className="form-label" htmlFor="pay-structure-name">Pay Structure Name</label>
        <input
          id="pay-structure-name"
          className="form-control"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
        />
      </div>
      <div className="col-md-4">
        <label className="form-label" htmlFor="pay-structure-effective">Effective From</label>
        <input
          id="pay-structure-effective"
          className="form-control"
          type="date"
          value={effectiveFrom}
          onChange={(event) => setEffectiveFrom(event.currentTarget.value)}
          required
        />
      </div>

      <div className="col-12">
        <div className="d-flex align-items-center justify-content-between">
          <h2 className="h5 mb-0">Pay Components and Rules</h2>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={addComponent}>
            Add Component
          </button>
        </div>

        {components.map((component) => (
          <div className="border rounded p-3 mt-3" key={component.id}>
            <div className="row g-3">
              <div className="col-md-3">
                <label className="form-label">Component Name</label>
                <input
                  className="form-control"
                  value={component.name}
                  onChange={(event) => updateComponent(component.id, 'name', event.currentTarget.value)}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">Component Type</label>
                <select
                  className="form-select"
                  value={component.type}
                  onChange={(event) => updateComponent(component.id, 'type', event.currentTarget.value)}
                >
                  <option>Earning</option>
                  <option>Deduction</option>
                  <option>Employer Contribution</option>
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">Calculation Rule</label>
                <select
                  className="form-select"
                  value={component.calculation}
                  onChange={(event) => updateComponent(component.id, 'calculation', event.currentTarget.value)}
                >
                  <option>Fixed Amount</option>
                  <option>Percentage of CTC</option>
                  <option>Percentage of Basic</option>
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">Value</label>
                <input
                  className="form-control"
                  type="number"
                  step="any"
                  value={component.value}
                  onChange={(event) => updateComponent(component.id, 'value', event.currentTarget.value)}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">Cost Element</label>
                <input
                  className="form-control"
                  value={component.costElement}
                  onChange={(event) => updateComponent(component.id, 'costElement', event.currentTarget.value)}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label">GL Account</label>
                <input
                  className="form-control"
                  value={component.glAccount}
                  onChange={(event) => updateComponent(component.id, 'glAccount', event.currentTarget.value)}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="col-12">
        <button className="btn btn-primary" type="submit">Save Pay Structure</button>
      </div>
      {message && <p className="text-success col-12 mb-0" role="status">{message}</p>}
    </form>
  )
}

export default PayStructureForm
