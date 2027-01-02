import { useState } from 'react'
import * as XLSX from '@e965/xlsx'
import {
  getHRFormRecords,
  getUserEnquiries,
  normalizeUserEnquiryPayload
} from '../../actions/dbActions'
import {
  getBankRecords,
  type BankResource
} from '../bank/api'
import {
  getGLTransactions,
  getGLCostElements,
  type GLTransactionResource
} from '../gl/glTransactionsApi'
import {
  getModuleFormRecords,
  getModuleFormResource,
  getAttendanceRecords,
  getCompanyHolidays,
  getDesignations,
  getSalaryDetails
} from '../moduleFormsApi'
import {
  getProductionEntries,
  getProductions
} from '../production/api'
import { getProfiles } from '../profile/api'
import {
  getPurchaseRecords,
  type PurchaseFormType
} from '../purchase/api'
import type { ModuleId } from '../types'
import { submitBulkUpload, type BulkUploadRow } from '../bulkUploadApi'
import ModulePageFrame from './ModulePageFrame'
import {
  templateFormCatalogDownload,
  templateModuleNames,
  type TemplateForm
} from './templateFormCatalog'

type Props = {
  module: ModuleId
}

type ImportRow = Record<string, string>
type ViewRecord = Record<string, unknown>

const hrFormTypes: Record<string, string> = {
  'company-holidays': 'company-holidays',
  salary: 'salary',
  designations: 'designations',
  payroll: 'payroll',
  leave: 'leave',
  'on-employment': 'on-employment',
  'travelling-advance': 'travelling-advance'
}

const purchaseFormTypes: Record<string, PurchaseFormType> = {
  vendor: 'vendors',
  'advance-requisition': 'advance-requisitions',
  'quotation-comparison': 'quotation-comparisons',
  'purchase-order': 'orders'
}

const bankResources: Record<string, BankResource> = {
  'bank-passbook': 'passbooks',
  'bank-receipt': 'receipts',
  'bank-payment': 'payments',
  'bank-book': 'books',
  'bank-reconciliation': 'reconciliations'
}

const glTransactionResources: Record<string, GLTransactionResource> = {
  'contra-entry': 'contra-entries',
  journal: 'journal-entries',
  'credit-note': 'credit-notes',
  'debit-note': 'debit-notes'
}

const viewRecords = async (
  module: ModuleId,
  form: TemplateForm
): Promise<ViewRecord[]> => {
  if (module === 'hr') {
    if (form.id === 'candidate-enquiry') return getUserEnquiries()
    if (form.id === 'attendance') return getAttendanceRecords()
    if (form.id === 'company-holidays') {
      const records = await getCompanyHolidays()
      return records.map((record) => ({
        ...record,
        location: record.location_office ?? ''
      }))
    }
    if (form.id === 'salary') {
      const records = await getSalaryDetails()
      return records.map((record) => ({
        ...record,
        employeeCode: record.employee_code,
        employeeName: record.employee_name ?? '',
        month: record.effective_date?.slice(0, 7) ?? '',
        epf: record.epf_deduction,
        esiInsurance: record.esi_insurance_deduction,
        canteenDeductions: record.canteen_deduction,
        advance: record.advance_deduction,
        employerEpf: record.epf_employer_share,
        employerEsi: record.esi_employer_share,
        employerInsurance: record.insurance_employer_share
      }))
    }
    if (form.id === 'designations') {
      const records = await getDesignations()
      return records.map((record) => ({
        ...record,
        designationCode: record.designation_code,
        designation: record.designation_name,
        department: record.department ?? '',
        reportingHead: record.immediate_reporting_head ?? '',
        responsibilities: record.role_and_responsibilities ?? ''
      }))
    }
    const formType = hrFormTypes[form.id]
    if (!formType) throw new Error(`Viewing is not configured for ${form.title}.`)
    return getHRFormRecords(formType)
  }

  if (module === 'purchase') {
    const formType = purchaseFormTypes[form.id]
    if (!formType) throw new Error(`Viewing is not configured for ${form.title}.`)
    return getPurchaseRecords(formType)
  }

  if (module === 'bank' && !form.targetResource) {
    const resource = bankResources[form.id]
    if (!resource) throw new Error(`Viewing is not configured for ${form.title}.`)
    const records = await getBankRecords(resource)
    if (resource !== 'receipts' && resource !== 'payments') return records
    const lineResource: BankResource =
      resource === 'receipts' ? 'receipt-items' : 'payment-items'
    const parentKey = resource === 'receipts' ? 'receipt_id' : 'payment_id'
    const lines = await getBankRecords(lineResource)
    return records.map((record) => {
      const line = lines.find((item) => Number(item[parentKey]) === record.id)
      return line ? { ...record, ...line } : record
    })
  }

  if (module === 'gl' && form.id === 'cost-element') {
    return getGLCostElements()
  }

  if (module === 'gl' && form.id === 'group') {
    const groups = await getModuleFormRecords('gl', 'groups')
    const groupNames = new Map(
      groups.map((group) => [
        String(group.id),
        String(group.payload.groupName ?? '')
      ])
    )
    return groups.map((group) => {
      const parentId = group.payload.parentGroup
      return {
        ...group,
        payload: {
          ...group.payload,
          parentGroup:
            parentId == null || parentId === ''
              ? ''
              : groupNames.get(String(parentId)) ?? String(parentId)
        }
      }
    })
  }

  if (module === 'gl' && glTransactionResources[form.id]) {
    return getGLTransactions(glTransactionResources[form.id])
  }

  if (module === 'production') {
    const products = await getProductions()
    if (form.id === 'production-output-product') return products
    if (form.id === 'production-entry') {
      const entries = await Promise.all(
        products.map(async (product) =>
          (await getProductionEntries(product.id)).map((entry) => ({
            ...entry,
            productionProduct: product.output_product_name
          }))
        )
      )
      return entries.flat()
    }
    throw new Error(`Viewing is not configured for ${form.title}.`)
  }

  if (module === 'create organization') return getProfiles()

  const targetModule = form.targetModule ?? module
  const resource = form.targetResource ?? getModuleFormResource(targetModule, form.title)
  if (!resource) throw new Error(`Viewing is not configured for ${form.title}.`)
  return getModuleFormRecords(targetModule, resource)
}

