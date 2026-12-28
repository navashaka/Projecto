import { useEffect, useState } from 'react'
import ModuleDataPage from '../../shared/ModuleDataPage'
import ModulePageFrame from '../../shared/ModulePageFrame'
import type {
  ModuleId,
  ModulePageField,
  ModulePageInitialValues,
  ModulePageSelection,
} from '../../types'
import { getProfiles } from '../../profile/api'
import {
  getCostElements,
  createCostElement,
  updateCostElement,
  deleteCostElement,
  type CostElementRecord,
} from '../../moduleFormsApi'

const hsnFields: ModulePageField[] = [
  { name: 'chapter', label: 'Chapter', required: true },
  { name: 'heading', label: 'Heading', required: true },
  { name: 'subHeading', label: 'Sub-Heading', required: true },
  { name: 'hsnCode', label: 'HSN_CD / Tariff Item', required: true },
  { name: 'hsnDescription', label: 'HSN Description', required: true },
  { name: 'cgstRate', label: 'CGST Rate (%)', type: 'number', required: true },
  { name: 'sgstRate', label: 'SGST / UTGST Rate (%)', type: 'number', required: true },
  { name: 'igstRate', label: 'IGST Rate (%)', type: 'number', required: true , readOnly: true},
  { name: 'compensationCess', label: 'Compensation Cess', type: 'number' },
  { name: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
]

const sacFields: ModulePageField[] = [
  { name: 'chapter', label: 'Chapter', required: true },
  { name: 'heading', label: 'Heading', required: true },
  { name: 'sacCode', label: 'SAC_CD', required: true },
  { name: 'sacDescription', label: 'SAC Description', required: true },
  { name: 'cgstRate', label: 'CGST Rate (%)', type: 'number', required: true },
  { name: 'sgstRate', label: 'SGST / UTGST Rate (%)', type: 'number', required: true },
  { name: 'igstRate', label: 'IGST Rate (%)', type: 'number', required: true , readOnly: true},
  { name: 'compensationCess', label: 'Compensation Cess', type: 'number' },
  { name: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
]

const taxableGroups = [
  'Sales Accounts',
  'Direct Incomes',
  'Indirect Incomes',
  'Purchase Accounts',
  'Direct Expenses',
  'Indirect Expenses',
]
const sundryGroups = ['Sundry Creditors', 'Sundry Debtors']
const loanGroups = ['Secured Loans', 'Unsecured Loans']
const groupVisibility = (values: string[]): NonNullable<ModulePageField['visibleWhen']> => [
  { field: 'group', values, lookupLabel: true },
]

type GLPageNavigationProps = {
  onSelectPage?: (selection: ModulePageSelection) => void
  initialValues?: ModulePageInitialValues
  page?: string
  selectionModule?: ModuleId
}

export const TaxTypePage = () => (
  <ModuleDataPage module="gl" title="Tax Type" fields={[
    { name: 'taxTypeName', label: 'Name of Tax Type', required: true },
    { name: 'taxRate', label: 'Rate of Tax Type', type: 'number', required: true },
    { name: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
    { name: 'glAccount', label: 'Select GL Account', type: 'select', lookup: 'accounts', required: true },
  ]} />
)

export const GroupPage = () => (
  <ModuleDataPage module="gl" title="Group" fields={[
    { name: 'groupName', label: 'Name of Group', required: true },
    { name: 'parentGroup', label: 'Main Group', type: 'select', lookup: 'groups', required: false },
  ]} />
)

export const GLAccountPage = ({ onSelectPage }: GLPageNavigationProps = {}) => (
  <ModuleDataPage module="gl" title="GL Account" fields={[
    { name: 'glAccountName', label: 'Name of GL Account', required: true },
    { name: 'costApplicable', label:'Costing Applicable', type: 'select', options: ['Yes', 'No','Not Applicable']},
    { name: 'group', label: 'Select Group', type: 'select', lookup: 'groups', required: true },
    {
      name: 'taxApplicable',
      label: 'Tax Applicable?',
      type: 'select',
      options: ['Yes', 'No','Not Applicable'],
      required: true,
    },
    {
      name: 'taxType',
      label: 'Select Tax Type',
      type: 'select',
      lookup: 'tax-types',
      required: true,
      visibleWhen: [
        ...groupVisibility(taxableGroups),
        { field: 'taxApplicable', values: ['Yes'] },
      ],
      actionOption: {
        label: 'Open Tax Applicability',
        onSelect: () => onSelectPage?.({ module: 'gl', page: 'tax-applicability' }),
      },
    },
    {
      name: 'costingApplicable',
      label: 'Costing applicable?',
      type: 'select',
      options: ['Yes', 'No','Not Applicable'],
      required: true,
      visibleWhen: groupVisibility(taxableGroups),
    },
    {
      name: 'depreciationApplicable',
      label: 'Depreciation applicable?',
      type: 'select',
      options: ['Yes', 'No'],
      required: true,
      visibleWhen: groupVisibility(['Fixed Assets']),
    },
    {
      name: 'loanDate',
      label: 'Date of Loan taken',
      type: 'date',
      required: true,
      visibleWhen: groupVisibility(loanGroups),
    },
    {
      name: 'rateOfInterest',
      label: 'Rate of Interest',
      type: 'number',
      required: true,
      visibleWhen: groupVisibility(loanGroups),
    },
    {
      name: 'effectiveDate',
      label: 'Effective Date for Interest',
      type: 'date',
      required: true,
      visibleWhen: groupVisibility(loanGroups),
    },
    {
      name: 'maintainBillWise',
      label: 'Maintain Bill Wise',
      type: 'select',
      options: ['Yes', 'No'],
      required: true,
      visibleWhen: groupVisibility(sundryGroups),
    },
    {
      name: 'defaultCreditDays',
      label: 'Default Credit Days',
      type: 'number',
      required: true,
      visibleWhen: [
        ...groupVisibility(sundryGroups),
        { field: 'maintainBillWise', values: ['Yes'] },
      ],
    },
    {
      name: 'checkCreditDays',
      label: 'Check Credit Days',
      type: 'select',
      options: ['Yes', 'No'],
      required: true,
      visibleWhen: [
        ...groupVisibility(sundryGroups),
        { field: 'maintainBillWise', values: ['Yes'] },
      ],
    },
  ]}
    onFieldChange={(fieldName, value) => {
      if (fieldName === 'taxApplicable' && value === 'Yes') {
        onSelectPage?.({ module: 'gl', page: 'tax-applicability' })
      }
    }}
  />
)

export const HSNPage = () => (
  <ModuleDataPage module="gl" title="Create HSN" fields={hsnFields} />
)

export const SACPage = () => (
  <ModuleDataPage module="gl" title="Create SAC" fields={sacFields} />
)

export const TaxApplicabilityPage = ({ onSelectPage }: GLPageNavigationProps = {}) => (
  <ModulePageFrame module="gl" page="Tax Applicability">
    <div className="d-flex gap-2">
      <button
        className="btn btn-outline-primary"
        type="button"
        onClick={() => onSelectPage?.({ module: 'gl', page: 'hsn' })}
      >
        Select HSN
      </button>
      <button
        className="btn btn-outline-primary"
        type="button"
        onClick={() => onSelectPage?.({ module: 'gl', page: 'sac' })}
      >
        Select SAC
      </button>
    </div>
  </ModulePageFrame>
)

export const CostElementPage = () => {
  const [records, setRecords] = useState<CostElementRecord[]>([])
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadRecords = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getCostElements()
      setRecords(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Cost Elements.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRecords()
  }, [])

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Please enter Cost Element name.')
      return
    }

    setSaving(true)
    setError('')

    try {
      if (editingId !== null) {
        await updateCostElement(editingId, { name: trimmedName })
      } else {
        await createCostElement({ name: trimmedName })
      }

      setName('')
      setEditingId(null)
      await loadRecords()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Cost Element.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (record: CostElementRecord) => {
    setEditingId(record.id)
    setName(record.name)
    setError('')
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to deactivate this Cost Element?')) {
      return
    }

    setError('')
    try {
      await deleteCostElement(id)
      await loadRecords()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate Cost Element.')
    }
  }

  const handleCancel = () => {
    setEditingId(null)
    setName('')
    setError('')
  }

  return (
    <ModulePageFrame module="gl" page="Cost Element">
      <div className="card">
        <div className="card-body">
          <h5 className="card-title mb-3">
            {editingId !== null ? 'Edit Cost Element' : 'Create Cost Element'}
          </h5>

          <form onSubmit={handleSave}>
            <div className="mb-3">
              <label htmlFor="costElementName" className="form-label">
                Cost Element Name
              </label>
              <input
                id="costElementName"
                type="text"
                className="form-control"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={150}
                required
                placeholder="Enter Cost Element Name"
              />
            </div>

            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingId !== null ? 'Update' : 'Save'}
              </button>
              {editingId !== null && (
                <button type="button" className="btn btn-secondary" onClick={handleCancel}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {error && <div className="alert alert-danger mt-3">{error}</div>}
        </div>
      </div>

      <div className="card mt-3">
        <div className="card-body">
          <h5 className="card-title mb-3">Cost Element List</h5>

          {loading ? (
            <p>Loading Cost Elements...</p>
          ) : records.length === 0 ? (
            <p className="text-muted mb-0">No Cost Elements found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-bordered table-hover">
                <thead>
                  <tr>
                    <th>S.No</th>
                    <th>Cost Element Name</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record, index) => (
                    <tr key={record.id}>
                      <td>{index + 1}</td>
                      <td>{record.name}</td>
                      <td>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleEdit(record)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => void handleDelete(record.id)}
                          >
                            Deactivate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModulePageFrame>
  )
}

const bankAccountTypes = ['Bank OCC Account', 'OD Account', 'CC Account']
const bankAccountTypePages: Record<string, string> = {
  'Bank OCC Account': 'bank-occ-account',
  'OD Account': 'od-account',
  'CC Account': 'cc-account',
}
const bankAccountTypeByPage: Record<string, string> = {
  'bank-occ-account': 'Bank OCC Account',
  'od-account': 'OD Account',
  'cc-account': 'CC Account',
}

type BankAccountFormProps = GLPageNavigationProps & {
  title: string
  defaultAccountType?: string
}

const BankAccountForm = ({
  onSelectPage,
  initialValues,
  title,
  defaultAccountType,
  selectionModule,
}: BankAccountFormProps) => {
  const [companyName, setCompanyName] = useState('')
  const [companyNameError, setCompanyNameError] = useState('')
  const [companyNameLoaded, setCompanyNameLoaded] = useState(false)

  useEffect(() => {
    let active = true
    void getProfiles()
      .then((profiles) => {
        if (!active) return
        const profile = profiles[0]
        setCompanyName(
          String(
            profile?.nameOfOrganization ??
              profile?.name_of_organization ??
              profile?.organization_name ??
              ''
          )
        )
      })
      .catch((error: unknown) => {
        if (active) {
          setCompanyNameError(
            error instanceof Error
              ? `Unable to load the company name: ${error.message}`
              : 'Unable to load the company name.'
          )
        }
      })
      .finally(() => {
        if (active) setCompanyNameLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  if (!companyNameLoaded) {
    return <div className="text-muted small" role="status">Loading company name...</div>
  }

  const asInitialValues = (fields: Record<string, string>): ModulePageInitialValues => ({
    fields,
    items: [],
  })

  return (
    <>
      {companyNameError && <div className="alert alert-warning" role="alert">{companyNameError}</div>}
      <ModuleDataPage
        module="gl"
        title={title}
        initialValues={initialValues}
        fields={[
          {
            name: 'accountHolderName',
            label: 'Account Holder Name',
            defaultValue: companyName,
            required: true,
          },
          { name: 'accountNumber', label: 'Account Number', required: true },
          {
            name: 'accountType',
            label: 'Bank Account Type',
            type: 'select',
            options: bankAccountTypes,
            defaultValue: initialValues?.fields.accountType ?? defaultAccountType,
            required: true,
          },
          { name: 'bankName', label: 'Bank Name', required: true },
          { name: 'branch', label: 'Branch', required: true },
          {
            name: 'ifscCode',
            label: selectionModule === 'bank' ? 'IFSC Code' : 'IFS Code',
            required: true,
          },
          { name: 'swiftCode', label: 'SWIFT Code' },
          { name: 'enableChequeIssue', label: 'Enable Cheque Issue', type: 'select', options: ['Yes', 'No'], required: true },
          { name: 'reconciliationStartDate', label: 'Reconciliation Starts from Date', type: 'date', required: true },
          { name: 'enableEpayments', label: 'Enable E Payments', type: 'select', options: ['Yes', 'No'], required: true },
          { name: 'odLimitEnabled', label: 'OD Limit Enabled', type: 'select', options: ['Yes', 'No'], required: true },
        ]}
        onFieldChange={(fieldName, value, values) => {
          if (fieldName === 'odLimitEnabled' && value === 'Yes') {
            onSelectPage?.({
              module: 'bank',
              page: 'od-limit',
              bankAccountPrefill: asInitialValues({
                ...values,
                odLimitEnabled: value,
              }),
            })
            return
          }
          if (fieldName !== 'accountType') return
          const page = bankAccountTypePages[value]
          if (page) {
            onSelectPage?.({
              module: 'bank',
              page,
              bankAccountPrefill: asInitialValues({ ...values, accountType: value }),
            })
          }
        }}
        onRecordSaved={(values) => {
          const page = values.enableChequeIssue === 'Yes'
            ? 'cheque-range'
            : values.odLimitEnabled === 'Yes'
              ? 'od-limit'
              : undefined
          if (page) {
            onSelectPage?.({
              module: 'bank',
              page,
            })
          }
        }}
      />
    </>
  )
}

export const BankAccountPage = (props: GLPageNavigationProps = {}) => (
  <BankAccountForm title="Bank Accounts" {...props} />
)

export const ChequeRangePage = () => (
  <ModuleDataPage module="gl" title="Check Book" fields={[
    { name: 'chequeImage', label: 'Upload Cheque Image', type: 'file' },
    { name: 'accountNumber', label: 'Select Account Number', type: 'select', lookup: 'bank-accounts', required: true },
    { name: 'fromNumber', label: 'From Number', type: 'number', required: true },
    { name: 'toNumber', label: 'To Number', type: 'number', required: true },
  ]} />
)

export const BankODCCAccountPage = ({
  page = 'bank-occ-account',
  ...props
}: GLPageNavigationProps = {}) => {
  const accountType = bankAccountTypeByPage[page] ?? bankAccountTypes[0]
  return <BankAccountForm title={accountType} defaultAccountType={accountType} {...props} />
}

export const ODLimitPage = () => (
  <ModuleDataPage module="gl" title="OD Limit" fields={[
    { name: 'accountNumber', label: 'Select Account Number', type: 'select', lookup: 'bank-accounts', required: true },
    { name: 'odLimit', label: 'OD Limit', type: 'number', step: 'any', required: true },
    { name: 'rateOfInterest', label: 'Rate of Interest', type: 'number', step: 'any', required: true },
    { name: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
  ]} />
)

export const FixedAssetsPage = () => (
  <ModuleDataPage module="gl" title="Fixed Assets" fields={[
    { name: 'accountId', label: 'GL Account', type: 'select', lookup: 'accounts', required: true },
    { name: 'depreciationApplicable', label: 'Depreciation Applicable?', type: 'select', options: ['Yes', 'No'], required: true },
  ]} />
)

export const SecuredLoansPage = () => (
  <ModuleDataPage module="gl" title="Secured Loans" fields={[
    { name: 'accountId', label: 'GL Account', type: 'select', lookup: 'accounts', required: true },
    { name: 'loanDate', label: 'Date of Loan Taken', type: 'date', required: true },
    { name: 'rateOfInterest', label: 'Rate of Interest', type: 'number', required: true },
    { name: 'effectiveDate', label: 'Effective Date for Interest', type: 'date', required: true },
  ]} />
)

export const UnsecuredLoansPage = () => (
  <ModuleDataPage module="gl" title="Unsecured Loans" fields={[
    { name: 'accountId', label: 'GL Account', type: 'select', lookup: 'accounts', required: true },
    { name: 'loanDate', label: 'Date of Loan Taken', type: 'date', required: true },
    { name: 'rateOfInterest', label: 'Rate of Interest', type: 'number', required: true },
    { name: 'effectiveDate', label: 'Effective Date for Interest', type: 'date', required: true },
  ]} />
)

export const SundryCreditorsPage = () => (
  <ModuleDataPage module="gl" title="Sundry Creditors" fields={[
    { name: 'accountId', label: 'GL Account', type: 'select', lookup: 'accounts', required: true },
    { name: 'maintainBillWise', label: 'Maintain Bill Wise', type: 'select', options: ['Yes', 'No'], required: true },
    {
      name: 'defaultCreditDays',
      label: 'Default Credit Days',
      type: 'number',
      required: true,
      visibleWhen: [{ field: 'maintainBillWise', values: ['Yes'] }],
    },
    {
      name: 'checkCreditDays',
      label: 'Check Credit Days',
      type: 'select',
      options: ['Yes', 'No'],
      required: true,
      visibleWhen: [{ field: 'maintainBillWise', values: ['Yes'] }],
    },
  ]} />
)

export const SundryDebtorsPage = () => (
  <ModuleDataPage module="gl" title="Sundry Debtors" fields={[
    { name: 'accountId', label: 'GL Account', type: 'select', lookup: 'accounts', required: true },
    { name: 'maintainBillWise', label: 'Maintain Bill Wise', type: 'select', options: ['Yes', 'No'], required: true },
    {
      name: 'defaultCreditDays',
      label: 'Default Credit Days',
      type: 'number',
      required: true,
      visibleWhen: [{ field: 'maintainBillWise', values: ['Yes'] }],
    },
    {
      name: 'checkCreditDays',
      label: 'Check Credit Days',
      type: 'select',
      options: ['Yes', 'No'],
      required: true,
      visibleWhen: [{ field: 'maintainBillWise', values: ['Yes'] }],
    },
  ]} />
)