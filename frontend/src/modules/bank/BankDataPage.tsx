import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { RefreshCw } from 'lucide-react'
import ModulePageFrame from '../shared/ModulePageFrame'
import { getModuleFormRecords } from '../moduleFormsApi'
import type { ModulePageField } from '../types'
import {
  createBankRecord,
  deleteBankRecord,
  getBankParty,
  getBankParties,
  getBankRecord,
  getBankRecords,
  updateBankRecord,
  type BankParty,
  type BankRecord,
  type BankResource
} from './api'

type BankFormRecord = {
  id: number
  values: Record<string, string>
  raw: BankRecord
  item?: BankRecord
}

type BankDataPageProps = {
  resource: BankResource
  title: string
  fields: ModulePageField[]
  embedded?: boolean
  viewOnly?: boolean
  selectedPassbook?: BankRecord | null
  onPassbookAction?: (action: 'payable' | 'receivable', record: BankRecord) => void
}

const samplePassbookEntries: Record<string, unknown>[] = [
  {
    bank_name: 'State Bank of India',
    transaction_date: '2026-12-01',
    bank_date: '2026-12-01',
    reference_number: 'DEMO-BANK-001',
    description: 'Sample supplier payment',
    debit_amount: 12500,
    credit_amount: 0,
    balance_amount: 87500,
    is_reconciled: false
  },
  {
    bank_name: 'HDFC Bank',
    transaction_date: '2026-12-02',
    bank_date: '2026-12-02',
    reference_number: 'DEMO-BANK-002',
    description: 'Sample customer receipt',
    debit_amount: 0,
    credit_amount: 22000,
    balance_amount: 122000,
    is_reconciled: false
  },
  {
    bank_name: 'ICICI Bank',
    transaction_date: '2026-12-03',
    bank_date: '2026-12-03',
    reference_number: 'DEMO-BANK-003',
    description: 'Sample utility payment',
    debit_amount: 3800,
    credit_amount: 0,
    balance_amount: 96200,
    is_reconciled: false
  }
]

const fieldMappings: Partial<Record<BankResource, Record<string, string>>> = {
  passbooks: {
    bankPassbook: 'bank_name',
    date: 'bank_date',
    transactionDate: 'transaction_date',
    balance: 'balance_amount',
    reconciled: 'is_reconciled'
  },
  books: {
    bankPassbookId: 'bank_name',
    balance: 'balance_amount',
    reconciled: 'is_reconciled'
  },
  receipts: {
    bankPassbookId: 'bank_passbook_id'
  },
  payments: {
    bankPassbookId: 'bank_passbook_id'
  },
  reconciliations: {
    bankPassbookId: 'bank_name',
    unreconciledFromBank: 'unreconciled_transaction_from_bank',
    unreconciledFromBankBook: 'unreconciled_transaction_from_bank_book'
  }
}

const toSnakeCase = (value: string) =>
  value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)

const itemResource = (resource: BankResource): BankResource | undefined => {
  if (resource === 'receipts') return 'receipt-items'
  if (resource === 'payments') return 'payment-items'
  return undefined
}

const itemParentField = (resource: BankResource) =>
  resource === 'receipts' ? 'receipt_id' : 'payment_id'

const toUpdatePayload = (record: BankRecord) =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => key !== 'id')
  )

const getBankName = (record: BankRecord | undefined) =>
  String(record?.bank_name ?? '')

const bankPassbookOptions = (records: BankRecord[]) => {
  const seen = new Set<string>()
  return records.filter((record) => {
    const bankName = getBankName(record)
    if (!bankName || seen.has(bankName)) return false
    seen.add(bankName)
    return true
  })
}

const getGLBankAccounts = async (): Promise<BankRecord[]> =>
  (await getModuleFormRecords('gl', 'bank-accounts')).map((record) => ({
    id: record.id,
    bank_name: record.payload.bankName ?? record.payload.bank_name ?? '',
    account_number: record.payload.accountNumber ?? record.payload.account_number ?? ''
  }))