const toRecord = (value: unknown): ViewRecord => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const record = value as ViewRecord
  const payload = record.payload
  return payload && typeof payload === 'object' && !Array.isArray(payload)
    ? { ...record, ...(payload as ViewRecord) }
    : record
}

const fieldValue = (record: ViewRecord, field: string) => {
  if (field === 'bankPassbookId' && record.bank_passbook_id !== undefined) {
    return record.bank_passbook_id
  }
  if (field === 'bankPassbookId' && record.bank_name !== undefined) {
    return record.bank_name
  }
  if (field === 'employeeCode' && record.employee_display_code !== undefined) {
    return record.employee_display_code
  }
  const fieldAliases: Record<string, string> = {
    otherPaidHolidays: 'other_paid_days',
    costItem1: 'cost_item_1',
    location: 'location_office'
  }
  const snakeCase = fieldAliases[field] ?? toSnakeCase(field)
  return record[field] ?? record[snakeCase]
}

const displayValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const fieldLabel = (field: string) =>
  field.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (letter) => letter.toUpperCase())

const worksheetNameFor = (title: string) =>
  title.replace(/[\\/?*[\]:]/g, '-').slice(0, 31).trim()

const cellToString = (value: unknown) =>
  value instanceof Date
    ? value.toISOString().slice(0, 10)
    : value === null || value === undefined
      ? ''
      : String(value).trim()

const numberFrom = (row: ImportRow, field: string) => {
  const value = row[field]?.trim() ?? ''
  if (!value) return 0
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(`${field} must be a valid number.`)
  return number
}

const requiredNumber = (row: ImportRow, field: string) => {
  if (!row[field]?.trim()) throw new Error(`${field} is required.`)
  return numberFrom(row, field)
}

const optionalPositiveId = (row: ImportRow, field: string) => {
  const value = row[field]?.trim() ?? ''
  if (!value) return undefined
  const id = Number(value)
  if (!Number.isInteger(id) || id < 1) {
    throw new Error(`${field} must be a positive whole number.`)
  }
  return id
}

const employeeAddress = (row: ImportRow) =>
  [
    row.streetNumber,
    row.streetName,
    row.city,
    row.state,
    row.country,
    row.zipCode
  ]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .join(', ')

const jsonObjectArray = (row: ImportRow, field: string) => {
  let value: unknown
  try {
    value = JSON.parse(row[field] || '[]')
  } catch {
    throw new Error(`${field} must contain a valid JSON array.`)
  }
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== 'object' || item === null || Array.isArray(item))
  ) {
    throw new Error(`${field} must contain a JSON array of objects.`)
  }
  return value as Record<string, unknown>[]
}

const travellingAdvanceDetails = (row: ImportRow) => {
  for (const field of [
    'employee_code',
    'employee_name',
    'from_date',
    'to_date',
    'place_to_be_visited',
    'purpose_of_visit'
  ]) {
    if (!row[field]?.trim()) throw new Error(`${field} is required.`)
  }

  const budgetItems = jsonObjectArray(row, 'budget_items').map((item) => {
    if (
      Object.keys(item).length !== 2 ||
      !Object.hasOwn(item, 'type_of_budget') ||
      !Object.hasOwn(item, 'amount') ||
      typeof item.type_of_budget !== 'string' ||
      !item.type_of_budget.trim() ||
      typeof item.amount === 'boolean' ||
      !Number.isFinite(Number(item.amount)) ||
      Number(item.amount) < 0
    ) {
      throw new Error('Each budget item needs a type and non-negative amount.')
    }
    return {
      type_of_budget: item.type_of_budget.trim(),
      amount: Number(item.amount)
    }
  })

  if (!budgetItems.length) throw new Error('At least one budget item is required.')

  const otherExpenseAmount = numberFrom(row, 'other_expense_amount')
  if (otherExpenseAmount < 0) {
    throw new Error('other_expense_amount must be a non-negative number.')
  }

  const totalAdvance = Math.round(
    (budgetItems.reduce((sum, item) => sum + item.amount, 0) +
      otherExpenseAmount +
      Number.EPSILON) *
      100
  ) / 100

  return {
    budget_items: budgetItems,
    other_expense_amount: otherExpenseAmount,
    total_advance: totalAdvance,
    total_advance_words:
      totalAdvance === 0 ? 'Zero Rupees Only' : rupeesInWords(totalAdvance)
  }
}

const toSnakeCase = (value: string) =>
  value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)

const rupeesInWords = (value: number) => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const belowThousand = (number: number) => {
    let result = ''
    if (number >= 100) {
      result += `${ones[Math.floor(number / 100)]} Hundred `
      number %= 100
    }
    if (number >= 20) {
      result += `${tens[Math.floor(number / 10)]} `
      number %= 10
    }
    if (number > 0) result += `${ones[number]} `
    return result.trim()
  }
  const whole = Math.floor(value)
  let remainder = whole
  const parts: string[] = []
  for (const [unit, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [1, '']] as const) {
    if (remainder >= unit) {
      const count = Math.floor(remainder / unit)
      parts.push(`${belowThousand(count)}${name ? ` ${name}` : ''}`)
      remainder %= unit
    }
  }
  const paise = Math.round((value - whole) * 100)
  return `${parts.join(' ') || 'Zero'} Rupees${paise ? ` and ${belowThousand(paise)} Paise` : ''} Only`
}

/**
 * Pre-validates the validations already present in the Excel import
 * handlers before any row is submitted.
 */
