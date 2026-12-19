import { Fragment, useEffect, useState, type FormEvent } from 'react'
import {
  getModuleFormLookups,
  type ModuleFormLookup
} from '../../../../moduleFormsApi'

const API = 'http://localhost:8000/api/v1'

type PayComponent = {
  id: number
  name: string
  type: 'Earning' | 'Deduction' | 'Employer Contribution'
  calculation: 'Fixed Amount' | 'Percentage of CTC' | 'Percentage of Basic' | 'Percentage of Gross'
  value: string
  costElement: string
  glAccount: string
}

type ApiComponent = Omit<PayComponent, 'id'>

type PayStructureApiResponse = {
  id: number
  name: string
  effective_from: string
  components: ApiComponent[]
}

type SavedPayStructure = {
  id: number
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

  const [savedStructures, setSavedStructures] = useState<SavedPayStructure[]>([])
  const [loadingStructures, setLoadingStructures] = useState(false)
  const [listError, setListError] = useState('')

  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const [savedReport, setSavedReport] = useState<SavedPayStructure | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loadingSelected, setLoadingSelected] = useState(false)

  const formatApiStructure = (
    item: PayStructureApiResponse
  ): SavedPayStructure => ({
    id: item.id,
    name: item.name,
    effectiveFrom: item.effective_from,
    components: (item.components ?? []).map((component, index) => ({
      ...component,
      id: item.id * 1000 + index
    }))
  })

  const loadPayStructures = async () => {
    try {
      setLoadingStructures(true)
      setListError('')

      const response = await fetch(`${API}/pay-structures/`)

      if (!response.ok) {
        throw new Error(`Failed to load Pay Structures: ${response.status}`)
      }

      const data: PayStructureApiResponse[] = await response.json()
      setSavedStructures(data.map(formatApiStructure))
    } catch (error) {
      console.error('Failed to load Pay Structures:', error)
      setListError(
        error instanceof Error ? error.message : 'Unable to load Pay Structures.'
      )
    } finally {
      setLoadingStructures(false)
    }
  }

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
    void loadPayStructures()
  }, [])

  const updateComponent = (
    id: number,
    field: keyof PayComponent,
    value: string
  ) => {
    setComponents(current =>
      current.map(component =>
        component.id === id ? { ...component, [field]: value } : component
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

  const resetForm = () => {
    setName('')
    setEffectiveFrom('')
    setComponents(initialComponents.map(component => ({ ...component })))
    setEditingId(null)
    setMessage('')
    setErrorMessage('')
  }

  // VIEW: Load one saved Pay Structure
  const viewPayStructure = async (id: number) => {
    try {
      setLoadingSelected(true)
      setErrorMessage('')

      const response = await fetch(`${API}/pay-structures/${id}`)

      if (!response.ok) {
        throw new Error(`Unable to view Pay Structure: ${response.status}`)
      }

      const data: PayStructureApiResponse = await response.json()
      setSavedReport(formatApiStructure(data))
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to view Pay Structure.'
      )
    } finally {
      setLoadingSelected(false)
    }
  }

  // EDIT: Load selected structure into the form
  const editPayStructure = async (id: number) => {
    try {
      setLoadingSelected(true)
      setErrorMessage('')
      setMessage('')

      const response = await fetch(`${API}/pay-structures/${id}`)

      if (!response.ok) {
        throw new Error(`Unable to load Pay Structure: ${response.status}`)
      }

      const data: PayStructureApiResponse = await response.json()

      setName(data.name)
      setEffectiveFrom(data.effective_from)
      setComponents(
        (data.components ?? []).map((component, index) => ({
          ...component,
          id: Date.now() + index
        }))
      )
      setEditingId(data.id)
      setSavedReport(null)

      setMessage(`Editing Pay Structure: ${data.name}`)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to edit Pay Structure.'
      )
    } finally {
      setLoadingSelected(false)
    }
  }

  // POST new structure / PUT existing structure
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setSaving(true)
    setMessage('')
    setErrorMessage('')

    try {
      const payload = {
        name: name.trim(),
        effective_from: effectiveFrom,
        components: components.map(({ id, ...component }) => component)
      }

      const isEditing = editingId !== null

      const response = await fetch(
        isEditing
          ? `${API}/pay-structures/${editingId}`
          : `${API}/pay-structures/`,
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => null)
        const detail = errorData?.detail

        throw new Error(
          typeof detail === 'string'
            ? detail
            : detail
              ? JSON.stringify(detail)
              : `Request failed with status ${response.status}`
        )
      }

      const result: PayStructureApiResponse = await response.json()
      const report = formatApiStructure(result)

      setSavedReport(report)
      setMessage(
        isEditing
          ? `Pay Structure "${result.name}" updated successfully.`
          : `Pay Structure "${result.name}" saved successfully.`
      )

      await loadPayStructures()

      setName('')
      setEffectiveFrom('')
      setComponents(initialComponents.map(component => ({ ...component })))
      setEditingId(null)
    } catch (error) {
      console.error('Failed to save Pay Structure:', error)
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to save Pay Structure.'
      )
    } finally {
      setSaving(false)
    }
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
    { title: 'Allowances', type: 'Earning' },
    { title: 'Deductions', type: 'Deduction' },
    { title: 'Employer Share', type: 'Employer Contribution' }
  ] as const

  const renderReport = (report: SavedPayStructure) => (
    <div className="border rounded-3 overflow-hidden" key={report.id}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 bg-primary-subtle">
        <h2 className="h5 mb-0">Pay Structure Report</h2>
        <div className="small">
          <strong>Pay Structure:</strong> {report.name}
          <span className="mx-2">|</span>
          <strong>Effective From:</strong> {formatDate(report.effectiveFrom)}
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
              const groupComponents = report.components.filter(
                component => component.type === group.type
              )

              if (groupComponents.length === 0) return null

              return (
                <Fragment key={group.title}>
                  <tr>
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
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )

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
                    updateComponent(component.id, 'name', event.currentTarget.value)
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
                    updateComponent(component.id, 'type', event.currentTarget.value)
                  }
                >
                  <option value="Earning">Earning</option>
                  <option value="Deduction">Deduction</option>
                  <option value="Employer Contribution">Employer Contribution</option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label">Calculation Rule</label>
                <select
                  className="form-select"
                  value={component.calculation}
                  onChange={event =>
                    updateComponent(component.id, 'calculation', event.currentTarget.value)
                  }
                >
                  <option value="Fixed Amount">Fixed Amount</option>
                  <option value="Percentage of CTC">Percentage of CTC</option>
                  <option value="Percentage of Basic">Percentage of Basic</option>
                  <option value="Percentage of Gross">Percentage of Gross</option>
                </select>
              </div>

              <div className="col-md-3">
                <label className="form-label">Value</label>
                <input
                  className="form-control"
                  type="number"
                  min="0"
                  step="any"
                  value={component.value}
                  onChange={event =>
                    updateComponent(component.id, 'value', event.currentTarget.value)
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
                    updateComponent(component.id, 'costElement', event.currentTarget.value)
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
                    updateComponent(component.id, 'glAccount', event.currentTarget.value)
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
                  <small className="text-muted">Loading GL Accounts...</small>
                )}

                {accountError && (
                  <small className="text-danger">{accountError}</small>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="col-12 d-flex gap-2">
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving
            ? editingId !== null ? 'Updating...' : 'Saving...'
            : editingId !== null ? 'Update Pay Structure' : 'Save Pay Structure'}
        </button>

        {editingId !== null && (
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={resetForm}
            disabled={saving}
          >
            Cancel Edit
          </button>
        )}
      </div>

      {message && (
        <p className="text-success col-12 mb-0" role="status">{message}</p>
      )}

      {errorMessage && (
        <p className="text-danger col-12 mb-0" role="alert">{errorMessage}</p>
      )}

      <div className="col-12 mt-4">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h2 className="h5 mb-0">Saved Pay Structures</h2>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => void loadPayStructures()}
            disabled={loadingStructures}
          >
            {loadingStructures ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {listError && (
          <p className="text-danger" role="alert">{listError}</p>
        )}

        <div className="table-responsive">
          <table className="table table-bordered table-sm align-middle">
            <thead className="table-primary">
              <tr>
                <th>ID</th>
                <th>Pay Structure Name</th>
                <th>Effective From</th>
                <th>Components</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loadingStructures ? (
                <tr>
                  <td colSpan={5} className="text-center">Loading...</td>
                </tr>
              ) : savedStructures.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center">
                    No Pay Structures found.
                  </td>
                </tr>
              ) : (
                savedStructures.map(structure => (
                  <tr key={structure.id}>
                    <td>{structure.id}</td>
                    <td>{structure.name}</td>
                    <td>{formatDate(structure.effectiveFrom)}</td>
                    <td>{structure.components.length}</td>
                    <td>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-outline-info btn-sm"
                          onClick={() => void viewPayStructure(structure.id)}
                          disabled={loadingSelected}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => void editPayStructure(structure.id)}
                          disabled={loadingSelected}
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {savedReport && (
        <div className="col-12 mt-3">
          {renderReport(savedReport)}
        </div>
      )}
    </form>
  )
}

export default PayStructureForm