const BankDataPage = ({
  resource,
  title,
  fields,
  embedded = false,
  viewOnly = false,
  selectedPassbook,
  onPassbookAction
}: BankDataPageProps) => {
  const [records, setRecords] = useState<BankFormRecord[]>([])
  const [passbooks, setPassbooks] = useState<BankRecord[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isLoadingSamples, setIsLoadingSamples] = useState(false)
  const [bankAccounts, setBankAccounts] = useState<BankRecord[]>([])
  const [selectedBank, setSelectedBank] = useState('')
  const [selectedAccount, setSelectedAccount] = useState('')
  const [isRefreshingMasters, setIsRefreshingMasters] = useState(false)
  const [partyOptions, setPartyOptions] = useState<BankParty[]>([])
  const [selectedPartyKey, setSelectedPartyKey] = useState('')
  const [selectedParty, setSelectedParty] = useState<BankParty | null>(null)
  const [isLoadingParty, setIsLoadingParty] = useState(false)
  const partyLookupRequest = useRef(0)
  const formRef = useRef<HTMLFormElement>(null)

  const isBankNameSelect = resource === 'books' || resource === 'reconciliations'
  const needsPassbookSelect =
    resource === 'books' ||
    resource === 'receipts' ||
    resource === 'payments' ||
    resource === 'reconciliations'

  const mapRecord = useCallback((
    record: BankRecord,
    item: BankRecord | undefined,
    index: number
  ): BankFormRecord => {
    const values: Record<string, string> = {}
    const isPassbookReference = resource === 'books' || resource === 'reconciliations'

    fields.forEach((field) => {
      let value: unknown
      if (field.name === 'bankPassbookId' && isPassbookReference) {
        value = record.bank_name
      } else if (item && field.name === 'payerGLAccount') {
        value = item.payer_gl_account
      } else if (item && field.name === 'recipientGLAccount') {
        value = item.recipient_gl_account
      } else if (item && field.name === 'billReference') {
        value = item.bill_reference
      } else if (item && field.name === 'creditAmount' && resource === 'receipts') {
        value = item.credit_amount
      } else if (item && field.name === 'debitAmount' && resource === 'payments') {
        value = item.debit_amount
      } else {
        const key = fieldMappings[resource]?.[field.name] ?? toSnakeCase(field.name)
        value = record[key]
      }

      if (field.name === 'bankPassbookId' && !isPassbookReference) {
        value = record.bank_passbook_id
      }
      values[field.name] =
        value === null || value === undefined ? '' : String(value)
    })

    return {
      id: Number(record.id ?? index),
      values,
      raw: record,
      item
    }
  }, [fields, resource])

  useEffect(() => {
    let cancelled = false

    const loadRecords = async () => {
      setIsLoading(true)
      setError('')
      try {
        const lineResource = itemResource(resource)
        const needsPassbooks =
          resource === 'books' ||
          resource === 'receipts' ||
          resource === 'payments' ||
          resource === 'reconciliations'
        const [bankRecords, passbookRecords, itemRecords] = await Promise.all([
          getBankRecords(resource),
          needsPassbooks ? getBankRecords('passbooks') : Promise.resolve([]),
          lineResource ? getBankRecords(lineResource) : Promise.resolve([])
        ])
        const availableParties =
          resource === 'receipts' || resource === 'payments'
            ? await getBankParties()
            : []
        const masterAccounts = resource === 'passbooks'
          ? await getGLBankAccounts()
          : []
        if (cancelled) return

        setPassbooks(passbookRecords)
        setPartyOptions(availableParties)
        setBankAccounts(masterAccounts)
        setRecords(bankRecords.map((record, index) => {
          const item = itemRecords.find(
            (line) => Number(line[itemParentField(resource)!]) === Number(record.id)
          )
          return mapRecord(record, item, index)
        }))
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? `Unable to load ${title} records: ${loadError.message}`
              : `Unable to load ${title} records.`
          )
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadRecords()

    const refreshPassbookOptions = () => {
      if (resource !== 'passbooks' && !needsPassbookSelect) return
      void Promise.all([
        getBankRecords('passbooks'),
        resource === 'passbooks' ? getGLBankAccounts() : Promise.resolve([])
      ])
        .then(([passbookRecords, masterAccounts]) => {
          if (!cancelled) {
            setPassbooks(passbookRecords)
            setBankAccounts(masterAccounts)
          }
        })
        .catch((loadError: unknown) => {
          if (!cancelled) {
            setError(
              loadError instanceof Error
                ? `Unable to load bank passbook options: ${loadError.message}`
                : 'Unable to load bank passbook options.'
            )
          }
        })
    }

    window.addEventListener('bank-passbooks-updated', refreshPassbookOptions)
    return () => {
      cancelled = true
      window.removeEventListener('bank-passbooks-updated', refreshPassbookOptions)
    }
  }, [mapRecord, needsPassbookSelect, resource, title])
  const fillForm = useCallback((values: Record<string, string>) => {
    const form = formRef.current
    if (!form) return
    fields.forEach((field) => {
      const input = form.elements.namedItem(field.name)
      if (input instanceof HTMLInputElement ||
        input instanceof HTMLSelectElement ||
        input instanceof HTMLTextAreaElement) {
        input.value = values[field.name] ?? ''
      }
    })
  }, [fields])

  useEffect(() => {
    if (!selectedPassbook || (resource !== 'receipts' && resource !== 'payments')) {
      return
    }

    const transactionDate = String(
      selectedPassbook.bank_date ?? selectedPassbook.transaction_date ?? ''
    ).slice(0, 10)
    const isPayment = resource === 'payments'
    const amount = String(
      isPayment
        ? selectedPassbook.debit_amount ?? ''
        : selectedPassbook.credit_amount ?? ''
    )
    const values: Record<string, string> = {
      bankPassbookId: String(selectedPassbook.id),
      bankDate: transactionDate,
      description: String(selectedPassbook.description ?? '')
    }

    if (isPayment) {
      values.paymentVoucherDate = transactionDate
      values.debitAmount = amount
      values.totalBankAmount = amount
      values.totalCreditAmount = amount
    } else {
      values.receiptVoucherDate = transactionDate
      values.creditAmount = amount
      values.totalBankAmount = amount
      values.totalDebitAmount = amount
    }

    fillForm(values)
  }, [fillForm, passbooks, resource, selectedPassbook])

  const handlePartyChange = async (value: string) => {
    const requestId = ++partyLookupRequest.current
    setSelectedPartyKey(value)
    setSelectedParty(null)
    setIsLoadingParty(false)
    if (!value) return

    const [partyType, partyId] = value.split(':')
    if (
      (partyType !== 'customer' && partyType !== 'employee') ||
      !partyId ||
      !Number.isInteger(Number(partyId))
    ) {
      setError('Select a valid customer or employee.')
      return
    }

    setIsLoadingParty(true)
    setError('')
    try {
      const party = await getBankParty(partyType, Number(partyId))
      if (requestId === partyLookupRequest.current) {
        setSelectedParty(party)
      }
    } catch (partyError) {
      if (requestId === partyLookupRequest.current) {
        setError(
          partyError instanceof Error
            ? `Unable to load selected party: ${partyError.message}`
            : 'Unable to load selected party.'
        )
      }
    } finally {
      if (requestId === partyLookupRequest.current) {
        setIsLoadingParty(false)
      }
    }
  }

  const loadSamplePassbookEntries = async () => {
    setIsLoadingSamples(true)
    setError('')
    setSuccess('')
    try {
      const current = await getBankRecords('passbooks')
      const existingReferences = new Set(
        current.map((record) => String(record.reference_number ?? ''))
      )
      for (const sample of samplePassbookEntries) {
        if (!existingReferences.has(String(sample.reference_number))) {
          await createBankRecord('passbooks', sample)
        }
      }

      const refreshed = await getBankRecords('passbooks')
      setRecords(refreshed.map((record, index) => mapRecord(record, undefined, index)))
      window.dispatchEvent(new Event('bank-passbooks-updated'))
      setSuccess('Sample bank transactions are ready to view.')
    } catch (sampleError) {
      setError(
        sampleError instanceof Error
          ? `Unable to load sample bank transactions: ${sampleError.message}`
          : 'Unable to load sample bank transactions.'
      )
    } finally {
      setIsLoadingSamples(false)
    }
  }

  const resetForm = () => {
    partyLookupRequest.current += 1
    formRef.current?.reset()
    setEditingId(null)
    setSelectedPartyKey('')
    setSelectedParty(null)
    setIsLoadingParty(false)
  }

  const makePayload = (values: FormData) => {
    const payload: Record<string, unknown> = {}
    const bankNameSelect = resource === 'books' || resource === 'reconciliations'
    const isTransaction = resource === 'receipts' || resource === 'payments'
    const lineFields = new Set([
      'payerGLAccount',
      'recipientGLAccount',
      'billReference',
      ...(resource === 'receipts' ? ['creditAmount'] : []),
      ...(resource === 'payments' ? ['debitAmount'] : [])
    ])

    fields.forEach((field) => {
      if (lineFields.has(field.name)) return
      const value = values.get(field.name)
      const key = fieldMappings[resource]?.[field.name] ?? toSnakeCase(field.name)
      if (value === null || value === '') return

      if (field.name === 'bankPassbookId' && isTransaction) {
        const passbookId = Number(value)
        const selectedPassbook = passbooks.find(
          (passbook) => Number(passbook.id) === passbookId
        )
        payload.bank_passbook_id = passbookId
        if (selectedPassbook) payload.bank_name = getBankName(selectedPassbook)
      } else if (field.name === 'bankPassbookId' && bankNameSelect) {
        payload.bank_name = String(value)
      } else if (field.name === 'reconciled') {
        payload[key] = String(value).toLowerCase() === 'true'
      } else if (field.type === 'number') {
        payload[key] = Number(value)
      } else {
        payload[key] = value
      }
    })

    return payload
  }

  const makeItemPayload = (values: FormData, parentId: number) => {
    if (resource === 'receipts') {
      return {
        receipt_id: parentId,
        payer_gl_account: selectedParty?.name ?? '',
        payer_customer_id: selectedParty?.party_type === 'customer'
          ? selectedParty.id
          : null,
        payer_employee_id: selectedParty?.party_type === 'employee'
          ? selectedParty.id
          : null,
        bill_reference: String(values.get('billReference') ?? ''),
        credit_amount: Number(values.get('creditAmount'))
      }
    }
    if (resource === 'payments') {
      return {
        payment_id: parentId,
        recipient_gl_account: selectedParty?.name ?? '',
        recipient_customer_id: selectedParty?.party_type === 'customer'
          ? selectedParty.id
          : null,
        recipient_employee_id: selectedParty?.party_type === 'employee'
          ? selectedParty.id
          : null,
        bill_reference: String(values.get('billReference') ?? ''),
        debit_amount: Number(values.get('debitAmount'))
      }
    }
    return undefined
  }

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setIsSaving(true)

    const form = event.currentTarget
    const values = new FormData(form)
    if (
      (resource === 'receipts' || resource === 'payments') &&
      (!selectedParty || isLoadingParty)
    ) {
      setError('Select a customer or employee and wait for its details to load.')
      setIsSaving(false)
      return
    }
    const payload = makePayload(values)
    const lineResource = itemResource(resource)
    try {
      let savedRecord: BankRecord
      let savedItem: BankRecord | undefined
      if (editingId === null) {
        savedRecord = await createBankRecord(resource, payload)
        const linePayload = makeItemPayload(values, Number(savedRecord.id))
        if (lineResource && linePayload) {
          try {
            savedItem = await createBankRecord(lineResource, linePayload)
          } catch (lineError) {
            try {
              await deleteBankRecord(resource, savedRecord.id)
            } catch (cleanupError) {
              const cleanupMessage = cleanupError instanceof Error
                ? cleanupError.message
                : 'Unable to remove the incomplete transaction.'
              throw new Error(
                `Unable to save the transaction item. ${cleanupMessage}`
              )
            }
            throw lineError
          }
        }
      } else {
        const originalRecord = await getBankRecord(resource, editingId)
        const existingItem = records.find((record) => record.id === editingId)?.item
        const originalItem = lineResource && existingItem
          ? await getBankRecord(lineResource, Number(existingItem.id))
          : undefined
        savedRecord = await updateBankRecord(resource, editingId, payload)
        const linePayload = makeItemPayload(values, editingId)
        if (lineResource && linePayload) {
          try {
            savedItem = existingItem
              ? await updateBankRecord(lineResource, Number(existingItem.id), linePayload)
              : await createBankRecord(lineResource, linePayload)
          } catch (lineError) {
            const rollbackErrors: string[] = []
            try {
              await updateBankRecord(
                resource,
                editingId,
                toUpdatePayload(originalRecord)
              )
            } catch (rollbackError) {
              rollbackErrors.push(
                rollbackError instanceof Error
                  ? rollbackError.message
                  : 'Unable to restore the transaction.'
              )
            }

            if (originalItem) {
              try {
                await updateBankRecord(
                  lineResource,
                  Number(originalItem.id),
                  toUpdatePayload(originalItem)
                )
              } catch (rollbackError) {
                rollbackErrors.push(
                  rollbackError instanceof Error
                    ? rollbackError.message
                    : 'Unable to restore the transaction item.'
                )
              }
            } else {
              try {
                const possiblyCreatedItems = await getBankRecords(lineResource)
                await Promise.all(
                  possiblyCreatedItems
                    .filter(
                      (item) =>
                        Number(item[itemParentField(resource)!]) === editingId
                    )
                    .map((item) =>
                      deleteBankRecord(lineResource, Number(item.id))
                    )
                )
              } catch (rollbackError) {
                rollbackErrors.push(
                  rollbackError instanceof Error
                    ? rollbackError.message
                    : 'Unable to remove the incomplete transaction item.'
                )
              }
            }

            if (rollbackErrors.length > 0) {
              throw new Error(
                `${lineError instanceof Error ? lineError.message : 'Unable to save the transaction item.'} Rollback failed: ${rollbackErrors.join('; ')}`
              )
            }
            throw lineError
          }
        }
      }

      const saved = mapRecord(savedRecord, savedItem, records.length)
      setRecords((current) =>
        editingId === null
          ? [...current, saved]
          : current.map((record) => record.id === editingId ? saved : record)
      )
      setSuccess(editingId === null
        ? `${title} saved successfully.`
        : `${title} updated successfully.`)
      if (resource === 'passbooks') {
        window.dispatchEvent(new Event('bank-passbooks-updated'))
      }
      resetForm()
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : `Unable to save ${title}.`
      )
    } finally {
      setIsSaving(false)
    }
  }

  const refreshBankMasters = async () => {
    if (resource !== 'passbooks') return
    setIsRefreshingMasters(true)
    setError('')
    try {
      const [latestPassbooks, latestAccounts] = await Promise.all([
        getBankRecords('passbooks'),
        getGLBankAccounts()
      ])
      setPassbooks(latestPassbooks)
      setBankAccounts(latestAccounts)
      setSelectedAccount('')
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? `Unable to refresh bank data: ${refreshError.message}`
          : 'Unable to refresh bank data.'
      )
    } finally {
      setIsRefreshingMasters(false)
    }
  }

  const masterBankNames = Array.from(new Set([
    ...bankAccounts
      .map((account) => String(account.bank_name ?? '').trim())
      .filter(Boolean),
    ...passbooks
      .map((passbook) => getBankName(passbook).trim())
      .filter(Boolean)
  ])).sort((left, right) => left.localeCompare(right))

  const masterAccounts = selectedBank
    ? bankAccounts.filter(
        (account) => String(account.bank_name ?? '').trim() === selectedBank
      )
    : []
  const displayedPassbookRecords = resource === 'passbooks' && selectedBank
    ? records.filter(
        (record) => getBankName(record.raw).trim() === selectedBank
      )
    : records

  const formContent = (
    <>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {success && <div className="alert alert-success" role="status">{success}</div>}

      {resource === 'passbooks' && (
        <div className="row g-3 align-items-end mb-3">
          <div className="col-md-5">
            <label className="form-label" htmlFor="passbook-select-bank">Select Bank</label>
            <select
              className="form-select"
              id="passbook-select-bank"
              value={selectedBank}
              onChange={(event) => {
                setSelectedBank(event.target.value)
                setSelectedAccount('')
              }}
            >
              <option value="">Select Bank</option>
              {masterBankNames.map((bankName) => (
                <option key={bankName} value={bankName}>{bankName}</option>
              ))}
            </select>
          </div>
          <div className="col-md-5">
            <label className="form-label" htmlFor="passbook-select-account">Select Account</label>
            <select
              className="form-select"
              id="passbook-select-account"
              value={selectedAccount}
              disabled={!selectedBank}
              onChange={(event) => setSelectedAccount(event.target.value)}
            >
              <option value="">Select Account</option>
              {masterAccounts.map((account) => {
                const accountNumber = String(account.account_number ?? '')
                return (
                  <option key={String(account.id)} value={accountNumber}>
                    {accountNumber}
                  </option>
                )
              })}
            </select>
          </div>
          <div className="col-md-2 d-flex align-items-end">
            <button
              type="button"
              className="btn btn-outline-secondary"
              aria-label="Refresh bank and account data"
              title="Refresh bank and account data"
              disabled={isRefreshingMasters}
              onClick={() => void refreshBankMasters()}
            >
              <RefreshCw
                size={18}
                className={isRefreshingMasters ? 'spin' : undefined}
              />
            </button>
          </div>
        </div>
      )}

      {resource === 'passbooks' && (
        <div className="mb-3">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            disabled={isLoadingSamples || isSaving}
            onClick={() => void loadSamplePassbookEntries()}
          >
            {isLoadingSamples ? 'Loading sample entries…' : 'Load sample bank entries'}
          </button>
          <span className="ms-2 small text-muted">
            Demo data for preview; replace with a live bank API when available.
          </span>
        </div>
      )}

      {needsPassbookSelect && passbooks.length === 0 && !isLoading && (
        <div className="alert alert-info" role="status">
          Add a Bank Passbook / Statement record before selecting a bank here.
        </div>
      )}

      {!viewOnly && (
      <form ref={formRef} className="row g-3 mb-4" onSubmit={(event) => void submitForm(event)}>
        {fields.map((field, index) => (
          <Fragment key={`${field.name}-${index}`}>
            {field.section && (
              <div className="col-12 mt-2">
                <h2 className="h5 border-bottom pb-2 mb-0">{field.section}</h2>
              </div>
            )}
            <div className="col-md-6">
              <label
                className="form-label"
                htmlFor={`bank-${resource}-${field.name}-${index}`}
              >
                {field.label}
              </label>
              {(
                field.name === 'payerGLAccount' ||
                field.name === 'recipientGLAccount'
              ) && (resource === 'receipts' || resource === 'payments') ? (
                <>
                  <select
                    className="form-select"
                    id={`bank-${resource}-${field.name}-${index}`}
                    name={field.name}
                    value={selectedPartyKey}
                    required={field.required ?? true}
                    onChange={(event) => void handlePartyChange(event.target.value)}
                  >
                    <option value="">
                      {isLoading
                        ? 'Loading customers and employees…'
                        : 'Select a customer or employee'}
                    </option>
                    {partyOptions.map((party) => (
                      <option
                        key={`${party.party_type}:${party.id}`}
                        value={`${party.party_type}:${party.id}`}
                      >
                        {party.party_type === 'customer' ? 'Customer' : 'Employee'} — {party.name}
                      </option>
                    ))}
                  </select>
                  {isLoadingParty && (
                    <div className="mt-2 small text-muted" role="status">
                      Loading party details…
                    </div>
                  )}
                </>
              ) : field.name === 'bankPassbook' && resource === 'passbooks' ? (
                <select
                  className="form-select"
                  id={`bank-${resource}-${field.name}-${index}`}
                  name={field.name}
                  required={field.required ?? true}
                  defaultValue=""
                >
                  <option value="" disabled>Select a bank</option>
                  {field.options?.map((bankName) => (
                    <option key={bankName} value={bankName}>{bankName}</option>
                  ))}
                </select>
              ) : field.name === 'bankPassbookId' && needsPassbookSelect ? (
                <select
                  className="form-select"
                  id={`bank-${resource}-${field.name}-${index}`}
                  name={field.name}
                  required
                  defaultValue=""
                >
                  <option value="" disabled>
                    {isLoading ? 'Loading bank passbooks…' : 'Select bank passbook'}
                  </option>
                  {(isBankNameSelect ? bankPassbookOptions(passbooks) : passbooks).map((passbook) => (
                    <option
                      key={passbook.id}
                      value={isBankNameSelect ? getBankName(passbook) : String(passbook.id)}
                    >
                      {getBankName(passbook)}
                      {passbook.reference_number ? ` — ${String(passbook.reference_number)}` : ''}
                      {passbook.bank_date ? ` (${String(passbook.bank_date)})` : ''}
                    </option>
                  ))}
                </select>
              ) : field.name === 'reconciled' ? (
                <select
                  className="form-select"
                  id={`bank-${resource}-${field.name}-${index}`}
                  name={field.name}
                  required={field.required ?? true}
                  defaultValue=""
                >
                  <option value="" disabled>Select reconciliation status</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  className="form-control"
                  id={`bank-${resource}-${field.name}-${index}`}
                  name={field.name}
                  rows={3}
                  required={field.required ?? true}
                />
              ) : (
                <input
                  className="form-control"
                  id={`bank-${resource}-${field.name}-${index}`}
                  name={field.name}
                  type={field.type ?? 'text'}
                  step={field.type === 'number' ? '0.01' : undefined}
                  required={field.required ?? true}
                />
              )}
            </div>
          </Fragment>
        ))}
        <div className="col-12">
          <button
            className="btn btn-primary"
            type="submit"
            disabled={isSaving || isLoadingParty}
          >
            {isSaving ? 'Saving…' : editingId === null ? `Add ${title}` : `Update ${title}`}
          </button>
          {editingId !== null && (
            <button className="btn btn-secondary ms-2" type="button" onClick={resetForm}>
              Cancel
            </button>
          )}
        </div>
      </form>
      )}

      {resource === 'passbooks' && (
        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Bank</th>
                <th scope="col">Date</th>
                <th scope="col">Reference</th>
                <th scope="col">Description</th>
                <th scope="col">Debit</th>
                <th scope="col">Credit</th>
                <th scope="col">Balance</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {displayedPassbookRecords.length === 0 ? (
                <tr>
                  <td className="text-center text-muted py-4" colSpan={9}>
                    {isLoading
                      ? 'Loading bank transactions…'
                      : selectedBank
                        ? 'No bank transactions found for the selected bank.'
                        : 'No bank transactions. Load sample entries or add a passbook entry above.'}
                  </td>
                </tr>
              ) : displayedPassbookRecords.map((record) => {
                const debit = Number(record.raw.debit_amount ?? 0)
                const credit = Number(record.raw.credit_amount ?? 0)
                return (
                  <tr key={record.id}>
                    <td>{record.id}</td>
                    <td>{getBankName(record.raw)}</td>
                    <td>{String(record.raw.bank_date ?? record.raw.transaction_date ?? '')}</td>
                    <td>{String(record.raw.reference_number ?? '')}</td>
                    <td>{String(record.raw.description ?? '')}</td>
                    <td>{debit.toFixed(2)}</td>
                    <td>{credit.toFixed(2)}</td>
                    <td>{String(record.raw.balance_amount ?? '')}</td>
                    <td>
                      {debit > 0 && (
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0"
                          onClick={() => onPassbookAction?.('payable', record.raw)}
                        >
                          Payable
                        </button>
                      )}
                      {debit > 0 && credit > 0 && <span className="mx-1">|</span>}
                      {credit > 0 && (
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0"
                          onClick={() => onPassbookAction?.('receivable', record.raw)}
                        >
                          Receivable
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

    </>
  )

  return embedded
    ? formContent
    : <ModulePageFrame module="bank" page={title}>{formContent}</ModulePageFrame>
}

export default BankDataPage