const validateImportRow = async (
  module: ModuleId,
  form: TemplateForm,
  row: ImportRow
) => {
  if (module === 'gl' && form.id === 'cost-element') {
    if (!row.name?.trim()) {
      throw new Error('Cost Element name is required.')
    }
    return
  }

  if (module === 'ar' && form.id === 'invoice') {
    const items = jsonObjectArray(row, 'items')
    if (!items.length) throw new Error('items must contain at least one item.')
    return
  }

  if (module === 'gl' && form.id === 'cheque-range') {
    if (row.chequeImage?.trim()) {
      throw new Error(
        'Cheque images cannot be imported from an Excel cell. Leave chequeImage blank and upload it from the Check Book form.'
      )
    }
  }

  if (module === 'hr') {
    if (form.id === 'candidate-enquiry') {
      if (row.attachDocuments || row.employerDocuments || row.previousEmployerDocuments) {
        throw new Error(
          'Candidate document attachments cannot be embedded in Excel. Import the row without document values, then add files from the Candidate Enquiry form.'
        )
      }
      return
    }

    if (form.id === 'attendance') {
      if (!row.employeeCode?.trim()) throw new Error('Employee Code is required.')
      if (!row.employeeName?.trim()) throw new Error('Employee Name is required.')
      if (!row.attendanceMonth?.trim()) throw new Error('Attendance Month is required.')

      const monthMatch = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(row.attendanceMonth.trim())
      if (!monthMatch) {
        throw new Error('Attendance Month must use YYYY-MM or YYYY-MM-DD format.')
      }
      const [, yearText, monthText, dayText] = monthMatch
      const year = Number(yearText)
      const month = Number(monthText)
      const day = dayText ? Number(dayText) : 1
      if (
        year < 1 ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > new Date(year, month, 0).getDate()
      ) {
        throw new Error('Attendance Month must be a valid calendar date.')
      }

      for (const field of ['cl', 'el', 'pl', 'lop', 'otherPaidHolidays']) {
        const value = numberFrom(row, field)
        if (value < 0 || value > 31 || Number(value.toFixed(2)) !== value) {
          throw new Error(`${fieldLabel(field)} must be between 0 and 31 with up to 2 decimals.`)
        }
      }
      for (const field of ['nh', 'sundays', 'netPresentDays']) {
        const rawValue = row[field]?.trim()
        if (!rawValue) continue
        const value = numberFrom(row, field)
        if (value < 0 || value > 31 || Number(value.toFixed(2)) !== value) {
          throw new Error(`${fieldLabel(field)} must be between 0 and 31 with up to 2 decimals.`)
        }
      }
      return
    }

    if (form.id === 'salary') {
      if (!row.employeeCode?.trim()) throw new Error('Employee Code is required.')
      if (!row.employeeName?.trim()) throw new Error('Employee Name is required.')
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month?.trim() ?? '')) {
        throw new Error('Month must use YYYY-MM format.')
      }
      for (const field of Object.keys(row)) {
        if (row[field]?.trim() && /ctc|increment|basic|allowance|arrears|gross|epf|esi|tds|deduction|advance|loan|salary|bonus/i.test(field)) {
          const amount = numberFrom(row, field)
          if (amount < 0) throw new Error(`${fieldLabel(field)} cannot be negative.`)
        }
      }
      return
    }

    if (form.id === 'company-holidays') {
      if (!row.holidayName?.trim()) throw new Error('Holiday Name is required.')
      if (!row.holidayDate?.trim()) throw new Error('Holiday Date is required.')
      if (Number.isNaN(Date.parse(row.holidayDate))) {
        throw new Error('Holiday Date must be a valid date.')
      }
      return
    }

    if (form.id === 'designations') {
      if (!row.designationCode?.trim()) throw new Error('Designation Code is required.')
      if (!row.designation?.trim()) throw new Error('Designation is required.')
      return
    }

    const formType = hrFormTypes[form.id]
    if (!formType) throw new Error(`Import is not configured for ${form.title}.`)

    if (form.id === 'travelling-advance') {
      travellingAdvanceDetails(row)
    }
    if (form.id === 'employees' && !employeeAddress(row)) {
      throw new Error('address is required.')
    }
    return
  }

  if (module === 'purchase') {
    if (!purchaseFormTypes[form.id]) {
      throw new Error(`Import is not configured for ${form.title}.`)
    }
    return
  }

  if (module === 'bank') {
    if (form.targetResource && form.targetModule) return

    const resource = bankResources[form.id]
    if (!resource) throw new Error(`Import is not configured for ${form.title}.`)

    const isTransaction = resource === 'receipts' || resource === 'payments'

    if (isTransaction) {
      const bankReference = row.bankPassbook ?? row.bankPassbookId ?? ''
      if (!bankReference) throw new Error('Bank passbook is required.')

      const passbooks = await getBankRecords('passbooks')
      const passbook = passbooks.find(
        (record) =>
          String(record.id) === bankReference ||
          String(record.bank_name ?? '') === bankReference
      )

      if (!passbook) {
        throw new Error(`Bank passbook "${bankReference}" was not found.`)
      }

      if (resource === 'receipts') {
        requiredNumber(row, 'creditAmount')
      } else {
        requiredNumber(row, 'debitAmount')
      }
    }

    for (const [key, value] of Object.entries(row)) {
      if (value && /amount|balance/i.test(key)) {
        numberFrom(row, key)
      }
    }
    return
  }

  if (module === 'production' && form.id === 'production-entry') {
    const products = await getProductions()
    const product = products.find(
      (record) => record.output_product_name === row.productionProduct
    )

    if (!product) {
      throw new Error(`Output product "${row.productionProduct}" was not found.`)
    }

    requiredNumber(row, 'shiftA')
    requiredNumber(row, 'shiftB')
    requiredNumber(row, 'shiftC')

    for (let index = 0; index < 3; index += 1) {
      const quantity = numberFrom(row, `inputItem${index + 1}QtyConsumed`)
      if (quantity > 0 && !product.input_items[index]?.input_item_name) {
        throw new Error(
          `The selected output product has no input item ${index + 1} to consume.`
        )
      }
    }
    return
  }

  if (module === 'production' && form.id === 'production-output-product') {
    if (!row.outputProductName?.trim()) {
      throw new Error('outputProductName is required.')
    }
    return
  }

  if (module === 'inventory') {
    if (form.id === 'gate-entry' && row.scanCopy?.trim()) {
      throw new Error(
        'Scan copies cannot be imported from Excel. Leave scanCopy blank and add the file from the Gate Entry form.'
      )
    }
    if (form.headers.includes('items')) {
      const items = jsonObjectArray(row, 'items')
      if (!items.length) throw new Error('items must contain at least one item row.')
      if (
        items.some(
          (item) =>
            !String(item.item ?? '').trim() ||
            !Number.isFinite(Number(item.quantity)) ||
            Number(item.quantity) < 0
        )
      ) {
        throw new Error('Each item row needs an item and a non-negative quantity.')
      }
    }
    if (form.id === 'stock-item' && row.bom?.trim()) {
      try {
        const bom = JSON.parse(row.bom)
        if (!bom || typeof bom !== 'object' || Array.isArray(bom)) {
          throw new Error()
        }
      } catch {
        throw new Error('bom must contain a valid JSON object.')
      }
    }
  }

  if (module === 'create organization') return

  if (module === 'gl' && glTransactionResources[form.id]) {
    if (form.id === 'contra-entry') {
      const debit = requiredNumber(row, 'debitAmount')
      const credit = requiredNumber(row, 'creditAmount')

      if (
        !row.bankCashAccount1 ||
        !row.bankCashAccount2 ||
        row.bankCashAccount1 === row.bankCashAccount2 ||
        debit !== credit
      ) {
        throw new Error('Select different accounts and equal debit/credit amounts.')
      }
      return
    }

    if (form.id === 'journal') {
      const items = jsonObjectArray(row, 'items').map((item) => ({
        gl_account: String(item.gl_account ?? ''),
        debit_amount: Number(item.debit_amount ?? 0),
        credit_amount: Number(item.credit_amount ?? 0)
      }))

      const debit = items.reduce((sum, item) => sum + item.debit_amount, 0)
      const credit = items.reduce((sum, item) => sum + item.credit_amount, 0)

      if (
        items.length < 2 ||
        items.some(
          (item) =>
            !Number.isFinite(item.debit_amount) ||
            !Number.isFinite(item.credit_amount) ||
            item.debit_amount < 0 ||
            item.credit_amount < 0
        ) ||
        debit <= 0 ||
        debit !== credit
      ) {
        throw new Error('Journal lines need a positive, balanced debit and credit total.')
      }
      return
    }

    if (form.id === 'credit-note' || form.id === 'debit-note') {
      const inventoryRelated = ['true', 'yes', '1'].includes(
        (row.inventoryRelated ?? '').toLowerCase()
      )
      const items = inventoryRelated ? jsonObjectArray(row, 'items') : []
      const accounts = inventoryRelated ? [] : jsonObjectArray(row, 'accounts')
      const total = [...items, ...accounts].reduce(
        (sum, item) =>
          sum + Number(
            item.total_amount ?? (Number(item.amount ?? 0) + Number(item.gst ?? 0))
          ),
        0
      )

      if (!Number.isFinite(total) || total <= 0) {
        throw new Error('The note needs detail lines with a total greater than zero.')
      }
      return
    }
  }

  const targetModule = form.targetModule ?? module
  const resource = form.targetResource ?? getModuleFormResource(targetModule, form.title)
  if (!resource) throw new Error(`Import is not configured for ${form.title}.`)
}

