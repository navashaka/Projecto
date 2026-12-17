import { useEffect, useState, type FormEvent } from 'react'
import {
  getModuleFormLookups,
  type ModuleFormLookup
} from '../../../../moduleFormsApi'

type PayComponent = {
  id: number
  name: string
  type: 'Earning' | 'Deduction' | 'Employer Contribution'
  calculation: 'Fixed Amount' | 'Percentage of CTC' | 'Percentage of Basic'
  value: string
  costElement: string
  glAccount: string
}

type SavedPayStructure = {
  name: string
  effectiveFrom: string
  components: PayComponent[]
}

const initialComponents: PayComponent[] = [
  {
    id: 1,
    name: 'Basic',
    type: 'Earning',
    calculation: 'Percentage of CTC',
    value: '50',
    costElement: '',
    glAccount: ''
  }
]

const PayStructureForm = () => {
  const [name, setName] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [components, setComponents] = useState<PayComponent[]>(initialComponents)
  const [glAccounts, setGlAccounts] = useState<ModuleFormLookup[]>([])
  const [loadingAccounts, setLoadingAccounts] = useState(false)
  const [accountError, setAccountError] = useState('')
  const [message, setMessage] = useState('')
  const [savedReport, setSavedReport] = useState<SavedPayStructure | null>(null)

  useEffect(() => {
    const loadGLAccounts = async () => {
      try {
        setLoadingAccounts(true)
        setAccountError('')

        const records = await getModuleFormLookups('gl', 'accounts')
        setGlAccounts(records)
      } catch (error) {
        console.error('Failed to load GL Accounts:', error)
        setAccountError('Unable to load GL Accounts.')
      } finally {
        setLoadingAccounts(false)
      }
    }

    void loadGLAccounts()
  }, [])

  const updateComponent = (
    id: number,
    field: keyof PayComponent,
    value: string
  ) => {
    setComponents(current =>
      current.map(component =>
        component.id === id
          ? { ...component, [field]: value }
          : component
      )
    )
  }

  const addComponent = () => {
    setComponents(current => [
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

  const removeComponent = (id: number) => {
    setComponents(current =>
      current.filter(component => component.id !== id)
    )
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const report: SavedPayStructure = {
      name: name.trim(),
      effectiveFrom,
      components: components.map(component => ({ ...component }))
    }

    setSavedReport(report)
    setMessage(`Pay structure "${name}" report generated successfully.`)
  }

  const formatDate = (date: string) => {
    if (!date) return '-'
    const [year, month, day] = date.split('-')
    return `${day}-${month}-${year}`
  }

  const getAccountLabel = (accountId: string) => {
    if (!accountId) return '-'

    const account = glAccounts.find(
      item => String(item.id) === accountId
    )

    return account?.label ?? accountId
  }

  const groups = [
    {
      title: 'Allowances',
      type: 'Earning'
    },
    {
      title: 'Deductions',
      type: 'Deduction'
    },
    {
      title: 'Employer Share',
      type: 'Employer Contribution'
    }
  ] as const

  return (
    <form className="row g-3" onSubmit={save}>
      <div className="col-md-8">
        <label className="form-label" htmlFor="pay-structure-name">
          Pay Structure Name
        </label>
        <input
          id="pay-structure-name"
          className="form-control"
          value={name}
          onChange={event => setName(event.currentTarget.value)}
          required
        />
      </div>

      <div className="col-md-4">
        <label className="form-label" htmlFor="pay-structure-effective">
          Effective From
        </label>
        <input
          id="pay-structure-effective"
          className="form-control"
          type="date"
          value={effectiveFrom}
          onChange={event => setEffectiveFrom(event.currentTarget.value)}
          required
        />
      </div>

      <div className="col-12">
        <div className="d-flex align-items-center justify-content-between">
          <h2 className="h5 mb-0">Pay Components and Rules</h2>

          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={addComponent}
          >
            Add Component
          </button>
        </div>

        {components.map(component => (
          <div className="border rounded p-3 mt-3" key={component.id}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <strong>Pay Component</strong>

              {components.length > 1 && (
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => removeComponent(component.id)}
                >
                  Remove
                </button>
              )}
            </div>

            <div className="row g-3">
              <div className="col-md-3">
                <label className="form-label">Component Name</label>
                <input
                  className="form-control"
                  value={component.name}
                  onChange={event =>
                    updateComponent(
                      component.id,
                      'name',
                      event.currentTarget.value
                    )
                  }
                  required
                />
              </div>

              <div className="col-md-3">
                <label className="form-label">Component Type</label>
                <select
                  className="form-select"
                  value={component.type}
                  onChange={event =>
                    updateComponent(
                      component.id,
                      'type',
                      event.currentTarget.value
                    )
                  }
                >
                  <option value="Earning">Earning</option>
                  <option value="Deduction">Deduction</option>
                  <option value="Employer Contribution">
                    Employer Contribution
                  </option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label">Calculation Rule</label>
                <select
                  className="form-select"
                  value={component.calculation}
                  onChange={event =>
                    updateComponent(
                      component.id,
                      'calculation',
                      event.currentTarget.value
                    )
                  }
                >
                  <option value="Fixed Amount">Fixed Amount</option>
                  <option value="Percentage of CTC">
                    Percentage of CTC
                  </option>
                  <option value="Percentage of Basic">
                    Percentage of Basic
                  </option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label">Value</label>
                <input
                  className="form-control"
                  type="number"
                  step="any"
                  value={component.value}
                  onChange={event =>
                    updateComponent(
                      component.id,
                      'value',
                      event.currentTarget.value
                    )
                  }
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Cost Element</label>
                <input
                  className="form-control"
                  value={component.costElement}
                  onChange={event =>
                    updateComponent(
                      component.id,
                      'costElement',
                      event.currentTarget.value
                    )
                  }
                  placeholder="Select or enter Cost Element"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">GL Account</label>
                <select
                  className="form-select"
                  value={component.glAccount}
                  onChange={event =>
                    updateComponent(
                      component.id,
                      'glAccount',
                      event.currentTarget.value
                    )
                  }
                >
                  <option value="">Select GL Account</option>

                  {glAccounts.map(account => (
                    <option key={account.id} value={String(account.id)}>
                      {account.label}
                    </option>
                  ))}
                </select>

                {loadingAccounts && (
                  <small className="text-muted">
                    Loading GL Accounts...
                  </small>
                )}

                {accountError && (
                  <small className="text-danger">{accountError}</small>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="col-12">
        <button className="btn btn-primary" type="submit">
          Save Pay Structure
        </button>
      </div>

      {message && (
        <p className="text-success col-12 mb-0" role="status">
          {message}
        </p>
      )}

      {savedReport && (
        <div className="col-12 mt-3">
          <div className="border rounded-3 overflow-hidden">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 bg-primary-subtle">
              <h2 className="h5 mb-0">Pay Structure Report</h2>

              <div className="small">
                <strong>Pay Structure:</strong> {savedReport.name}
                <span className="mx-2">|</span>
                <strong>Effective From:</strong>{' '}
                {formatDate(savedReport.effectiveFrom)}
              </div>
            </div>

            <div className="table-responsive p-3">
              <table className="table table-sm table-bordered align-middle mb-0">
                <thead className="table-primary">
                  <tr>
                    <th>Component Name</th>
                    <th>Component Type</th>
                    <th>Calculation Rule</th>
                    <th>Value</th>
                    <th>Cost Element</th>
                    <th>GL Account</th>
                  </tr>
                </thead>

                <tbody>
                  {groups.map(group => {
                    const groupComponents = savedReport.components.filter(
                      component => component.type === group.type
                    )

                    if (groupComponents.length === 0) return null

                    return (
                      <>
                        <tr key={`${group.title}-heading`}>
                          <th colSpan={6} className="table-primary">
                            {group.title}
                          </th>
                        </tr>

                        {groupComponents.map(component => (
                          <tr key={component.id}>
                            <td>{component.name}</td>
                            <td>{component.type}</td>
                            <td>{component.calculation}</td>
                            <td>
                              {component.value
                                ? component.calculation.startsWith('Percentage')
                                  ? `${component.value} %`
                                  : Number(component.value).toLocaleString('en-IN', {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2
                                    })
                                : '-'}
                            </td>
                            <td>{component.costElement || '-'}</td>
                            <td>{getAccountLabel(component.glAccount)}</td>
                          </tr>
                        ))}
                      </>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </form>
  )
}

export default PayStructureForm