const prepareBankRow = async (
  form: TemplateForm,
  row: ImportRow
): Promise<BulkUploadRow> => {
  if (form.targetResource && form.targetModule) {
    return {
      operation: 'module-form',
      module: form.targetModule,
      resource: form.targetResource,
      payload: row
    }
  }

  const resource = bankResources[form.id]
  if (!resource) throw new Error(`Import is not configured for ${form.title}.`)
  const isTransaction = resource === 'receipts' || resource === 'payments'
  const bankReference = row.bankPassbook ?? row.bankPassbookId ?? ''
  let bankName = bankReference
  let passbookId: number | undefined

  if (isTransaction && bankReference) {
    const passbooks = await getBankRecords('passbooks')
    const passbook = passbooks.find(
      (record) =>
        String(record.id) === bankReference ||
        String(record.bank_name ?? '') === bankReference
    )
    if (!passbook) throw new Error(`Bank passbook "${bankReference}" was not found.`)
    bankName = String(passbook.bank_name ?? '')
    passbookId = Number(passbook.id)
  }

  const keyMap: Record<string, string> = {
    bankPassbook: 'bank_name',
    bankPassbookId: 'bank_name',
    date: 'bank_date',
    bankDate: 'bank_date',
    transactionDate: 'transaction_date',
    referenceNumber: 'reference_number',
    debitAmount: 'debit_amount',
    creditAmount: 'credit_amount',
    balance: 'balance_amount',
    reconciled: 'is_reconciled',
    voucherDate: 'voucher_date',
    voucherNumber: 'voucher_number',
    glAccount: 'gl_account',
    receiptVoucherDate: 'receipt_voucher_date',
    paymentVoucherDate: 'payment_voucher_date',
    totalBankAmount: 'total_bank_amount',
    totalDebitAmount: 'total_debit_amount',
    totalCreditAmount: 'total_credit_amount',
    closingBalanceBankBook: 'closing_balance_bank_book',
    unreconciledFromBank: 'unreconciled_transaction_from_bank',
    unreconciledFromBankBook: 'unreconciled_transaction_from_bank_book',
    closingBalanceBank: 'closing_balance_bank'
  }
  const excluded = new Set([
    'payerGLAccount',
    'recipientGLAccount',
    'billReference',
    ...(resource === 'receipts' ? ['creditAmount'] : []),
    ...(resource === 'payments' ? ['debitAmount'] : [])
  ])
  const payload: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(row)) {
    if (!value || excluded.has(key)) continue
    const apiKey = keyMap[key] ?? toSnakeCase(key)
    if (key === 'bankPassbook' || key === 'bankPassbookId') {
      payload.bank_name = bankName
      if (passbookId !== undefined) payload.bank_passbook_id = passbookId
    } else if (key === 'reconciled') {
      payload[apiKey] = ['true', 'yes', '1'].includes(value.toLowerCase())
    } else if (/amount|balance/.test(apiKey)) {
      payload[apiKey] = numberFrom(row, key)
    } else {
      payload[apiKey] = value
    }
  }

  if (!isTransaction) {
    return { operation: 'bank-record', resource, payload }
  }

  const isReceipt = resource === 'receipts'
  const customerId = optionalPositiveId(
    row,
    isReceipt ? 'payerCustomerId' : 'recipientCustomerId'
  )
  const employeeId = optionalPositiveId(
    row,
    isReceipt ? 'payerEmployeeId' : 'recipientEmployeeId'
  )
  if (customerId !== undefined && employeeId !== undefined) {
    throw new Error('Choose either a customer ID or an employee ID, not both.')
  }
  const linePayload = isReceipt
    ? {
        payer_gl_account: row.payerGLAccount,
        ...(customerId !== undefined
          ? { payer_customer_id: customerId }
          : {}),
        ...(employeeId !== undefined
          ? { payer_employee_id: employeeId }
          : {}),
        bill_reference: row.billReference || null,
        credit_amount: requiredNumber(row, 'creditAmount')
      }
    : {
        recipient_gl_account: row.recipientGLAccount,
        ...(customerId !== undefined
          ? { recipient_customer_id: customerId }
          : {}),
        ...(employeeId !== undefined
          ? { recipient_employee_id: employeeId }
          : {}),
        bill_reference: row.billReference || null,
        debit_amount: requiredNumber(row, 'debitAmount')
      }
  return {
    operation: 'bank-transaction',
    resource,
    payload,
    line_payload: linePayload
  }
}

const prepareRow = async (
  module: ModuleId,
  form: TemplateForm,
  row: ImportRow
): Promise<BulkUploadRow> => {
  if (module === 'gl' && form.id === 'cheque-range') {
    if (row.chequeImage?.trim()) {
      throw new Error(
        'Cheque images cannot be imported from an Excel cell. Leave chequeImage blank and upload it from the Check Book form.'
      )
    }
  }

  if (module === 'hr') {
    if (form.id === 'candidate-enquiry') {
      if (row.attachDocuments || row.employerDocuments || row.previousEmployerDocuments) {
        throw new Error(
          'Candidate document attachments cannot be embedded in Excel. Import the row without document values, then add files from the Candidate Enquiry form.'
        )
      }
      return {
        operation: 'candidate-enquiry',
        payload: normalizeUserEnquiryPayload(row)
      }
    }
    if (form.id === 'attendance') {
      const monthValue = row.attendanceMonth.trim()
      const attendanceMonth = monthValue.length === 7
        ? `${monthValue}-01`
        : `${monthValue.slice(0, 7)}-01`
      const optionalNumber = (field: string) =>
        row[field]?.trim() ? numberFrom(row, field) : undefined
      const payload: Record<string, unknown> = {
        employee_code: row.employeeCode.trim(),
        employee_name: row.employeeName.trim(),
        attendance_month: attendanceMonth,
        cl: numberFrom(row, 'cl'),
        el: numberFrom(row, 'el'),
        pl: numberFrom(row, 'pl'),
        lop: numberFrom(row, 'lop'),
        other_paid_days: numberFrom(row, 'otherPaidHolidays'),
        cost_item: row.costItem.trim() || null,
        cost_item_1: row.costItem1.trim() || null
      }
      for (const [source, target] of [
        ['nh', 'nh'],
        ['sundays', 'sundays'],
        ['netPresentDays', 'net_present_days']
      ]) {
        const value = optionalNumber(source)
        if (value !== undefined) payload[target] = value
      }
      return { operation: 'attendance', payload }
    }
    if (form.id === 'company-holidays') {
      return { operation: 'company-holiday', payload: row }
    }
    if (form.id === 'designations') {
      return { operation: 'designation', payload: row }
    }
    if (form.id === 'salary') {
      return { operation: 'salary-details', payload: row }
    }
    const formType = hrFormTypes[form.id]
    if (!formType) throw new Error(`Import is not configured for ${form.title}.`)
    const payload: Record<string, unknown> = { ...row }
    if (form.id === 'employees') {
      payload.address = employeeAddress(row)
      for (const field of [
        'streetNumber',
        'streetName',
        'city',
        'state',
        'country',
        'zipCode'
      ]) {
        delete payload[field]
      }
    } else if (form.id === 'travelling-advance') {
      Object.assign(payload, travellingAdvanceDetails(row))
    }
    return { operation: 'hr-form', resource: formType, payload }
  }

  if (module === 'purchase') {
    const formType = purchaseFormTypes[form.id]
    if (!formType) throw new Error(`Import is not configured for ${form.title}.`)
    return { operation: 'purchase-form', resource: formType, payload: row }
  }

  if (module === 'ar' && form.id === 'invoice') {
    const items = jsonObjectArray(row, 'items')
    if (!items.length) throw new Error('items must contain at least one item.')
    return {
      operation: 'module-form',
      module: 'ar',
      resource: 'invoices',
      payload: { ...row, items }
    }
  }

  if (module === 'inventory' && form.id === 'goods-issue-for-consumption') {
    const items = jsonObjectArray(row, 'items')
    if (!items.length) throw new Error('items must contain at least one item.')
    return {
      operation: 'module-form',
      module: 'inventory',
      resource: 'goods-issues',
      payload: {
        indentId: row.indentId ?? '',
        issueDate: row.issueDate ?? '',
        department: row.department ?? '',
        items,
        totalQuantity: row.totalQuantity ?? '',
        createdBy: row.createdBy ?? '',
        approvedBy: row.approvedBy ?? ''
      }
    }
  }

  if (module === 'inventory' && form.id === 'goods-issue-for-sale') {
    const items = jsonObjectArray(row, 'items')
    if (!items.length) throw new Error('items must contain at least one item.')
    return {
      operation: 'module-form',
      module: 'inventory',
      resource: 'goods-issue-sales',
      payload: {
        saleNumber: row.saleNumber ?? '',
        saleOrderDate: row.saleOrderDate ?? '',
        items,
        totalQuantity: row.totalQuantity ?? '',
        createdBy: row.createdBy ?? '',
        approvedBy: row.approvedBy ?? ''
      }
    }
  }

  if (module === 'bank') {
    return prepareBankRow(form, row)
  }

  if (module === 'create organization') {
    return {
      operation: 'create-organization',
      payload: Object.fromEntries(
        Object.entries(row).map(([key, value]) => [toSnakeCase(key), value || null])
      )
    }
  }

  if (module === 'production' && form.id === 'production-output-product') {
    const inputItems = ['inputItem1', 'inputItem2', 'inputItem3']
      .map((key) => row[key]?.trim())
      .filter((name): name is string => Boolean(name))
      .map((input_item_name) => ({ input_item_name }))
    return {
      operation: 'production-product',
      payload: {
        output_product_name: row.outputProductName,
        uom: row.uom || null,
        hsn: row.hsn || null,
        cost_element: row.costElement || null,
        input_items: inputItems
      }
    }
  }

  if (module === 'production' && form.id === 'production-entry') {
    const product = (await getProductions()).find(
      (record) => record.output_product_name === row.productionProduct
    )
    if (!product) throw new Error(`Output product "${row.productionProduct}" was not found.`)
    const consumption = [0, 1, 2]
      .map((index) => ({
        input_item_name: product.input_items[index]?.input_item_name,
        qty_consumed: numberFrom(row, `inputItem${index + 1}QtyConsumed`)
      }))
      .filter(
        (item): item is { input_item_name: string; qty_consumed: number } =>
          Boolean(item.input_item_name) && item.qty_consumed > 0
      )
    return {
      operation: 'production-entry',
      payload: {
        production_id: product.id,
        production_date: row.productionDate,
        shift_a: requiredNumber(row, 'shiftA'),
        shift_b: requiredNumber(row, 'shiftB'),
        shift_c: requiredNumber(row, 'shiftC'),
        consumption
      }
    }
  }

  if (module === 'gl' && form.id === 'cost-element') {
    return {
      operation: 'gl-cost-element',
      payload: { name: row.name.trim() }
    }
  }

  if (module === 'gl' && glTransactionResources[form.id]) {
    const resource = glTransactionResources[form.id]
    if (form.id === 'contra-entry') {
      const debit = requiredNumber(row, 'debitAmount')
      const credit = requiredNumber(row, 'creditAmount')
      if (!row.bankCashAccount1 || !row.bankCashAccount2 ||
        row.bankCashAccount1 === row.bankCashAccount2 || debit !== credit) {
        throw new Error('Select different accounts and equal debit/credit amounts.')
      }
      return {
        operation: 'gl-transaction',
        resource,
        payload: {
          bank_cash_account_1: row.bankCashAccount1,
          bank_cash_account_2: row.bankCashAccount2,
          debit_amount: debit,
          credit_amount: credit,
          total: debit
        }
      }
    }
    if (form.id === 'journal') {
      const items = jsonObjectArray(row, 'items').map((item) => ({
        gl_account: String(item.gl_account ?? ''),
        debit_amount: Number(item.debit_amount ?? 0),
        credit_amount: Number(item.credit_amount ?? 0),
        cost_element: item.cost_element ? String(item.cost_element) : null
      }))
      const debit = items.reduce((sum, item) => sum + item.debit_amount, 0)
      const credit = items.reduce((sum, item) => sum + item.credit_amount, 0)
      if (items.length < 2 || debit <= 0 || debit !== credit) {
        throw new Error('Journal lines need a positive, balanced debit and credit total.')
      }
      return {
        operation: 'gl-transaction',
        resource,
        payload: { date: row.date, total: debit, items }
      }
    }

    const creditNote = form.id === 'credit-note'
    const inventoryRelated = ['true', 'yes', '1'].includes((row.inventoryRelated ?? '').toLowerCase())
    const items = inventoryRelated ? jsonObjectArray(row, 'items') : []
    const accounts = inventoryRelated ? [] : jsonObjectArray(row, 'accounts')
    const total = [...items, ...accounts].reduce(
      (sum, item) => sum + Number(
        item.total_amount ?? (Number(item.amount ?? 0) + Number(item.gst ?? 0))
      ),
      0
    )
    if (!Number.isFinite(total) || total <= 0) {
      throw new Error('The note needs detail lines with a total greater than zero.')
    }
    return {
      operation: 'gl-transaction',
      resource,
      payload: {
        [creditNote ? 'credit_note_number' : 'debit_note_number']:
          row[creditNote ? 'creditNoteNumber' : 'debitNoteNumber'],
        date: row.date,
        party_name: row.partyName,
        inventory_related: inventoryRelated,
        total,
        rupees_in_words: rupeesInWords(total),
        items,
        accounts
      }
    }
  }

  const targetModule = form.targetModule ?? module
  const resource = form.targetResource ?? getModuleFormResource(targetModule, form.title)
  if (!resource) throw new Error(`Import is not configured for ${form.title}.`)
  return { operation: 'module-form', module: targetModule, resource, payload: row }
}

const downloadTemplate = (module: ModuleId, form: TemplateForm) => {
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([form.headerLabels ?? form.headers])
  XLSX.utils.book_append_sheet(workbook, worksheet, worksheetNameFor(form.title))
  const content = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([content], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${module}-${form.id}-template.xlsx`
  document.body.appendChild(anchor)
  anchor.click()
  window.setTimeout(() => {
    anchor.remove()
    URL.revokeObjectURL(url)
  }, 1000)
}

const downloadSavedRecords = (
  module: ModuleId,
  form: TemplateForm,
  records: ViewRecord[]
) => {
  const headers = form.headerLabels ?? form.headers
  const rows = records.map((record) =>
    form.headers.map((header) => {
      const value = fieldValue(record, header)
      return value && typeof value === 'object' ? JSON.stringify(value) : value ?? ''
    })
  )
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows])
  XLSX.utils.book_append_sheet(workbook, worksheet, worksheetNameFor(form.title))
  const content = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([content], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${module}-${form.id}-records.xlsx`
  document.body.appendChild(anchor)
  anchor.click()
  window.setTimeout(() => {
    anchor.remove()
    URL.revokeObjectURL(url)
  }, 1000)
}

const TempUploadDownload = ({ module }: Props) => {
  const forms = templateFormCatalogDownload[module]
  const [selectedFormId, setSelectedFormId] = useState(forms[0]?.id ?? '')
  const [activeAction, setActiveAction] = useState<'upload' | 'view' | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [previewRows, setPreviewRows] = useState<ImportRow[]>([])
  const [pendingAttendanceRows, setPendingAttendanceRows] = useState<BulkUploadRow[]>([])
  const [records, setRecords] = useState<ViewRecord[]>([])
  const [isLoadingRecords, setIsLoadingRecords] = useState(false)
  const [viewError, setViewError] = useState('')
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState('')

  const selectedForm = forms.find((form) => form.id === selectedFormId)

  const formSelect = (
    id: string,
    value: string,
    onChange: (value: string) => void
  ) => (
    <select
      id={id}
      className="form-select form-select-sm"
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    >
      {forms.map((form) => (
        <option key={form.id} value={form.id}>{form.title}</option>
      ))}
    </select>
  )

  const importExcel = async () => {
    if (!file || !selectedForm) return
    setError('')
    setResult('')
    setPreviewRows([])
    setPendingAttendanceRows([])
    setIsImporting(true)
    setProgress('')

    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('Excel file must be 10 MB or smaller.')
      }
      if (!/\.(xlsx|xlsm|xls)$/i.test(file.name)) {
        throw new Error('Select an Excel workbook (.xlsx, .xlsm, or .xls).')
      }

      const workbook = XLSX.read(await file.arrayBuffer(), {
        type: 'array',
        cellDates: true
      })
      const sheetName = worksheetNameFor(selectedForm.title)
      const worksheet = workbook.Sheets[sheetName]
      if (!worksheet) throw new Error(`The workbook needs a "${sheetName}" worksheet.`)

      const parsedRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
        header: 1,
        defval: '',
        raw: false,
        dateNF: 'yyyy-mm-dd'
      })
      const headers = parsedRows[0]?.map(cellToString)

      const expectedHeaders = selectedForm.headerLabels ?? selectedForm.headers
      const bankPartyReferenceHeaders = module === 'bank' &&
        selectedForm.id === 'bank-receipt'
        ? ['payerCustomerId', 'payerEmployeeId']
        : module === 'bank' && selectedForm.id === 'bank-payment'
          ? ['recipientCustomerId', 'recipientEmployeeId']
          : []
      const legacyBankExpectedHeaders = expectedHeaders.filter(
        (expectedHeader) => !bankPartyReferenceHeaders.includes(expectedHeader)
      )
      const legacyBankTransactionHeaders =
        bankPartyReferenceHeaders.length > 0 &&
        headers !== undefined &&
        headers.length === legacyBankExpectedHeaders.length &&
        headers.every(
          (header, index) => header === legacyBankExpectedHeaders[index]
        )
      const legacyProductionEntryHeaders = [
        'productionProduct',
        'productionDate',
        'shiftA',
        'shiftB',
        'shiftC',
        'totalQty',
        'inputItemQtyConsumed'
      ]
      const isLegacyProductionEntry =
        module === 'production' &&
        selectedForm.id === 'production-entry' &&
        headers?.length === legacyProductionEntryHeaders.length &&
        headers.every((header, index) => header === legacyProductionEntryHeaders[index])
      if (
        !headers ||
        (!isLegacyProductionEntry &&
          !legacyBankTransactionHeaders &&
          (headers.length !== expectedHeaders.length ||
            headers.some((header, index) => header !== expectedHeaders[index])))
      ) {
        throw new Error('Excel columns must match the selected form template exactly.')
      }

      const importFields = isLegacyProductionEntry
        ? [...legacyProductionEntryHeaders.slice(0, -1), 'inputItem1QtyConsumed']
        : selectedForm.headers
      const dataRows = parsedRows.slice(1)
        .map((cells) => Object.fromEntries(
          importFields.map((header, index) => [header, cellToString(cells[index])])
        ))
        .filter((row) => Object.values(row).some((value) => value !== ''))

      if (!dataRows.length) throw new Error('The worksheet contains no data rows.')
      if (dataRows.length > 500) throw new Error('Upload up to 500 records at a time.')

      // Prepare every row before the server starts its all-or-nothing transaction.
      const failures: string[] = []
      const preparedRows: BulkUploadRow[] = []

      for (let index = 0; index < dataRows.length; index += 1) {
        setProgress(`Validating row ${index + 1} of ${dataRows.length}…`)

        try {
          await validateImportRow(module, selectedForm, dataRows[index])

          preparedRows.push(
            await prepareRow(module, selectedForm, dataRows[index])
          )
        } catch (rowError) {
          failures.push(
            `Row ${index + 2}: ${
              rowError instanceof Error ? rowError.message : 'Validation failed.'
            }`
          )
        }
      }

      // If any row is invalid, stop the import. Nothing is saved.
      if (failures.length > 0) {
        setProgress('')
        setError(
          `Excel validation failed. No records were saved.\n${failures.join('\n')}`
        )
        return
      }

      if (module === 'hr' && selectedForm.id === 'attendance') {
        setPreviewRows(dataRows)
        setPendingAttendanceRows(preparedRows)
        setProgress('')
        setResult(
          `Validated ${preparedRows.length} attendance row(s). Review the preview before saving.`
        )
        return
      }

      setProgress(`Saving ${preparedRows.length} rows atomically…`)
      const uploadResult = await submitBulkUpload(preparedRows)
      setProgress('')
      setResult(`Successfully imported ${uploadResult.count} rows.`)
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : 'Unable to import this Excel file.'
      )
      setProgress('')
    } finally {
      setIsImporting(false)
    }
  }

  const saveAttendancePreview = async () => {
    if (!pendingAttendanceRows.length) return
    setIsImporting(true)
    setError('')
    setResult('')
    setProgress(`Saving ${pendingAttendanceRows.length} rows atomically…`)
    try {
      const uploadResult = await submitBulkUpload(pendingAttendanceRows)
      setProgress('')
      setResult(`Successfully imported ${uploadResult.count} attendance rows.`)
      setPreviewRows([])
      setPendingAttendanceRows([])
      setFile(null)
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : 'Unable to save the Attendance workbook.'
      )
      setProgress('')
    } finally {
      setIsImporting(false)
    }
  }

  const showRecords = async () => {
    if (!selectedForm) return
    setActiveAction('view')
    setIsLoadingRecords(true)
    setViewError('')
    setRecords([])
    try {
      setRecords((await viewRecords(module, selectedForm)).map(toRecord))
    } catch (loadError) {
      setViewError(
        loadError instanceof Error
          ? loadError.message
          : `Unable to load ${selectedForm.title} records.`
      )
    } finally {
      setIsLoadingRecords(false)
    }
  }

  const selectForm = (value: string) => {
    setSelectedFormId(value)
    setActiveAction(null)
    setFile(null)
    setPreviewRows([])
    setPendingAttendanceRows([])
    setRecords([])
    setError('')
    setResult('')
    setViewError('')
  }

  return (
    <ModulePageFrame module={module} page={templateModuleNames[module]}>
      {forms.length > 0 ? (
        <div className="rounded border p-2">
          <label className="form-label small mb-1" htmlFor="template-form">Choose a form</label>
          {formSelect('template-form', selectedFormId, selectForm)}
          <div className="d-flex flex-wrap gap-2 mt-2" role="group" aria-label="Form actions">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              disabled={!selectedForm}
              onClick={() => selectedForm && downloadTemplate(module, selectedForm)}
            >
              Download
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeAction === 'upload' ? 'btn-primary' : 'btn-outline-primary'}`}
              disabled={!selectedForm}
              aria-pressed={activeAction === 'upload'}
              onClick={() => {
                setActiveAction('upload')
                setPreviewRows([])
                setPendingAttendanceRows([])
                setError('')
                setResult('')
              }}
            >
              Upload
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeAction === 'view' ? 'btn-primary' : 'btn-outline-primary'}`}
              disabled={!selectedForm || isLoadingRecords}
              aria-pressed={activeAction === 'view'}
              onClick={() => void showRecords()}
            >
              {isLoadingRecords ? 'Loading…' : 'View'}
            </button>
          </div>

          {activeAction === 'upload' && selectedForm && (
            <section className="mt-3" aria-labelledby="upload-excel-title">
              <h2 id="upload-excel-title" className="h6 mb-2">Upload Excel</h2>
              <p className="form-text small mb-2">
                Choose the matching Excel template. Each row is submitted to {selectedForm.title}.
              </p>
              <label className="form-label small mb-1" htmlFor="template-excel-file">Excel file</label>
              <input
                id="template-excel-file"
                className="form-control form-control-sm"
                key={selectedFormId}
                type="file"
                accept=".xlsx,.xlsm,.xls"
                onChange={(event) => {
                  setFile(event.currentTarget.files?.[0] ?? null)
                  setPreviewRows([])
                  setPendingAttendanceRows([])
                  setError('')
                  setResult('')
                }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm mt-2"
                disabled={!file || isImporting}
                onClick={() => void importExcel()}
              >
                {isImporting
                  ? 'Validating…'
                  : module === 'hr' && selectedForm.id === 'attendance'
                    ? 'Validate & Preview'
                    : 'Import Excel'}
              </button>
              {module === 'hr' && selectedForm.id === 'attendance' && previewRows.length > 0 && (
                <section className="mt-3" aria-labelledby="attendance-import-preview-title">
                  <h3 id="attendance-import-preview-title" className="h6">
                    Attendance Import Preview
                  </h3>
                  <div className="table-responsive">
                    <table className="table table-sm table-striped table-bordered align-middle">
                      <thead>
                        <tr>
                          {(selectedForm.headerLabels ?? selectedForm.headers).map((header) => (
                            <th key={header} scope="col">{header}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, index) => (
                          <tr key={index}>
                            {selectedForm.headers.map((header) => (
                              <td key={header}>{displayValue(row[header])}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={isImporting || pendingAttendanceRows.length === 0}
                    onClick={() => void saveAttendancePreview()}
                  >
                    {isImporting ? 'Saving…' : 'Save Attendance Records'}
                  </button>
                </section>
              )}
            </section>
          )}

          {activeAction === 'view' && selectedForm && (
            <section className="mt-3" aria-labelledby="view-records-title">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h2 id="view-records-title" className="h6 mb-0">{selectedForm.title} Records</h2>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    disabled={isLoadingRecords || records.length === 0}
                    onClick={() => downloadSavedRecords(module, selectedForm, records)}
                  >
                    Download Saved Records
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={isLoadingRecords}
                    onClick={() => void showRecords()}
                  >
                    Refresh
                  </button>
                </div>
              </div>
              {isLoadingRecords ? (
                <p className="small text-muted mb-0" role="status">Loading records…</p>
              ) : viewError ? (
                <div className="alert alert-danger py-2 small mb-0" role="alert">{viewError}</div>
              ) : records.length === 0 ? (
                <p className="small text-muted mb-0">No records found.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm table-striped table-bordered align-middle mb-0">
                    <thead>
                      <tr>
                        <th scope="col">ID</th>
                        {selectedForm.headers.map((header, index) => (
                          <th key={header} scope="col">
                            {selectedForm.headerLabels?.[index] ?? fieldLabel(header)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((record, index) => (
                        <tr key={String(record.id ?? index)}>
                          <td>{displayValue(record.id)}</td>
                          {selectedForm.headers.map((header) => (
                            <td key={header}>{displayValue(fieldValue(record, header))}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        <p className="text-muted">No form templates are configured for this module yet.</p>
      )}

      {error && (
        <div
          className="alert alert-danger mt-3"
          role="alert"
          style={{ whiteSpace: 'pre-line' }}
        >
          {error}
        </div>
      )}
      {result && <div className="alert alert-info mt-3" role="status">{result}</div>}
      {progress && <p className="mt-3" role="status">{progress}</p>}
    </ModulePageFrame>
  )
}

export default TempUploadDownload