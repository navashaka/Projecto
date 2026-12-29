import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { createWorker } from 'tesseract.js'
import {
  createHRFormRecord,
  getHREmployeeByCode,
  getHRFormRecords,
  updateHRFormRecord,
  uploadUserEnquiryFile,
  getUserEnquiries,
  submitUserEnquiry,
  updateUserEnquiry,
  type HRFormRecord,
  type UserEnquiryRecord
} from '../../actions/dbActions'
import {
  createPurchaseRecord,
  deletePurchaseRecord,
  extractQuotationDocument,
  getPurchaseRecords,
  updatePurchaseRecord,
  type PurchaseFormRecord,
  type PurchaseFormType
} from '../purchase/api'
import {
  createModuleFormRecord,
  deleteModuleFormRecord,
  getModuleFormLookups,
  getModuleFormRecords,
  getModuleFormRecord,
  getModuleFormResource,
  updateModuleFormRecord,
  sendProformaToProduction,
  uploadModuleFormFile,
  createDesignation,
  getDesignations,
  createCompanyHoliday,
  getCompanyHolidays,
  updateCompanyHoliday,
  createSalaryDetails,
  getSalaryDetails,
  updateSalaryDetails,
  type CompanyHolidayRecord,
  type DesignationRecord,
  type ModuleFormLookup,
  type ModuleFormRecord,
  type SalaryDetailsRecord
} from '../moduleFormsApi'
import ModulePageFrame from './ModulePageFrame'
import CandidateEnquiryEmail from '../../components/auth/CandidateEnquiryEmail'
import { getProfiles } from '../profile/api'
import type { ModuleId, ModulePageField, ModulePageInitialValues } from '../types'

type ModuleDataPageProps = {
  module: ModuleId
  title: string
  fields: ModulePageField[]
  itemFields?: ModulePageField[]
  secondaryItemFields?: ModulePageField[]
  itemSectionTitle?: string
  itemAddLabel?: string
  secondaryItemSectionTitle?: string
  secondaryItemAddLabel?: string
  onSave?: (values: Record<string, string>) => Promise<unknown>
  onRecordSaved?: (values: Record<string, string>) => void
  embedded?: boolean
  onFieldChange?: (
    fieldName: string,
    value: string,
    formValues?: Record<string, string>
  ) => void
  initialValues?: ModulePageInitialValues
  onCreatePurchaseOrder?: (
    values: ModulePageInitialValues,
    itemIndex?: number
  ) => void
}

const defaultStockGroups = new Set([
  'primary stock group',
  'raw material',
  'finished product',
  'consumables',
  'packing material',
  'trading items',
  'tools & spares'
])

const isDefaultStockGroup = (name: string) =>
  defaultStockGroups.has(name.trim().toLowerCase())

type PageRecord = {
  id: string
  values: Record<string, string>
  data?: Record<string, unknown>
}
const readFormValues = (form: HTMLFormElement): Record<string, string> =>
  Array.from(form.elements).reduce<Record<string, string>>((values, element) => {
    if (
      (element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement) &&
      element.name
    ) {
      values[element.name] = element.value
    }
    return values
  }, {})

const glGroupName = (record: PageRecord) =>
  String(record.data?.groupName ?? record.data?.name ?? record.values.groupName ?? '')
const glGroupParentId = (record: PageRecord) =>
  String(record.data?.parentGroup ?? record.data?.parentGroupId ?? record.data?.parent_group_id ?? record.values.parentGroup ?? '')
const isDefaultGLGroup = (record: PageRecord) => {
  const value = record.data?.isDefault ?? record.data?.is_default
  return value === true || ['yes', 'true', '1'].includes(String(value ?? '').toLowerCase())
}
const isDefaultGLGroupOption = (option: ModuleFormLookup) =>
  option.isDefault === true ||
  ['yes', 'true', '1'].includes(String(option.isDefault ?? '').toLowerCase())
type BudgetRow = {
  type: string
  amount: string
}

type DynamicRow = {
  id: string
  values?: Record<string, string>
  quantity?: string
  rate?: string
  gstrate?: string
  value?: string
  tax?: string
  totalAmount?: string
  description?: string
  hsn?: string
  uom?: string
}

type GoodsIssueIndentItem = {
  id: string
  item: string
  itemDescription: string
  quantity: string
}

const goodsIssueIndentItemsFromPayload = (
  payload: Record<string, unknown>
): GoodsIssueIndentItem[] =>
  Array.isArray(payload.items)
    ? payload.items.flatMap((value, index) => {
        if (typeof value !== 'object' || value === null) return []
        const item = value as Record<string, unknown>
        const name = String(
          item.product ?? item.item ?? item.item_name ?? ''
        ).trim()
        return name
          ? [{
              id: String(index),
              item: name,
              itemDescription: String(
                item.itemDescription ?? item.item_description ?? ''
              ),
              quantity: String(item.quantity ?? '')
            }]
          : []
      })
    : []

type GoodsIssueProformaItem = {
  id: string
  item: string
  description: string
  quantity: string
  rate: string
  amount: string
  gstRate: string
  hsn: string
  uom: string
}

const goodsIssueProformaItemsFromPayload = (
  payload: Record<string, unknown>
): GoodsIssueProformaItem[] =>
  Array.isArray(payload.items)
    ? payload.items.flatMap((value, index) => {
      if (typeof value !== 'object' || value === null) return []
      const item = value as Record<string, unknown>
      const name = String(item.item ?? item.item_name ?? '').trim()
      return name
        ? [{
            id: String(index),
            item: name,
            description: String(item.description ?? ''),
            quantity: String(item.quantity ?? ''),
            rate: String(item.rate ?? ''),
            amount: String(item.amount ?? ''),
            gstRate: String(item.gstrate ?? item.gstRate ?? item.gst_rate ?? ''),
            hsn: String(item.hsn ?? ''),
            uom: String(item.uom ?? '')
          }]
        : []
    })
    : []

type HealthInsuranceMember = {
  id: string
  documentName: string
}
const isFieldVisible = (
  field: ModulePageField,
  values: Record<string, string>,
  fields: ModulePageField[],
  lookupOptions: Record<string, ModuleFormLookup[]>
) =>
  !field.visibleWhen ||
  field.visibleWhen.every((condition) => {
    let value = values[condition.field] ?? ''
    let lookup: string | undefined
    const matchesValue = (candidate: string) =>
      condition.lookupLabel && lookup === 'groups'
        ? condition.values.some(
            (expected) => expected.trim().toLowerCase() === candidate.trim().toLowerCase()
          )
        : condition.values.includes(candidate)
    if (condition.lookupLabel) {
      lookup = fields.find((candidate) => candidate.name === condition.field)?.lookup
      const options = lookup ? lookupOptions[lookup] ?? [] : []
      let option = options.find((item) => String(item.id) === value)
      if (lookup === 'groups' && option) {
        const visited = new Set<string>()
        while (option && !visited.has(String(option.id))) {
          visited.add(String(option.id))
          if (matchesValue(option.label)) return true
          const parentId: number | string | null | undefined = option.parentGroupId
          option = parentId == null
            ? undefined
            : options.find((item) => String(item.id) === String(parentId))
        }
      }
      value = option?.label ?? value
    }
    return condition.values.includes('*')
      ? Boolean(value)
      : matchesValue(value)
  })

const normalizeConditionalValues = (
  fields: ModulePageField[],
  values: Record<string, string>,
  lookupOptions: Record<string, ModuleFormLookup[]>
) => {
  const normalized = { ...values }
  fields.forEach((field) => {
    if (!isFieldVisible(field, normalized, fields, lookupOptions)) normalized[field.name] = ''
  })
  return normalized
}

type GeoKind = 'country' | 'state' | 'pin'
const geoKind = (field: ModulePageField): GeoKind | null => {
  if (field.lookup === 'countries') return 'country'
  if (field.lookup === 'states') return 'state'
  if (field.lookup === 'pincodes') return 'pin'
  const name = field.name.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (name.endsWith('country')) return 'country'
  if (name.endsWith('state')) return 'state'
  if (/(pin|pincode|postalcode|zipcode|zip)$/.test(name)) return 'pin'
  return null
}
const geoPrefix = (field: ModulePageField): string => {
  const name = field.name.toLowerCase().replace(/[^a-z0-9]/g, '')
  return name.replace(/(country|state|pincode|postalcode|zipcode|zip|pin)$/, '')
}

const numberToWords = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) return 'Zero Rupees Only'

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven',
    'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
    'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ]
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty',
    'Seventy', 'Eighty', 'Ninety'
  ]

  const belowThousand = (n: number): string => {
    let result = ''
    if (n >= 100) {
      result += `${ones[Math.floor(n / 100)]} Hundred `
      n %= 100
    }

    if (n >= 20) {
      result += `${tens[Math.floor(n / 10)]} `
      n %= 10
    }

    if (n > 0) result += `${ones[n]} `
    return result.trim()
  }

  const whole = Math.floor(value)
  const parts: string[] = []
  let n = whole

  const groups: [number, string][] = [
    [10000000, 'Crore'],
    [100000, 'Lakh'],
    [1000, 'Thousand'],
    [1, '']
  ]

  for (const [unit, label] of groups) {
    if (n >= unit) {
      const amount = Math.floor(n / unit)
      parts.push(`${belowThousand(amount)}${label ? ` ${label}` : ''}`)
      n %= unit
    }
  }

  const paise = Math.round((value - whole) * 100)
  return `${parts.join(' ')} Rupees${paise ? ` and ${belowThousand(paise)} Paise` : ''} Only`
}

const quotationExtractValues = (text: string): Record<string, string> => {
  const read = (pattern: RegExp) => text.match(pattern)?.[1]?.trim() ?? ''
  return {
    vendorname: read(/vendor(?:\s+name)?\s*[:=-]\s*([^\n]+)/i),
    quotationNumber: read(/quotation(?:\s+(?:number|no\.?))?\s*[:=-]\s*([^\n]+)/i),
    quotationDate: read(/quotation\s+date\s*[:=-]\s*([^\n]+)/i),
    item: read(/(?:product|item)(?:\s+description)?\s*[:=-]\s*([^\n]+)/i),
    description: read(/(?:product|item)\s+description\s*[:=-]\s*([^\n]+)/i),
    quantity: read(/quantity\s*[:=-]\s*([0-9.,]+)/i),
    uom: read(/(?:uom|unit)\s*[:=-]\s*([^\n]+)/i),
    rate: read(/(?:vendor(?:-wise)?\s+)?rate\s*[:=-]\s*([0-9.,]+)/i),
    amount: read(/(?:vendor(?:-wise)?\s+)?amount\s*[:=-]\s*([0-9.,]+)/i),
    gstRate: read(/(?:tax|gst)\s*[:=-]\s*([0-9.,]+)/i)
  }
}

const toSnakeCase = (value: string): string =>
  value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)

const localDateValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

const localTimeValue = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`

const gateExtractValues = (text: string): Record<string, string> => {
  const read = (pattern: RegExp) => text.match(pattern)?.[1]?.trim() ?? ''
  const dateValue = read(/vendor\s+invoice\s+date\s*[:=-]\s*([^\n]+)/i)
  const isoDate = dateValue.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  const dmyDate = dateValue.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/)
  const normalizedDate = isoDate
    ? `${isoDate[1]}-${isoDate[2].padStart(2, '0')}-${isoDate[3].padStart(2, '0')}`
    : dmyDate
      ? `${dmyDate[3]}-${dmyDate[2].padStart(2, '0')}-${dmyDate[1].padStart(2, '0')}`
      : ''
  return {
    vendorName: read(/vendor(?:\s+name)?\s*[:=-]\s*([^\n]+)/i),
    vendorInvoiceNumber: read(/vendor\s+invoice(?:\s+(?:number|no\.?))?\s*[:=-]\s*([^\n]+)/i),
    vendorInvoiceDate: normalizedDate,
    streetNumber: read(/(?:street|street\s+number|area)\s*[:=-]\s*([^\n]+)/i),
    streetName: read(/(?:street\s+name|village|town|district)\s*[:=-]\s*([^\n]+)/i),
    city: read(/city\s*[:=-]\s*([^\n]+)/i),
    state: read(/state\s*[:=-]\s*([^\n]+)/i),
    country: read(/country\s*[:=-]\s*([^\n]+)/i),
    zipCode: read(/(?:zip(?:\s*code)?|pin(?:code)?|pincode)\s*[:=-]\s*([^\n]+)/i),
    transporterName: read(/transporter(?:\s+name)?\s*[:=-]\s*([^\n]+)/i),
    vehicleNumber: read(/vehicle(?:\s+(?:number|no\.?))?\s*[:=-]\s*([^\n]+)/i),
    item: read(/(?:item|product)(?:\s+description)?\s*[:=-]\s*([^\n]+)/i),
    quantity: read(/quantity\s*[:=-]\s*([0-9.,]+)/i),
    rate: read(/rate\s*[:=-]\s*([0-9.,]+)/i)
  }
}

const hrFormTypes: Record<string, string> = {
  'Bank Enquiry': 'bank-enquiry',
  Attendance: 'attendance',
  Employees: 'employees',
  'Company Holidays': 'company-holidays',
  Salary: 'salary',
  'Salary Structure': 'salary',
  Designations: 'designations',
  Payroll: 'payroll',
  Leave: 'leave',
  'On Employment': 'on-employment',
  'Travelling Advance': 'travelling-advance'
}

const salaryDetailsFieldMap = {
  salaryOfferedCtc: 'salary_offered_ctc',
  yearlyIncrement: 'yearly_increment',
  basic: 'basic',
  allowance1: 'allowance1',
  allowance2: 'allowance2',
  allowance3: 'allowance3',
  allowance4: 'allowance4',
  allowance5: 'allowance5',
  allowance6: 'allowance6',
  arrears: 'arrears',
  gross: 'gross',
  epf: 'epf_deduction',
  esiInsurance: 'esi_insurance_deduction',
  tds: 'tds',
  canteenDeductions: 'canteen_deduction',
  advance: 'advance_deduction',
  loanEmi: 'loan_emi',
  totalDeductions: 'total_deductions',
  netSalary: 'net_salary',
  employerEpf: 'epf_employer_share',
  employerEsi: 'esi_employer_share',
  employerInsurance: 'insurance_employer_share',
  transportAllowance: 'transport_allowance',
  canteenAllowance: 'canteen_allowance',
  bonus: 'bonus',
  totalCtc: 'total_ctc'
} as const

const salaryDetailsPayload = (values: Record<string, string>) => {
  const payload: Record<string, string | null> = {
    employee_code: values.employeeCode.trim(),
    effective_date: values.month ? `${values.month}-01` : ''
  }
  Object.entries(salaryDetailsFieldMap).forEach(([formField, apiField]) => {
    const value = values[formField]?.trim()
    payload[apiField] = value || null
  })
  return payload
}

const purchaseFormTypes: Record<string, PurchaseFormType> = {
  'Vendor Registration': 'vendors',
  'Advance Requisition': 'advance-requisitions',
  'Quotation Comparison': 'quotation-comparisons',
  'Purchase Order': 'orders'
}

export const ModuleDataPage = ({
  module,
  title,
  fields,
  itemFields = [],
  secondaryItemFields = [],
  itemSectionTitle = 'Item Details',
  itemAddLabel = '+ Add Item',
  secondaryItemSectionTitle = 'Additional Details',
  secondaryItemAddLabel = '+ Add Details',
  onSave,
  onRecordSaved,
  embedded = false,
  onFieldChange,
  initialValues,
  onCreatePurchaseOrder,
}: ModuleDataPageProps) => {
  const [records, setRecords] = useState<PageRecord[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [sendingProductionId, setSendingProductionId] = useState<string | null>(null)
  const [isLoadingRecords, setIsLoadingRecords] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [termsEditorOpen, setTermsEditorOpen] = useState(false)
  const [termsEditorContent, setTermsEditorContent] = useState('')
  const [lookupOptions, setLookupOptions] = useState<Record<string, ModuleFormLookup[]>>({})
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null)
  const [, setQuotationComparisonRevision] = useState(0)
  const [pendingFormValues, setPendingFormValues] = useState<Record<string, string> | null>(null)
  const [conditionalValues, setConditionalValues] = useState<Record<string, string>>({})
  const [employmentType, setEmploymentType] = useState('')
  const [healthInsuranceMembers, setHealthInsuranceMembers] = useState<HealthInsuranceMember[]>([
    { id: crypto.randomUUID(), documentName: '' }
  ])
  const [inventoryItemRows, setInventoryItemRows] = useState<DynamicRow[]>(() =>
    initialValues?.items.length
      ? initialValues.items.map((values) => ({ id: crypto.randomUUID(), values }))
      : [{ id: crypto.randomUUID() }]
  )
  const [goodsIssueIndentItems, setGoodsIssueIndentItems] = useState<
    GoodsIssueIndentItem[]
  >([])
  const [goodsIssueItemSelections, setGoodsIssueItemSelections] = useState<
    Record<string, string>
  >({})
  const [goodsIssueProformaItems, setGoodsIssueProformaItems] = useState<
    GoodsIssueProformaItem[]
  >([])
  const [goodsIssueSaleItemSelections, setGoodsIssueSaleItemSelections] =
    useState<Record<string, string>>({})
  const [secondaryInventoryItemRows, setSecondaryInventoryItemRows] = useState<DynamicRow[]>([
    { id: crypto.randomUUID() }
  ])
  
  const [, setProformaGrandTotal] = useState(0)
  const [indentItemSelections, setIndentItemSelections] = useState<Record<string, string>>({})
  const [indentReviewValues, setIndentReviewValues] = useState<Record<string, string> | null>(null)
  const [indentSubmissionStarted, setIndentSubmissionStarted] = useState(false)
  const indentConfirmedRef = useRef(false)
  const [legacyHealthInsuranceDetails, setLegacyHealthInsuranceDetails] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const geoRequests = useRef<Record<string, number>>({})
  const customerRequests = useRef<Record<string, number>>({})
  const [sameAsConsignee, setSameAsConsignee] = useState(false)
  const [sameAsBillTo, setSameAsBillTo] = useState(false)
  const [selectedGLMainGroupId, setSelectedGLMainGroupId] = useState('')
  const [selectedGLSubgroupId, setSelectedGLSubgroupId] = useState('')
  const fieldsRef = useRef(fields)
  const itemFieldsRef = useRef(itemFields)
  const secondaryItemFieldsRef = useRef(secondaryItemFields)
  useEffect(() => {
    fieldsRef.current = fields
  }, [fields])
  useEffect(() => {
    itemFieldsRef.current = itemFields
    secondaryItemFieldsRef.current = secondaryItemFields
  }, [itemFields, secondaryItemFields])
  const isTravellingAdvance = module === 'hr' && title === 'Travelling Advance'
  const isCandidateEnquiry = module === 'hr' && title === 'Candidate Enquiry'
  const isOnEmployment = module === 'hr' && title === 'On Employment'
  const isDesignationPage = module === 'hr' && title === 'Employee Hierarchy'
  const isCompanyHolidayPage = module === 'hr' && title === 'Company Holidays'
  const isSalaryStructurePage = module === 'hr' && title === 'Salary Structure'
  const isVendorRegistration = module === 'purchase' && title === 'Vendor Registration'
  const isInventoryDetailForm =
  itemFields.length > 0 &&
  (module === 'inventory' || module === 'purchase' ||
    (module === 'ar' &&
      ['Invoice for Goods', 'Proforma Invoice', 'Quotation'].includes(title)))
  const isInvoiceForGoods = module === 'ar' && title === 'Invoice for Goods'
  const isStockItemPage = module === 'inventory' && title === 'Stock Item'
  const isQuotationComparison =
    module === 'purchase' && title === 'Quotation Comparison'
  const isIndentPage = module === 'inventory' && title === 'Indent'
  const isGoodsIssuePage =
    module === 'inventory' && title === 'Goods Issue (For Consumption)'
  const isGoodsIssueSalePage =
    module === 'inventory' && title === 'Goods Issue (For Sale)'
  const isGateEntryPage = module === 'inventory' && title === 'Gate Entry'
  const isMRNPage = module === 'inventory' && title === 'Material Receipt Note'
  const isDeliveryChallanOutward =
    module === 'inventory' && title === 'Delivery Challan (Outward)'
  const isDeliveryChallanInward =
    module === 'inventory' && title === 'Delivery Challan (Inward)'
  const isProformaInvoice = module === 'ar' && title === 'Proforma Invoice'
  const isArTermsEditorPage =
    module === 'ar' &&
    ['Quotation', 'Proforma Invoice', 'Invoice for Goods'].includes(title)
  const hrFormType = module === 'hr' ? hrFormTypes[title] : undefined
  const purchaseFormType = module === 'purchase' ? purchaseFormTypes[title] : undefined
  const isHRRecordForm = Boolean(hrFormType)
  const isPurchaseRecordForm = Boolean(purchaseFormType)
  const moduleFormResource = getModuleFormResource(module, title)
  const isModuleRecordForm = Boolean(moduleFormResource)
  const isGLGroupPage = module === 'gl' && moduleFormResource === 'groups'
  const canDeleteModuleRecord =
    isModuleRecordForm &&
    moduleFormResource !== 'fixed-assets' &&
    moduleFormResource !== 'tax-applicability'
  const canEditRecords = isHRRecordForm || isCandidateEnquiry || isPurchaseRecordForm || isModuleRecordForm
  const fieldIdPrefix = embedded
    ? `${module}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    : module
  const glGroupRecords = isGLGroupPage ? records : []
  const glGroupRoots = glGroupRecords.filter((group) => {
    const parentId = glGroupParentId(group)
    return !parentId || !glGroupRecords.some((candidate) => candidate.id === parentId)
  })
  const selectedGLSubgroups = selectedGLMainGroupId
    ? glGroupRecords.filter(
        (group) => glGroupParentId(group) === selectedGLMainGroupId
      )
    : []

  const [qualificationRows, setQualificationRows] = useState<DynamicRow[]>([
    { id: crypto.randomUUID() }
  ])

  const [previousEmploymentRows, setPreviousEmploymentRows] = useState<DynamicRow[]>([
    { id: crypto.randomUUID() }
  ])

  const qualificationStart = fields.findIndex(
    (field) => field.section === 'Qualification'
  )

  const currentEmploymentStart = fields.findIndex(
    (field) => field.section === 'Current Employment Details'
  )

  const previousEmploymentStart = fields.findIndex(
    (field) => field.section === 'Previous Employment Details'
  )

  const getSectionFields = (startIndex: number) => {
    if (startIndex === -1) return []

    let endIndex = fields.length

    for (let i = startIndex + 1; i < fields.length; i++) {
      if (fields[i].section) {
        endIndex = i
        break
      }
    }

    return fields.slice(startIndex, endIndex)
  }

  const qualificationFields = getSectionFields(qualificationStart)
  const currentEmploymentFields = getSectionFields(currentEmploymentStart)
  const previousEmploymentFields = getSectionFields(previousEmploymentStart)

  const dynamicFieldIndexes = new Set<number>()
  const currentEmploymentIndexes = new Set<number>()

  if (isCandidateEnquiry && qualificationStart !== -1) {
    qualificationFields.forEach((_, index) => {
      dynamicFieldIndexes.add(qualificationStart + index)
    })
  }

  if (isCandidateEnquiry && currentEmploymentStart !== -1) {
    currentEmploymentFields.forEach((_, index) => {
      currentEmploymentIndexes.add(currentEmploymentStart + index)
    })
  }

  if (isCandidateEnquiry && previousEmploymentStart !== -1) {
    previousEmploymentFields.forEach((_, index) => {
      dynamicFieldIndexes.add(previousEmploymentStart + index)
    })
  }

  const [employeeCode, setEmployeeCode] = useState('')
  const [employeeName, setEmployeeName] = useState('')
  const [designation, setDesignation] = useState('')
  const [department, setDepartment] = useState('')
  const employeeLookupTimerRef = useRef<number | null>(null)
  const employeeLookupRequestRef = useRef(0)
  const [placeToBeVisited, setPlaceToBeVisited] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [purpose, setPurpose] = useState('')
  const [budgets, setBudgets] = useState<BudgetRow[]>([{ type: '', amount: '' }])
  const [otherExpenseType, setOtherExpenseType] = useState('')
  const [otherExpenseAmount, setOtherExpenseAmount] = useState('')
  const [showReview, setShowReview] = useState(false)
  const [lookupMessage, setLookupMessage] = useState('')
  const [submitMessage, setSubmitMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const mapCandidateEnquiryRecord = useCallback((
    item: UserEnquiryRecord,
    index: number
  ): PageRecord => {
    const values: Record<string, string> = {}

    fieldsRef.current.forEach((field) => {
      const backendKey = toSnakeCase(field.name)
      const value = item[backendKey] ?? item[field.name]

      values[field.name] =
        value === null || value === undefined ? '' : String(value)
    })

    const aliases: Record<string, string> = {
      dob: 'date_of_birth',
      email: 'personal_email',
      aadhaarNumber: 'aadhaar',
      panNumber: 'pan',
      passportNumber: 'passport_no',
      emergencyContact1: 'emergency_phone_1',
      emergencyContact2: 'emergency_phone_2',
      motherTongue: 'mother_tongue',
      otherLanguages: 'other_languages_known',
      yearOfPassing: 'year_of_pass',
      attachDocuments: 'highest_qualification_document',
      employmentType: 'employment_type',
      designation: 'current_position',
      currentCTC: 'current_ctc',
      currentResponsibilities: 'role_responsibilities',
      previousEmployer: 'previous_employer_name',
      previousDesignation: 'previous_employer_position',
      previousDepartment: 'previous_employer_department',
      previousCTC: 'previous_employer_ctc',
      previousRelievedOn: 'previous_working_to',
      previousResponsibilities: 'previous_employer_role'
    }

    Object.entries(aliases).forEach(([frontendKey, backendKey]) => {
      const value = item[backendKey]
      if (value !== null && value !== undefined) {
        values[frontendKey] = String(value)
      }
    })

    return {
      id: String(item.id ?? index),
      values,
      data: item
    }
  }, [])

  const mapHRFormRecord = useCallback((item: HRFormRecord, index: number): PageRecord => {
    const values: Record<string, string> = {}

    if (item.form_type === 'travelling-advance') {
      values.employeeCode = String(item.payload.employee_code ?? '')
      values.employeeName = String(item.payload.employee_name ?? '')
      values.placeToBeVisited = String(item.payload.place_to_be_visited ?? '')
      values.totalAdvance = String(item.payload.total_advance ?? '')
      values.totalAdvanceWords = String(item.payload.total_advance_words ?? '')
    } else {
      fieldsRef.current.forEach((field) => {
        const value = item.payload[field.name]
        values[field.name] =
          value === null || value === undefined ? '' : String(value)
      })
    }

    return {
      id: String(item.id ?? index),
      values,
      data: item.payload
    }
  }, [])

  const mapDesignationRecord = useCallback((item: DesignationRecord): PageRecord => ({
    id: String(item.id),
    values: {
      designationCode: item.designation_code,
      designation: item.designation_name,
      department: item.department ?? '',
      reportingHead: item.immediate_reporting_head ?? '',
      responsibilities: item.role_and_responsibilities ?? '',
      description: item.description ?? ''
    },
    data: item
  }), [])

  const mapCompanyHolidayRecord = useCallback((item: CompanyHolidayRecord): PageRecord => ({
    id: String(item.id),
    values: {
      holidayName: item.holiday_name,
      holidayDate: item.holiday_date,
      location: item.location_office ?? '',
      holidayType: item.holiday_type ?? '',
      description: item.description ?? ''
    },
    data: item
  }), [])

  const mapSalaryDetailsRecord = useCallback((
    item: SalaryDetailsRecord,
    index: number,
    fallbackEmployeeName = ''
  ): PageRecord => ({
    id: String(item.id ?? index),
    values: {
      employeeCode: String(item.employee_code ?? ''),
      employeeName: item.employee_name ?? fallbackEmployeeName,
      month: item.effective_date?.slice(0, 7) ?? '',
      salaryOfferedCtc: String(item.salary_offered_ctc ?? ''),
      yearlyIncrement: String(item.yearly_increment ?? ''),
      basic: String(item.basic ?? ''),
      allowance1: String(item.allowance1 ?? ''),
      allowance2: String(item.allowance2 ?? ''),
      allowance3: String(item.allowance3 ?? ''),
      allowance4: String(item.allowance4 ?? ''),
      allowance5: String(item.allowance5 ?? ''),
      allowance6: String(item.allowance6 ?? ''),
      arrears: String(item.arrears ?? ''),
      gross: String(item.gross ?? ''),
      epf: String(item.epf_deduction ?? ''),
      esiInsurance: String(item.esi_insurance_deduction ?? ''),
      tds: String(item.tds ?? ''),
      canteenDeductions: String(item.canteen_deduction ?? ''),
      advance: String(item.advance_deduction ?? ''),
      loanEmi: String(item.loan_emi ?? ''),
      totalDeductions: String(item.total_deductions ?? ''),
      netSalary: String(item.net_salary ?? ''),
      employerEpf: String(item.epf_employer_share ?? ''),
      employerEsi: String(item.esi_employer_share ?? ''),
      employerInsurance: String(item.insurance_employer_share ?? ''),
      transportAllowance: String(item.transport_allowance ?? ''),
      canteenAllowance: String(item.canteen_allowance ?? ''),
      bonus: String(item.bonus ?? ''),
      totalCtc: String(item.total_ctc ?? '')
    },
    data: item
  }), [])

  const mapPurchaseFormRecord = useCallback((
    item: PurchaseFormRecord,
    index: number
  ): PageRecord => {
    const values: Record<string, string> = {}
    fieldsRef.current.forEach((field) => {
      const value = item.payload[field.name]
      values[field.name] =
        value === null || value === undefined ? '' : String(value)
    })
    const data: Record<string, unknown> = { ...item.payload }
    for (const collection of ['items', 'vendors', 'addresses', 'bankAccounts']) {
      if (typeof data[collection] === 'string') {
        try {
          const parsed = JSON.parse(data[collection])
          data[collection] = Array.isArray(parsed) ? parsed : []
        } catch {
          data[collection] = []
        }
      }
    }
    return {
      id: String(item.id ?? index),
      values,
      data
    }
  }, [])

  const mapModuleFormRecord = useCallback((
    item: ModuleFormRecord,
    index: number
  ): PageRecord => {
    const values: Record<string, string> = {}
    fieldsRef.current.forEach((field) => {
      const value = item.payload[field.name]
      values[field.name] =
        value === null || value === undefined ? '' : String(value)
    })
    if (Array.isArray(item.payload.items)) {
      values.items = JSON.stringify(item.payload.items)
    }
    return {
      id: String(item.id ?? index),
      values,
      data: item.payload
    }
  }, [])

  useEffect(() => {
    if (
      !isCandidateEnquiry &&
      !isCompanyHolidayPage &&
      !isSalaryStructurePage &&
      !hrFormType &&
      !purchaseFormType &&
      !moduleFormResource &&
      !isDesignationPage
    ) return

    let cancelled = false
    const loadRecords = async () => {
      setIsLoadingRecords(true)
      setError('')
      try {
        if (isCandidateEnquiry) {
          const lookupNames = [
            ...new Set(
              fieldsRef.current.flatMap((field) =>
                field.lookup ? [field.lookup] : []
              )
            )
          ].filter((lookup) => !['states', 'pincodes'].includes(lookup))
          const [data, lookups] = await Promise.all([
            getUserEnquiries(),
            Promise.all(
              lookupNames.map(async (lookup) => [
                lookup,
                await getModuleFormLookups(module, lookup)
              ] as const)
            )
          ])
          if (!cancelled) {
            setRecords(data.map(mapCandidateEnquiryRecord))
            setLookupOptions(Object.fromEntries(lookups))
          }
        } else if (isCompanyHolidayPage) {
          const data = await getCompanyHolidays()
          if (!cancelled) setRecords(data.map(mapCompanyHolidayRecord))
        } else if (isSalaryStructurePage) {
          const data = await getSalaryDetails()
          if (!cancelled) {
            setRecords(
              data.map((item, index) => mapSalaryDetailsRecord(item, index))
            )
          }

        } else if (hrFormType) {
          const needsDesignationLookup =
            isOnEmployment && fieldsRef.current.some((field) => field.lookup === 'designations')
          const needsCompanyHolidayLookup =
            title === 'Attendance' &&
            fieldsRef.current.some((field) => field.lookup === 'company-holidays')
          const [data, designations] = await Promise.all([
            getHRFormRecords(hrFormType),
            needsDesignationLookup ? getDesignations() : Promise.resolve(null)
          ])
          if (!cancelled) {
            setRecords(data.map(mapHRFormRecord))
            if (designations) {
              setLookupOptions((current) => ({
                ...current,
                designations: designations.map((item) => ({
                  id: item.id,
                  label: item.designation_name
                }))
              }))
            }
          }
          if (!cancelled && needsCompanyHolidayLookup) {
            try {
              const holidays = await getCompanyHolidays()
              if (!cancelled) {
                setLookupOptions((current) => ({
                  ...current,
                  'company-holidays': holidays.map((holiday) => ({
                    id: holiday.id,
                    label: `${holiday.holiday_name} - ${holiday.holiday_date.slice(0, 10)}`
                  }))
                }))
              }
            } catch (holidayError) {
              if (!cancelled) {
                setError(
                  holidayError instanceof Error
                    ? `Unable to load Company Holidays: ${holidayError.message}`
                    : 'Unable to load Company Holidays.'
                )
              }
            }
          }
        } else if (isDesignationPage) {
          const data = await getDesignations()
          if (!cancelled) setRecords(data.map(mapDesignationRecord))
        } else if (purchaseFormType) {
          const lookupNames = [
            ...new Set([
              ...fieldsRef.current,
              ...itemFieldsRef.current,
              ...secondaryItemFieldsRef.current
            ].flatMap((field) => field.lookup ? [field.lookup] : []))
          ].filter((lookup) => !['states', 'pincodes'].includes(lookup))
          const profileLookupNames = lookupNames.filter(
            (lookup) => ['name&address', 'address'].includes(lookup)
          )
          const regularLookupNames = lookupNames.filter(
            (lookup) => !profileLookupNames.includes(lookup)
          )
          const [data, lookups] = await Promise.all([
            getPurchaseRecords(purchaseFormType),
            Promise.all(
              regularLookupNames.map(async (lookup) => [
                lookup,
                await getModuleFormLookups(module, lookup)
              ] as const)
            )
          ])
          const profileOptions = profileLookupNames.length
            ? await getProfiles()
            : []
          const profileLookups = profileLookupNames.map((lookup) => [
            lookup,
            profileOptions.map((profile) => {
              const address = [
                profile.streetNameRoadNo,
                profile.areaColony,
                profile.city,
                profile.state,
                profile.pinCode,
                profile.country
              ].filter(Boolean).join(', ')
              return {
                id: profile.id,
                label:
                  lookup === 'name&address'
                    ? `${String(profile.nameOfOrganization ?? '')} - ${address}`
                    : address
              }
            })
          ] as const)
          if (!cancelled) {
            setRecords(data.map(mapPurchaseFormRecord))
            setLookupOptions(Object.fromEntries([...lookups, ...profileLookups]))
          }
        } else if (moduleFormResource) {
          const [data, lookups, gateRecords] = await Promise.all([
            getModuleFormRecords(module, moduleFormResource),
            Promise.all(
              [...new Set([
                ...fieldsRef.current,
                ...((module === 'ar' && ['Quotation', 'Invoice for Goods'].includes(title)) ||
                isGoodsIssueSalePage
                  ? itemFieldsRef.current
                  : [])
              ].flatMap((field) => field.lookup ? [field.lookup] : []))]
  .filter((lookup) => !['states', 'pincodes'].includes(lookup))
  .map(async (lookup) => [lookup, await getModuleFormLookups(module, lookup)] as const)
            ),
            isGateEntryPage || isMRNPage || isDeliveryChallanOutward || isDeliveryChallanInward
              ? getModuleFormRecords('inventory', 'gate-entries')
              : Promise.resolve([])
          ])
          if (!cancelled) {
            setRecords(data.map(mapModuleFormRecord))
            const gateOptions = (key: string) =>
              Array.from(
                new Map(
                  gateRecords
                    .map((record) => String(record.payload[key] ?? '').trim())
                    .filter(Boolean)
                    .map((value) => [value, { id: value, label: value }] as const)
                ).values()
              )
            setLookupOptions({
              ...Object.fromEntries(lookups),
              ...(isGateEntryPage || isMRNPage || isDeliveryChallanOutward || isDeliveryChallanInward
                ? {
                    'field:vendorInvoiceNumber': gateOptions('vendorInvoiceNumber'),
                    'field:transporterName': gateOptions('transporterName'),
                    'field:vehicleNumber': gateOptions('vehicleNumber')
                  }
                : {})
            })
          }
        }
      } catch (error) {
        if (!cancelled) {
          setError(
            error instanceof Error
              ? `Unable to load ${title} records: ${error.message}`
              : `Unable to load ${title} records.`
          )
        }
      } finally {
        if (!cancelled) setIsLoadingRecords(false)
      }
    }

    void loadRecords()
    return () => {
      cancelled = true
    }
  }, [
    isCandidateEnquiry,
    isCompanyHolidayPage,
    isSalaryStructurePage,
    isDesignationPage,
    isOnEmployment,
    isDeliveryChallanOutward,
    hrFormType,
    purchaseFormType,
    module,
    moduleFormResource,
    title,
    mapCandidateEnquiryRecord,
    mapHRFormRecord,
    mapDesignationRecord,
    mapCompanyHolidayRecord,
    mapSalaryDetailsRecord,
    mapPurchaseFormRecord,
    mapModuleFormRecord,
    isDeliveryChallanInward,
    isGoodsIssueSalePage
  ])

  useEffect(() => {
    if (!pendingFormValues || !formRef.current) return
    Object.entries(pendingFormValues).forEach(([name, value]) => {
      const input = formRef.current?.querySelector<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >(`[name="${CSS.escape(name)}"]`)
      if (input && !(input instanceof HTMLInputElement && input.type === 'file')) {
        input.value = value
      }
    })
    setPendingFormValues(null)
  }, [pendingFormValues, qualificationRows, previousEmploymentRows, healthInsuranceMembers, conditionalValues])

  const budgetTotal = budgets.reduce(
    (total, row) => total + (Number(row.amount) || 0),
    0
  )
  const totalAdvance = budgetTotal + (Number(otherExpenseAmount) || 0)
  const totalWords = numberToWords(totalAdvance)

  // Each form may contain several independent address groups.
  const geoField = (source: ModulePageField, kind: GeoKind) =>
    fields.find(candidate => geoKind(candidate) === kind && geoPrefix(candidate) === geoPrefix(source))

  const formInput = (name: string) => formRef.current?.elements.namedItem(name) as
    (HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null)

  const openTermsEditor = () => {
    setTermsEditorContent(formInput('otherTermsAndConditions')?.value ?? '')
    setTermsEditorOpen(true)
  }

  const selectSavedValue = (field: ModulePageField, value: string) => {
    const input = formInput(field.name)
    if (!input) return
    if (input instanceof HTMLSelectElement) {
      const options = lookupOptions[`field:${field.name}`] ?? lookupOptions[field.lookup ?? ''] ?? []
      input.value = String(options.find(option => String(option.id) === value || option.label === value)?.id ?? value)
    } else input.value = value
  }

  const loadGeo = async (
    countryField: ModulePageField,
    country: string,
    state: string,
    _pincode: string
  ): Promise<ModuleFormLookup[]> => {
    const stateField = geoField(countryField, 'state')
    const pinField = geoField(countryField, 'pin')
    const key = countryField.name
    const requestId = (geoRequests.current[key] ?? 0) + 1
    geoRequests.current[key] = requestId
    if (!country || !stateField?.lookup) return []
    const countries = lookupOptions[countryField.lookup ?? 'countries'] ?? []
    const countryId = String(countries.find(option =>
      String(option.id) === country || option.label === country)?.id ?? country)
    try {
      const states = await getModuleFormLookups(module, stateField.lookup, { country_id: countryId })
      if (geoRequests.current[key] !== requestId) return []
      setLookupOptions(current => ({ ...current, [`field:${stateField.name}`]: states }))
      if (!state || !pinField?.lookup) return states
      const stateOption = states.find(option => String(option.id) === state || option.label === state)
      if (!stateOption) return states
      const pincodeList = await getModuleFormLookups(module, pinField.lookup, {
        country_id: countryId, state_name: stateOption.label
      })
      if (geoRequests.current[key] !== requestId) return []
      setLookupOptions(current => ({ ...current, [`field:${pinField.name}`]: pincodeList }))
      return states
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to load address dropdowns.')
      return []
    }
  }

    const fillPurchaseVendor = async (id: string) => {
      if (!id) return
      const vendor = (await getPurchaseRecords('vendors')).find(
        (record) => String(record.id) === id
      )
      if (!vendor) return
      const payload = vendor.payload
      const values: Record<string, string> = {
        vendorId: id,
        streetNumber: payload.streetNumber ?? '',
        streetName: payload.streetName ?? '',
        city: payload.city ?? '',
        state: payload.state ?? '',
        country: payload.country ?? '',
        zipcode: payload.zipcode ?? '',
        bankDetails: payload.bankDetails ?? '',
        bankName: payload.bankName ?? '',
        accountNumber: payload.accountNumber ?? '',
        ifscCode: payload.ifscCode ?? ''
      }

      for (const [name, value] of Object.entries(values)) {
        const input = formInput(name)
        if (input) input.value = value
      }
      const countryField = fields.find(
        (field) => geoKind(field) === 'country'
      )
      if (countryField) {
        const countryOption = lookupOptions[countryField.lookup ?? 'countries']?.find(
          (option) => option.label === values.country
        )
        const countryInput = formInput(countryField.name)
        if (countryInput && countryOption) {
          countryInput.value = String(countryOption.id)
        }
        await loadGeo(
          countryField,
          values.country,
          values.state,
          values.zipcode
        )
        const stateField = geoField(countryField, 'state')
        const pinField = geoField(countryField, 'pin')
        const stateInput = stateField ? formInput(stateField.name) : null
        const pinInput = pinField ? formInput(pinField.name) : null
        if (stateInput) stateInput.value = values.state
        if (pinInput) pinInput.value = values.zipcode
      }
    }

    const fillGateVendor = async (id: string) => {
      if (!id) return
      const vendor = (await getPurchaseRecords('vendors')).find(
        (record) => String(record.id) === id
      )
      if (!vendor) return
      const payload = vendor.payload
      const values: Record<string, string> = {
        streetNumber: payload.streetNumber ?? '',
        streetName: payload.streetName ?? '',
        city: payload.city ?? '',
        state: payload.state ?? '',
        country: payload.country ?? '',
        zipCode: payload.zipcode ?? payload.zipCode ?? ''
      }
      for (const [name, value] of Object.entries(values)) {
        const input = formInput(name)
        if (input) input.value = value
      }
      const countryField = fields.find(
        (field) => geoKind(field) === 'country'
      )
      if (!countryField) return
      const countryOption = lookupOptions[countryField.lookup ?? 'countries']?.find(
        (option) => option.label === values.country
      )
      const countryInput = formInput(countryField.name)
      if (countryInput && countryOption) {
        countryInput.value = String(countryOption.id)
      }
      await loadGeo(
        countryField,
        values.country,
        values.state,
        values.zipCode
      )
      const stateField = geoField(countryField, 'state')
      const pinField = geoField(countryField, 'pin')
      const stateInput = stateField ? formInput(stateField.name) : null
      const pinInput = pinField ? formInput(pinField.name) : null
      if (stateInput) stateInput.value = values.state
      if (pinInput) pinInput.value = values.zipCode
    }

    const fillPurchaseOrder = async (id: string) => {
      if (!id) return
      const order = (await getPurchaseRecords('orders')).find(
        (record) => String(record.id) === id
      )
      if (!order) return
      const payload = order.payload
      const values: Record<string, string> = {
        purchaseOrderId: id,
        purchaseOrderDate: payload.orderDate ?? '',
        PurchaseOrderValueBeforeGST:
          payload.purchaseOrderValueBeforeGST ?? payload.totalAmount ?? '',
        purchaseOrderValueAfterGST:
          payload.purchaseOrderValueAfterGST ?? payload.grandTotal ?? '',
        vendorname: payload.vendorname ?? '',
        streetNumber: payload.streetNumber ?? '',
        streetName: payload.streetName ?? '',
        city: payload.city ?? '',
        state: payload.state ?? '',
        country: payload.country ?? '',
        zipcode: payload.zipcode ?? '',
        bankDetails: payload.bankDetails ?? '',
        bankName: payload.bankName ?? '',
        accountNumber: payload.accountNumber ?? '',
        ifscCode: payload.ifscCode ?? ''
      }

      for (const [name, value] of Object.entries(values)) {
        const input = formInput(name)
        if (input) input.value = value
      }
      const vendorInput = formInput('vendorname')
      const vendorOption = lookupOptions.vendors?.find(
        (option) => option.label === values.vendorname
      )
      if (vendorInput && vendorOption) {
        vendorInput.value = String(vendorOption.id)
      }
      const countryField = fields.find(
        (field) => geoKind(field) === 'country'
      )
      if (countryField) {
        const countryOption = lookupOptions[countryField.lookup ?? 'countries']?.find(
          (option) => option.label === values.country
        )
        const countryInput = formInput(countryField.name)
        if (countryInput && countryOption) {
          countryInput.value = String(countryOption.id)
        }
        await loadGeo(
          countryField,
          values.country,
          values.state,
          values.zipcode
        )
        const stateField = geoField(countryField, 'state')
        const pinField = geoField(countryField, 'pin')
        const stateInput = stateField ? formInput(stateField.name) : null
        const pinInput = pinField ? formInput(pinField.name) : null
        if (stateInput) stateInput.value = values.state
        if (pinInput) pinInput.value = values.zipcode
      }
    }

    const fillDeliveryInvoice = async (rowId: string, invoiceNumber: string) => {
      if (!invoiceNumber) return
      const gateRecords = await getModuleFormRecords('inventory', 'gate-entries')
      const gate = gateRecords.find(
        (record) =>
          String(record.payload.vendorInvoiceNumber ?? '') === invoiceNumber
      )
      if (!gate) return
      const storedItems = Array.isArray(gate.payload.items)
        ? gate.payload.items.filter(
            (item): item is Record<string, unknown> =>
              typeof item === 'object' && item !== null
          )
        : []
      const itemIds = [
        rowId,
        ...storedItems.slice(1).map(() => crypto.randomUUID())
      ]
      const itemValues: Record<string, string> = {}
      storedItems.forEach((item, index) => {
        itemFieldsRef.current.forEach((field) => {
          const value =
            field.name === 'vendorInvoiceNumber'
              ? invoiceNumber
              : field.name === 'vendorInvoiceDate'
                ? gate.payload.vendorInvoiceDate
                : field.name === 'gst'
                  ? item.gst ?? 18
                  : item[field.name]
          itemValues[`inventoryItem_${itemIds[index]}_${field.name}`] =
            value === null || value === undefined ? '' : String(value)
        })
      })
      setInventoryItemRows(itemIds.map((id) => ({ id })))
      setPendingFormValues(itemValues)
      requestAnimationFrame(() => {
        if (formRef.current) calculateFormValues(formRef.current)
      })
    }

    const fillGoodsIssueIndent = async (indentId: string) => {
      const requestKey = 'goods-issue-indent'
      geoRequests.current[requestKey] =
        (geoRequests.current[requestKey] ?? 0) + 1
      const requestId = geoRequests.current[requestKey]
      setGoodsIssueIndentItems([])
      setGoodsIssueItemSelections({})
      setInventoryItemRows([{ id: crypto.randomUUID() }])
      setError('')
      const dateInput = formInput('issueDate')
      if (dateInput) dateInput.value = ''
      if (!indentId) return

      try {
        const indent = await getModuleFormRecord(
          'inventory',
          'indents',
          indentId
        )
        if (geoRequests.current[requestKey] !== requestId) return
        const indentItems = goodsIssueIndentItemsFromPayload(indent.payload)
        if (!indentItems.length) {
          setError('The selected Indent has no items.')
          return
        }
        const itemIds = indentItems.map(() => crypto.randomUUID())
        const selections: Record<string, string> = {}
        const itemValues: Record<string, string> = {}
        indentItems.forEach((item, index) => {
          const rowId = itemIds[index]
          selections[rowId] = item.id
          itemValues[`inventoryItem_${rowId}_item`] = item.id
          itemValues[`inventoryItem_${rowId}_itemDescription`] =
            item.itemDescription
          itemValues[`inventoryItem_${rowId}_quantity`] = item.quantity
        })
        const indentDate = String(indent.payload.indentDate ?? '').slice(0, 10)
        itemValues.issueDate = indentDate
        if (dateInput) dateInput.value = indentDate
        setGoodsIssueIndentItems(indentItems)
        setGoodsIssueItemSelections(selections)
        setInventoryItemRows(itemIds.map((id) => ({ id })))
        setPendingFormValues(itemValues)
        setError('')
      } catch (indentError) {
        if (geoRequests.current[requestKey] !== requestId) return
        setError(
          indentError instanceof Error
            ? `Unable to load the selected Indent: ${indentError.message}`
            : 'Unable to load the selected Indent.'
        )
      }
    }

    const fillGoodsIssueProforma = async (proformaId: string) => {
      const requestKey = 'goods-issue-sale-proforma'
      geoRequests.current[requestKey] =
        (geoRequests.current[requestKey] ?? 0) + 1
      const requestId = geoRequests.current[requestKey]
      setGoodsIssueProformaItems([])
      setGoodsIssueSaleItemSelections({})
      setInventoryItemRows([{ id: crypto.randomUUID() }])
      setError('')
      const dateInput = formInput('saleOrderDate')
      if (dateInput) dateInput.value = ''
      if (!proformaId) return

      try {
        const proforma = await getModuleFormRecord(
          'ar',
          'proforma-invoices',
          proformaId
        )
        if (geoRequests.current[requestKey] !== requestId) return
        const saleOrderDate = String(proforma.payload.issueDate ?? '').slice(0, 10)
        if (dateInput) dateInput.value = saleOrderDate
        const proformaItems = goodsIssueProformaItemsFromPayload(proforma.payload)
        if (!proformaItems.length) {
          setError('The selected Proforma Invoice has no items.')
          return
        }
        const itemIds = proformaItems.map(() => crypto.randomUUID())
        const selections: Record<string, string> = {}
        const itemValues: Record<string, string> = {}
        proformaItems.forEach((item, index) => {
          const rowId = itemIds[index]
          selections[rowId] = item.id
          itemFieldsRef.current.forEach((field) => {
            const value =
              field.name === 'item'
                ? item.id
                : item[field.name as keyof GoodsIssueProformaItem] ?? ''
            itemValues[`inventoryItem_${rowId}_${field.name}`] = String(value)
          })
        })
        itemValues.saleOrderDate = saleOrderDate
        setGoodsIssueProformaItems(proformaItems)
        setGoodsIssueSaleItemSelections(selections)
        setInventoryItemRows(itemIds.map((id) => ({ id })))
        setPendingFormValues(itemValues)
        requestAnimationFrame(() => {
          if (formRef.current) calculateFormValues(formRef.current)
        })
      } catch (proformaError) {
        if (geoRequests.current[requestKey] !== requestId) return
        setError(
          proformaError instanceof Error
            ? `Unable to load the selected Proforma Invoice: ${proformaError.message}`
            : 'Unable to load the selected Proforma Invoice.'
        )
      }
    }

    const fillInvoiceFromGoodsIssueSale = async (goodsIssueSaleId: string) => {
      if (!goodsIssueSaleId) return
      try {
        const sale = await getModuleFormRecord(
          'inventory',
          'goods-issue-sales',
          goodsIssueSaleId
        )
        const proformaId = String(sale.payload.saleNumber ?? '')
        if (!proformaId) {
          throw new Error('The Goods Issue (Sale) is not linked to a Proforma Invoice.')
        }
        const proforma = await getModuleFormRecord(
          'ar',
          'proforma-invoices',
          proformaId
        )
        const quotationId = String(proforma.payload.quotationNumber ?? '')
        const quotation = quotationId
          ? await getModuleFormRecord('ar', 'quotations', quotationId)
          : undefined
        const customerId = String(proforma.payload.buyer ?? proforma.payload.consignee ?? '')
        if (customerId) {
          await Promise.all([
            fillCustomer('buyer', customerId),
            fillCustomer('consignee', customerId)
          ])
        }
        const sourceTerms = quotation?.payload ?? proforma.payload
        const populatedValues: Record<string, string> = {
          goodsIssueSaleNumber: goodsIssueSaleId,
          proformaInvoiceNumber: proformaId,
          quotationNumber: quotationId,
          termsOfDelivery: String(
            sourceTerms.termsOfDelivery ?? sourceTerms.termsofdelivery ?? ''
          ),
          paymentTerms: String(
            sourceTerms.paymentTerms ?? sourceTerms.paymentterms ?? ''
          ),
          otherTermsAndConditions: String(
            sourceTerms.otherTermsAndConditions ??
              proforma.payload.otherTermsAndConditions ??
              ''
          )
        }
        for (const name of [
          'consigneeStreetNumber',
          'consigneeStreetName',
          'consigneeCity',
          'consigneeState',
          'consigneeCountry',
          'consigneePin',
          'consigneePan',
          'consigneeGstin',
          'buyerStreetNumber',
          'buyerStreetName',
          'buyerCity',
          'buyerState',
          'buyerCountry',
          'buyerPin',
          'buyerPan',
          'buyerGstin'
        ]) {
          const value = proforma.payload[name]
          if (value !== undefined && value !== null) {
            populatedValues[name] = String(value)
          }
        }
        if (customerId) {
          populatedValues.buyer = customerId
          populatedValues.consignee = String(
            proforma.payload.consignee ?? customerId
          )
        }
        setPendingFormValues(populatedValues)
        Object.entries(populatedValues).forEach(([name, value]) => {
          const input = formInput(name)
          if (input) input.value = value
        })
      } catch (sourceError) {
        setError(
          sourceError instanceof Error
            ? `Unable to load the selected Goods Issue (Sale): ${sourceError.message}`
            : 'Unable to load the selected Goods Issue (Sale).'
        )
      }
    }

    const fillInvoiceItemsFromGoodsIssueSales = async (
      goodsIssueSaleId: string
    ) => {
      const requestKey = 'invoice-goods-issue-sales'
      geoRequests.current[requestKey] =
        (geoRequests.current[requestKey] ?? 0) + 1
      const requestId = geoRequests.current[requestKey]
      setInventoryItemRows([{ id: crypto.randomUUID() }])
      setError('')
      if (!goodsIssueSaleId) return

      try {
        const goodsIssueSale = await getModuleFormRecord(
          'inventory',
          'goods-issue-sales',
          goodsIssueSaleId
        )
        if (geoRequests.current[requestKey] !== requestId) return
        const sourceItems = Array.isArray(goodsIssueSale.payload.items)
          ? goodsIssueSale.payload.items
              .filter(
                (item): item is Record<string, unknown> =>
                  typeof item === 'object' && item !== null
              )
              .map((item) => ({ saleId: goodsIssueSale.id, item }))
          : []
        if (!sourceItems.length) {
          setError(
            'No Goods Issue (Sale) items are linked to the selected Proforma Invoice.'
          )
          return
        }

        const stockItems = lookupOptions['stock-items'] ?? []
        const invoiceItems = await Promise.all(
          sourceItems.map(async ({ saleId, item }, index) => {
            const itemName = String(item.item ?? item.item_name ?? '').trim()
            const stockOption = stockItems.find(
              (option) =>
                String(option.id) === itemName ||
                option.label.toLowerCase() === itemName.toLowerCase()
            )
            if (!stockOption) {
              throw new Error(
                `Goods Issue item "${itemName}" is missing from the Stock Item master.`
              )
            }

            const stockRecord = await getModuleFormRecord(
              'inventory',
              'stock-items',
              String(stockOption.id)
            )
            const stock = stockRecord.payload
            const unitValue =
              item.uom ?? stock.unitOfMeasurement ?? stock.uom ?? stock.unit
            let uom = String(unitValue ?? '')
            if (unitValue != null && /^\d+$/.test(String(unitValue))) {
              const unit = await getModuleFormRecord(
                'inventory',
                'units',
                String(unitValue)
              )
              uom = String(unit.payload.symbol ?? unit.payload.formalName ?? unitValue)
            }

            const quantity = String(item.quantity ?? '')
            const rate = String(item.rate ?? '')
            const gstRate = String(
              item.gstRate ??
                item.gst_rate ??
                item.gstrate ??
                stock.gstRate ??
                ''
            )
            const value = String(
              item.amount ??
                item.value ??
                Number(quantity || 0) * Number(rate || 0)
            )
            const tax = String(
              item.gst ??
                item.tax ??
                (gstRate
                  ? Number(value) * Number(gstRate) / 100
                  : '')
            )
            const totalAmount = String(
              item.totalAmount ??
                item.total_amount ??
                (tax ? Number(value) + Number(tax) : value)
            )

            return {
              saleId,
              fields: {
                serialNumber: String(index + 1),
                item: String(stockOption.id),
                description: String(
                  item.description ?? stock.description ?? itemName
                ),
                hsn: String(item.hsn ?? stock.hsn ?? stock.hsnSac ?? ''),
                quantity,
                rate,
                uom,
                amount: value,
                gstrate: gstRate,
                gst: tax,
                totalAmount
              }
            }
          })
        )
        if (geoRequests.current[requestKey] !== requestId) return

        const itemIds = invoiceItems.map(() => crypto.randomUUID())
        const itemValues: Record<string, string> = {}
        let total = 0
        let gst = 0
        invoiceItems.forEach(({ fields: values }, index) => {
          const rowId = itemIds[index]
          itemFieldsRef.current.forEach((field) => {
            itemValues[`inventoryItem_${rowId}_${field.name}`] =
              values[field.name as keyof typeof values] ?? ''
          })
          total += Number(values.amount || 0)
          gst += Number(values.gst || 0)
        })
        itemValues.total = total.toFixed(2)
        itemValues.gst = gst.toFixed(2)
        itemValues.grandTotal = (total + gst).toFixed(2)
        setInventoryItemRows(
          itemIds.map((id, index) => ({
            id,
            values: { inventoryIssueId: String(invoiceItems[index].saleId) }
          }))
        )
        setPendingFormValues((current) => ({
          ...(current ?? {}),
          ...itemValues
        }))
      } catch (goodsIssueError) {
        if (geoRequests.current[requestKey] !== requestId) return
        setError(
          goodsIssueError instanceof Error
            ? `Unable to load Goods Issue (Sale) items: ${goodsIssueError.message}`
            : 'Unable to load Goods Issue (Sale) items.'
        )
      }
    }

    const fillDeliveryTransport = async (
      value: string,
      fieldName: 'transporterName' | 'vehicleNumber'
    ) => {
      if (!value) return
      const gateRecords = await getModuleFormRecords('inventory', 'gate-entries')
      const gate = gateRecords.find(
        (record) => String(record.payload[fieldName] ?? '') === value
      )
      if (!gate) return
      const transporterInput = formInput('transporterName')
      const vehicleInput = formInput('vehicleNumber')
      if (transporterInput) {
        transporterInput.value = String(gate.payload.transporterName ?? '')
      }
      if (vehicleInput) {
        vehicleInput.value = String(gate.payload.vehicleNumber ?? '')
      }
    }

    const fillDeliveryInwardJobWorker = async (id: string) => {
      if (!id) return
      try {
        const vendor = (await getPurchaseRecords('vendors')).find(
          (record) => String(record.id) === id
        )
        if (!vendor) {
          setError('The selected jobworker could not be found.')
          return
        }
        const payload = vendor.payload
        const values: Record<string, string> = {
          streetNumber: String(payload.streetNumber ?? ''),
          streetName: String(payload.streetName ?? ''),
          district: String(payload.district ?? ''),
          city: String(payload.city ?? ''),
          state: String(payload.state ?? ''),
          country: String(payload.country ?? ''),
          zipCode: String(payload.zipcode ?? payload.zipCode ?? '')
        }
        values.address = [
          values.streetNumber,
          values.streetName,
          values.district,
          values.city,
          values.state,
          values.country,
          values.zipCode
        ].filter(Boolean).join(', ')
        for (const [name, value] of Object.entries(values)) {
          const input = formInput(name)
          if (input) input.value = value
        }
        const countryField = fields.find(
          (field) => geoKind(field) === 'country'
        )
        if (!countryField) return
        const countryOption = lookupOptions[countryField.lookup ?? 'countries']?.find(
          (option) => option.label === values.country
        )
        const countryInput = formInput(countryField.name)
        if (countryInput && countryOption) {
          countryInput.value = String(countryOption.id)
        }
        await loadGeo(
          countryField,
          values.country,
          values.state,
          values.zipCode
        )
        const stateField = geoField(countryField, 'state')
        const pinField = geoField(countryField, 'pin')
        if (stateField) selectSavedValue(stateField, values.state)
        if (pinField) {
          selectSavedValue(pinField, values.zipCode)
          if (!values.district && stateField?.lookup && pinField.lookup) {
            const countryOptions =
              lookupOptions[countryField.lookup ?? 'countries'] ?? []
            const countryId = String(
              countryOptions.find(
                (option) =>
                  String(option.id) === values.country ||
                  option.label === values.country
              )?.id ?? values.country
            )
            const states = await getModuleFormLookups(
              module,
              stateField.lookup,
              { country_id: countryId }
            )
            const selectedState = states.find(
              (option) =>
                String(option.id) === values.state ||
                option.label === values.state
            )
            if (selectedState) {
              const pincodes = await getModuleFormLookups(
                module,
                pinField.lookup,
                {
                  country_id: countryId,
                  state_name: selectedState.label
                }
              )
              const selectedPin = pincodes.find(
                (option) =>
                  String(option.id) === values.zipCode ||
                  option.label === values.zipCode
              )
              const districtInput = formInput('district')
              const district =
                selectedPin && 'district' in selectedPin
                  ? selectedPin.district
                  : undefined
              if (districtInput && district) {
                districtInput.value = district
              }
            }
          }
        }
      } catch (error) {
        setError(
          error instanceof Error
            ? `Unable to load jobworker details: ${error.message}`
            : 'Unable to load jobworker details.'
        )
      }
    }

    const fillDeliveryInwardInvoice = async (
      rowId: string,
      invoiceNumber: string
    ) => {
      if (!invoiceNumber) return
      try {
        const gateRecords = await getModuleFormRecords('inventory', 'gate-entries')
        const gate = gateRecords.find(
          (record) =>
            String(record.payload.vendorInvoiceNumber ?? '') === invoiceNumber
        )
        if (!gate) {
          setError('The selected vendor invoice could not be found in Gate Entry records.')
          return
        }
        const storedItems = Array.isArray(gate.payload.items)
          ? gate.payload.items.filter(
              (item): item is Record<string, unknown> =>
                typeof item === 'object' && item !== null
            )
          : []
        if (!storedItems.length) {
          setError('The selected Gate Entry has no item details.')
          return
        }
        const stockItems = await getModuleFormRecords('inventory', 'stock-items')
        const stockByName = new Map(
          stockItems.map((record) => [
            String(
              record.payload.nameOfItem ??
              record.payload.itemName ??
              record.payload.name ??
              record.payload.item ??
              ''
            ).trim().toLowerCase(),
            record.payload.gstRate ?? record.payload.gst_rate
          ])
        )
        const itemIds = [
          rowId,
          ...storedItems.slice(1).map(() => crypto.randomUUID())
        ]
        const itemValues: Record<string, string> = {}
        storedItems.forEach((item, index) => {
          const itemName = item.item ?? item.itemName ?? item.item_name ?? ''
          itemFieldsRef.current.forEach((field) => {
            let value: unknown
            if (field.name === 'item') value = itemName
            else if (field.name === 'vendorInvoiceNumber') value = invoiceNumber
            else if (field.name === 'vendorInvoiceDate') {
              value = gate.payload.vendorInvoiceDate
            } else if (field.name === 'gst') {
              value =
                item.gst ??
                stockByName.get(String(itemName).trim().toLowerCase()) ??
                ''
            } else value = item[field.name]
            itemValues[`inventoryItem_${itemIds[index]}_${field.name}`] =
              value === null || value === undefined ? '' : String(value)
          })
        })
        setInventoryItemRows(itemIds.map((id) => ({ id })))
        setPendingFormValues(itemValues)
        const transporterInput = formInput('transporterName')
        const vehicleInput = formInput('vehicleNumber')
        if (transporterInput) {
          transporterInput.value = String(gate.payload.transporterName ?? '')
        }
        if (vehicleInput) {
          vehicleInput.value = String(gate.payload.vehicleNumber ?? '')
        }
        requestAnimationFrame(() => {
          if (formRef.current) calculateFormValues(formRef.current)
        })
      } catch (error) {
        setError(
          error instanceof Error
            ? `Unable to load vendor invoice details: ${error.message}`
            : 'Unable to load vendor invoice details.'
        )
      }
    }

    const fillMRNGate = async (id: string) => {
      if (!id) return
      const gate = await getModuleFormRecord('inventory', 'gate-entries', id)
      const payload = gate.payload
      const fieldValues: Record<string, string> = {
        entryDate: String(payload.date ?? ''),
        entryTime: String(payload.entryTime ?? ''),
        vendorInvoiceNumber: String(payload.vendorInvoiceNumber ?? ''),
        vendorInvoiceDate: String(payload.vendorInvoiceDate ?? ''),
        vendorName: String(payload.vendorName ?? ''),
        streetNumber: String(payload.streetNumber ?? ''),
        streetName: String(payload.streetName ?? ''),
        city: String(payload.city ?? ''),
        state: String(payload.state ?? ''),
        country: String(payload.country ?? ''),
        zipCode: String(payload.zipCode ?? ''),
        transporterName: String(payload.transporterName ?? ''),
        vehicleNumber: String(payload.vehicleNumber ?? '')
      }
      for (const [name, value] of Object.entries(fieldValues)) {
        const input = formInput(name)
        if (input) input.value = value
      }
      const vendorOption = lookupOptions.vendors?.find(
        (option) => String(option.id) === fieldValues.vendorName
      )
      const vendorInput = formInput('vendorName')
      if (vendorInput && vendorOption) {
        vendorInput.value = vendorOption.label
      }
      const countryField = fields.find(
        (field) => geoKind(field) === 'country'
      )
      if (countryField) {
        selectSavedValue(countryField, fieldValues.country)
        await loadGeo(
          countryField,
          fieldValues.country,
          fieldValues.state,
          fieldValues.zipCode
        )
        const stateField = geoField(countryField, 'state')
        const pinField = geoField(countryField, 'pin')
        if (stateField) selectSavedValue(stateField, fieldValues.state)
        if (pinField) selectSavedValue(pinField, fieldValues.zipCode)
      }
      const storedItems = Array.isArray(payload.items)
        ? payload.items.filter(
            (item): item is Record<string, unknown> =>
              typeof item === 'object' && item !== null
          )
        : []
      const itemIds = storedItems.map(() => crypto.randomUUID())
      const itemValues: Record<string, string> = {}
      storedItems.forEach((item, index) => {
        itemFieldsRef.current.forEach((field) => {
          const value = item[field.name]
          itemValues[`inventoryItem_${itemIds[index]}_${field.name}`] =
            value === null || value === undefined ? '' : String(value)
        })
      })
      setInventoryItemRows(itemIds.map((id) => ({ id })))
      setPendingFormValues(itemValues)
      requestAnimationFrame(() => {
        if (formRef.current) calculateFormValues(formRef.current)
      })
    }

  const fillCustomer = async (selection: 'consignee' | 'buyer' | 'customer', id: string) => {
    const requestId = (customerRequests.current[selection] ?? 0) + 1
    customerRequests.current[selection] = requestId
    if (!id) return
    try {
      // Existing endpoint returns full persisted customer payload; lightweight lookups return only id/label.
      const customer = await getModuleFormRecord('ar', 'customers', id)
      if (customerRequests.current[selection] !== requestId) return
      const source = customer.payload
      const prefix = selection === 'customer' ? '' : selection
      const pairs: Record<string, string> = {
        StreetNumber: 'billToStreetNumber', StreetName: 'billToStreetName',
        City: 'billToCity', State: 'billToState', Country: 'billToCountry',
        Pin: 'billToPin', Region: 'region', Pan: 'billToPan', Gstin: 'billToGstin'
      }
      for (const [suffix, sourceKey] of Object.entries(pairs)) {
        const target = prefix ? `${prefix}${suffix}` : suffix.charAt(0).toLowerCase() + suffix.slice(1)
        const input = formInput(target)
        if (!input) continue
        const raw = source[sourceKey]
        const text = raw == null ? '' : String(raw)
        if (suffix === 'Country' && input instanceof HTMLSelectElement) {
          const countries = lookupOptions.countries ?? []
          input.value = String(countries.find(option => option.label === text || String(option.id) === text)?.id ?? text)
        } else input.value = text
      }
      if (selection === 'customer' && title === 'Quotation') {
        const deliveryAddress = formInput('addressOfDelivery')
        if (deliveryAddress) {
          const shipToAddress = source.shipToAddress
          const shipToParts = [
            source.shipToStreetNumber,
            source.shipToStreetName,
            source.shipToCity,
            source.shipToState,
            source.shipToCountry,
            source.shipToPin,
          ]
          const composedShipToAddress = shipToParts
            .filter((part) => part != null && String(part).trim())
            .join(', ')
          deliveryAddress.value = String(
            shipToAddress ??
              composedShipToAddress ??
              ''
          )
        }
        const addresses = [
          source.billToAddress,
          [
            source.billToStreetNumber,
            source.billToStreetName,
            source.billToCity,
            source.billToState,
            source.billToCountry,
            source.billToPin
          ].filter(Boolean).join(', '),
          source.shipToAddress,
          [
            source.shipToStreetNumber,
            source.shipToStreetName,
            source.shipToCity,
            source.shipToState,
            source.shipToCountry,
            source.shipToPin
          ].filter(Boolean).join(', ')
        ]
          .map((address) => String(address ?? '').trim())
          .filter((address, index, all) => Boolean(address) && all.indexOf(address) === index)
        setLookupOptions((current) => ({
          ...current,
          'field:addressOfDelivery': addresses.map((address) => ({
            id: address,
            label: address
          }))
        }))
      }
      const countryField = fields.find(field => field.name === (prefix ? `${prefix}Country` : 'country'))
      if (countryField) {
        const country = String(formInput(countryField.name)?.value ?? '')
        const state = String(formInput(prefix ? `${prefix}State` : 'state')?.value ?? '')
        const pin = String(formInput(prefix ? `${prefix}Pin` : 'pin')?.value ?? '')
        await loadGeo(countryField, country, state, pin)
        const stateField = geoField(countryField, 'state')
        const pinField = geoField(countryField, 'pin')
        if (stateField) {
          const states = lookupOptions[`field:${stateField.name}`] ?? []
          const selected = states.find(option => option.label === state || String(option.id) === state)
          if (selected && formInput(stateField.name)) formInput(stateField.name)!.value = String(selected.id)
        }
        if (pinField && formInput(pinField.name)) formInput(pinField.name)!.value = pin
      }
      if (selection === 'consignee' && sameAsConsignee) copyConsigneeToBuyer()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not load customer details.')
    }
  }

  const fillProformaQuotation = async (quotationId: string) => {
    const requestKey = 'proforma-quotation'
    geoRequests.current[requestKey] = (geoRequests.current[requestKey] ?? 0) + 1
    const requestId = geoRequests.current[requestKey]
    if (!quotationId) return

    try {
      const quotation = await getModuleFormRecord('ar', 'quotations', quotationId)
      if (geoRequests.current[requestKey] !== requestId) return
      const payload = quotation.payload
      const customerId = String(payload.customer ?? '')
      if (customerId) {
        await Promise.all([
          fillCustomer('buyer', customerId),
          fillCustomer('consignee', customerId)
        ])
      }
      if (geoRequests.current[requestKey] !== requestId) return

      const values: Record<string, string> = {
        quotationNumber: quotationId,
        termsOfDelivery: String(payload.termsOfDelivery ?? payload.termsofdelivery ?? ''),
        paymentTerms: String(payload.paymentTerms ?? payload.paymentterms ?? ''),
        otherTermsAndConditions: String(payload.otherTermsAndConditions ?? '')
      }
      const addressFields: Record<string, string> = {
        consigneeStreetNumber: 'streetNumber',
        consigneeStreetName: 'streetName',
        consigneeCity: 'city',
        consigneeState: 'state',
        consigneeCountry: 'country',
        consigneePin: 'pin',
        buyerStreetNumber: 'streetNumber',
        buyerStreetName: 'streetName',
        buyerCity: 'city',
        buyerState: 'state',
        buyerCountry: 'country',
        buyerPin: 'pin'
      }
      Object.entries(addressFields).forEach(([target, source]) => {
        const value = payload[source]
        if (value !== undefined && value !== null) values[target] = String(value)
      })
      if (customerId) {
        values.buyer = customerId
        values.consignee = customerId
      }

      const sourceItems = Array.isArray(payload.items)
        ? payload.items.filter(
            (item): item is Record<string, unknown> =>
              typeof item === 'object' && item !== null
          )
        : []
      if (!sourceItems.length) {
        throw new Error('The selected Quotation has no item details.')
      }
      const rowIds = sourceItems.map(() => crypto.randomUUID())
      const itemValues: Record<string, string> = { ...values }
      sourceItems.forEach((item, index) => {
        const rowId = rowIds[index]
        const mapped: Record<string, string> = {
          item: String(item.item ?? ''),
          description: String(
            item.specification ??
              item.itemSpecification ??
              item.description ??
              ''
          ),
          quantity: String(item.quantity ?? ''),
          rate: String(item.rate ?? ''),
          value: String(item.amount ?? ''),
          amount: String(item.amount ?? ''),
          gstrate: String(item.gstRate ?? ''),
          tax: String(item.gst ?? ''),
          totalAmount: String(item.totalAmount ?? '')
        }
        itemFieldsRef.current.forEach((field) => {
          itemValues[`inventoryItem_${rowId}_${field.name}`] =
            mapped[field.name] ?? String(item[field.name] ?? '')
        })
      })
      setInventoryItemRows(rowIds.map((id) => ({ id })))
      setPendingFormValues(itemValues)
      setError('')
    } catch (quotationError) {
      if (geoRequests.current[requestKey] !== requestId) return
      setError(
        quotationError instanceof Error
          ? `Unable to load the selected Quotation: ${quotationError.message}`
          : 'Unable to load the selected Quotation.'
      )
    }
  }

  const copyConsigneeToBuyer = () => {
    const names = ['StreetNumber', 'StreetName', 'City', 'Country', 'State', 'Pin', 'Region', 'Pan', 'Gstin']
    for (const suffix of names) {
      const source = formInput(`consignee${suffix}`)
      const target = formInput(`buyer${suffix}`)
      if (source && target) target.value = source.value
    }
    const countryField = fields.find(field => field.name === 'buyerCountry')
    if (countryField) void loadGeo(countryField,
      String(formInput('buyerCountry')?.value ?? ''),
      String(formInput('buyerState')?.value ?? ''),
      String(formInput('buyerPin')?.value ?? ''))
  }

  const copyBillToShipTo = async (changedField?: string) => {
    const addressFields = [
      ['billToAddress', 'shipToAddress'],
      ['billToStreetNumber', 'shipToStreetNumber'],
      ['billToStreetName', 'shipToStreetName'],
      ['billToCity', 'shipToCity'],
      ['billToState', 'shipToState'],
      ['billToCountry', 'shipToCountry'],
      ['billToPin', 'shipToPin'],
      ['region', 'shipToRegion'],
      ['billToPan', 'shipToPan'],
      ['billToGstin', 'shipToGstin']
    ]
    const copyAll = !changedField ||
      ['billToCountry', 'billToState', 'billToPin'].includes(changedField)
    for (const [sourceName, targetName] of addressFields) {
      if (!copyAll && sourceName !== changedField) continue
      const source = formInput(sourceName)
      const target = formInput(targetName)
      if (source && target) target.value = source.value
    }

    const countryField = fields.find((field) => field.name === 'shipToCountry')
    const stateField = fields.find((field) => field.name === 'shipToState')
    const pinField = fields.find((field) => field.name === 'shipToPin')
    if (!copyAll || !countryField || !stateField) return

    const country = String(formInput('shipToCountry')?.value ?? '')
    const state = String(formInput('billToState')?.value ?? '')
    const pin = String(formInput('billToPin')?.value ?? '')
    const states = country
      ? await loadGeo(countryField, country, state, pin)
      : []
    requestAnimationFrame(() => {
      const selectedState = states.find(
        (option) => option.label === state || String(option.id) === state
      )
      const shipState = formInput(stateField.name)
      if (selectedState && shipState instanceof HTMLSelectElement) {
        shipState.value = String(selectedState.id)
      }
      const shipPin = pinField ? formInput(pinField.name) : null
      if (shipPin) shipPin.value = pin
    })
  }

  const lookupEmployee = async (code: string) => {
    if (!code.trim()) return

    const requestId = ++employeeLookupRequestRef.current
    try {
      setLookupMessage('Searching employee...')

      const data = await getHREmployeeByCode(code.trim())
      if (requestId !== employeeLookupRequestRef.current) return
      setEmployeeName(data.employee_name ?? '')
      setDesignation(data.designation ?? '')
      setDepartment(data.department ?? '')
      setLookupMessage('Employee details loaded.')
    } catch (error) {
      if (requestId !== employeeLookupRequestRef.current) return
      setLookupMessage(
        error instanceof Error
          ? error.message
          : 'Employee details could not be loaded. Please verify the employee code and API connection.'
      )
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setShowReview(true)
  }

  const submitTravellingAdvance = async () => {
    setSubmitting(true)
    setSubmitMessage('')

    const payload = {
      employee_code: employeeCode,
      employee_name: employeeName,
      designation,
      department,
      from_date: fromDate,
      to_date: toDate,
      place_to_be_visited: placeToBeVisited,
      purpose_of_visit: purpose,
      budget_items: budgets
        .filter((row) => row.type.trim())
        .map((row) => ({
          type_of_budget: row.type,
          amount: Number(row.amount) || 0
        })),
      other_expense_type: otherExpenseType,
      other_expense_amount: Number(otherExpenseAmount) || 0,
      total_advance: totalAdvance,
      total_advance_words: totalWords
    }

    try {
      const saved = editingRecordId
        ? await updateHRFormRecord('travelling-advance', editingRecordId, payload)
        : await createHRFormRecord('travelling-advance', payload)
      const record = mapHRFormRecord(saved, records.length)
      setRecords((current) =>
        editingRecordId
          ? current.map((item) => item.id === editingRecordId ? record : item)
          : [...current, record]
      )

      setSubmitMessage(
        editingRecordId
          ? 'Travelling Advance updated successfully.'
          : 'Travelling Advance submitted successfully.'
      )
      setEditingRecordId(null)
      setShowReview(false)
      setEmployeeCode('')
      setEmployeeName('')
      setDesignation('')
      setDepartment('')
      setPlaceToBeVisited('')
      setFromDate('')
      setToDate('')
      setPurpose('')
      setBudgets([{ type: '', amount: '' }])
      setOtherExpenseType('')
      setOtherExpenseAmount('')
    } catch (error) {
      setSubmitMessage(
        error instanceof Error
          ? `Submit failed: ${error.message}`
          : 'Submit failed. Check the backend API.'
      )
    } finally {
      setSubmitting(false)
    }
  }

const getInputForRow = (rowId: string, fieldName: string) =>
  formRef.current?.querySelector<HTMLInputElement | HTMLSelectElement>(
    `[name="inventoryItem_${rowId}_${fieldName}"]`
  )

  useEffect(() => {
    if (!initialValues) return

    fieldsRef.current.forEach((field) => {
      const input = formInput(field.name)
      const value = initialValues.fields[field.name]
      if (input instanceof HTMLSelectElement && value !== undefined) {
        input.value = value
      }
    })

    inventoryItemRows.forEach((row, index) => {
      const values = initialValues.items[index]
      if (!values) return
      itemFieldsRef.current.forEach((field) => {
        const input = getInputForRow(row.id, field.name)
        const value = values[field.name]
        if (input instanceof HTMLSelectElement && value !== undefined) {
          input.value = value
        }
      })
    })
  }, [initialValues, inventoryItemRows, lookupOptions])

  const calculateFormValues = useCallback((
    form: HTMLFormElement,
    aggregateQuotationTotals = false
  ) => {
  const getElement = (name: string) =>
    Array.from(form.elements).find(
      (element) =>
        'name' in element &&
        String(element.name).toLowerCase() === name.toLowerCase()
    ) as HTMLInputElement | undefined
  const getValue = (name: string) => {
    const input = getElement(name)
    return Number(input?.value || 0)
  }

  const setValue = (name: string, value: number, precision = 2) => {
    const input = form.elements.namedItem(name) as HTMLInputElement | null
    if (input) input.value = value.toFixed(precision)
  }

  const elements = Array.from(form.elements) as HTMLInputElement[]

  if (isMRNPage || isDeliveryChallanOutward || isDeliveryChallanInward) {
    const prefixes = new Set(
      elements
        .map((input) =>
          input.name.replace(/_(quantity|rate|amount|gst|totalAmount)$/i, '')
        )
        .filter((name) => name !== '')
    )
    let itemAmount = 0
    let itemGst = 0
    prefixes.forEach((prefix) => {
      const quantity = getValue(`${prefix}_quantity`)
      const rate = getValue(`${prefix}_rate`)
      const gstRate = getValue(`${prefix}_gst`)
      const amount = quantity * rate
      const gst = amount * gstRate / 100
      setValue(`${prefix}_amount`, amount)
      setValue(`${prefix}_tax`, gst)
      setValue(`${prefix}_totalAmount`, amount + gst)
      itemAmount += amount
      itemGst += gst
    })
    setValue('total', itemAmount)
    setValue('gst', itemGst)
    setValue('grandTotal', itemAmount + itemGst)
    return
  }

  if (isIndentPage) {
    const totalQuantity = elements
      .filter(
        (input) =>
          input.name.startsWith('inventoryItem_') &&
          input.name.endsWith('_quantity')
      )
      .reduce((sum, input) => sum + Number(input.value || 0), 0)
    setValue('total', totalQuantity)
    elements
      .filter(
        (input) =>
          input.name.startsWith('inventoryItem_') &&
          input.name.endsWith('_totalQuantity')
      )
      .forEach((input) => {
        input.value = totalQuantity.toFixed(2)
      })
  }

  if (isGoodsIssuePage) {
    const totalQuantity = elements
      .filter(
        (input) =>
          input.name.startsWith('inventoryItem_') &&
          input.name.endsWith('_quantity')
      )
      .reduce((sum, input) => sum + Number(input.value || 0), 0)
    setValue('totalQuantity', totalQuantity, 3)
  }
  if (isGoodsIssueSalePage) {
    const totalQuantity = elements
      .filter(
        (input) =>
          input.name.startsWith('inventoryItem_') &&
          input.name.endsWith('_quantity')
      )
      .reduce((sum, input) => sum + Number(input.value || 0), 0)
    setValue('totalQuantity', totalQuantity, 3)
  }

  const prefixes = new Set(
    elements
      .map((input) => input.name.replace(/_(quantity|rate|value|amount|gst|gstrate|tax|totalAmount)$/i, ''))
      .filter((name) => name !== '')
  )

  if (!isGoodsIssueSalePage) prefixes.forEach((prefix) => {
    const quantity = getValue(`${prefix}_quantity`)
    const rate = getValue(`${prefix}_rate`)
    const amountField = 'amount'

    if (
      elements.some((input) => input.name === `${prefix}_quantity`) &&
      elements.some((input) => input.name === `${prefix}_rate`) &&
      elements.some((input) => input.name === `${prefix}_${amountField}`)
    ) {
      const amount = quantity * rate
      const gstRate = getValue(`${prefix}_gstrate`)
      const gst = amount * gstRate / 100
      const grandTotal = amount + gst

      setValue(`${prefix}_${amountField}`, amount)
      setValue(`${prefix}_gst`, gst)
      setValue(`${prefix}_tax`, gst)
      setValue(`${prefix}_totalAmount`, grandTotal)
    }
  })

  if (aggregateQuotationTotals || isInvoiceForGoods || title === 'Gate Entry') {
    const amountField = 'amount'
    const itemAmount = elements
      .filter((input) =>
        input.name.startsWith('inventoryItem_') &&
        input.name.endsWith(`_${amountField}`)
      )
      .reduce((sum, input) => sum + Number(input.value || 0), 0)
    const itemGst = elements
      .filter((input) =>
        input.name.startsWith('inventoryItem_') &&
        input.name.endsWith('_gst')
      )
      .reduce((sum, input) => sum + Number(input.value || 0), 0)
    setValue('total', itemAmount)
    setValue('gst', itemGst)
    setValue('grandTotal', itemAmount + itemGst)
  }
}, [
  isIndentPage,
  isGoodsIssuePage,
  isGoodsIssueSalePage,
  isInvoiceForGoods,
  isMRNPage,
  isDeliveryChallanOutward,
  isDeliveryChallanInward,
  title
])

  useEffect(() => {
    if (
      (isIndentPage || isDeliveryChallanInward || isGoodsIssuePage || isGoodsIssueSalePage) &&
      formRef.current
    ) {
      calculateFormValues(formRef.current)
    }
  }, [
    inventoryItemRows,
    isIndentPage,
    isGoodsIssuePage,
    isGoodsIssueSalePage,
    isGateEntryPage,
    isMRNPage,
    isDeliveryChallanOutward,
    isDeliveryChallanInward,
    calculateFormValues
  ])

  const renderDynamicField = (
    field: ModulePageField,
    rowId: string,
    sectionName: string,
    rowIndex?: number
  ) => {
    const inputId = `${sectionName}-${rowId}-${field.name}`
    const inputName = `${sectionName}_${rowId}_${field.name}`
    const initialValue =
      inventoryItemRows.find((row) => row.id === rowId)?.values?.[field.name] ?? ''
    const isGoodsIssueItemField =
      isGoodsIssuePage && field.name === 'item'
    const isGoodsIssueSaleItemField =
      isGoodsIssueSalePage && field.name === 'item'

    return (
      <div className={
        isQuotationComparison
          ? 'col-12 p-1'
          : isIndentPage
            ? 'col-md-3'
            : isGoodsIssuePage || isGoodsIssueSalePage
              ? field.columnClass ?? 'col-md-6'
              : 'col-md-6'
      } key={inputId}>
        <label className={isQuotationComparison ? 'form-label small mb-1' : 'form-label'} htmlFor={inputId}>
          {field.label}
        </label>

        {field.type === 'select' &&
        (field.lookup === 'pincodes' ||
          (module === 'inventory' &&
            (field.name === 'vendorName' ||
              field.name === 'transporterName' ||
              field.name === 'vehicleNumber'))) ? (
          <>
            <input
              className={isQuotationComparison ? 'form-control form-control-sm' : 'form-control'}
              id={inputId}
              name={inputName}
              list={`${inputId}-options`}
              required={field.required ?? !isCandidateEnquiry}
              readOnly={field.readOnly}
              defaultValue={
                module === 'inventory' && field.name === 'vendorName'
                  ? (lookupOptions.vendors?.find(
                      (option) => String(option.id) === String(initialValue)
                    )?.label ?? initialValue)
                  : (initialValue || field.defaultValue)
              }
              onChange={
                module === 'inventory' && field.name === 'vendorName'
                  ? async (event) => {
                      const value = event.currentTarget.value
                      const option = lookupOptions.vendors?.find(
                        (candidate) =>
                          candidate.label === value ||
                          String(candidate.id) === value
                      )
                      if (option) await fillGateVendor(String(option.id))
                    }
                  : module === 'inventory' &&
                    (field.name === 'transporterName' ||
                      field.name === 'vehicleNumber')
                    ? async (event) => {
                        const value = event.currentTarget.value
                        if (value) {
                          await fillDeliveryTransport(
                            value,
                            field.name as 'transporterName' | 'vehicleNumber'
                          )
                        }
                      }
                    : undefined
              }
            />
            <datalist id={`${inputId}-options`}>
              {(lookupOptions[`field:${inputName}`] ?? lookupOptions[field.lookup ?? ''])?.map(
                (option) => (
                  <option
                    key={option.id}
                    value={
                      module === 'inventory' && field.name === 'vendorName'
                        ? option.label
                        : option.id
                    }
                  >
                    {option.label}
                  </option>
                )
              )}
            </datalist>
          </>
        ) : field.type === 'select' ? (
          <select
            className={isQuotationComparison ? 'form-select form-select-sm' : 'form-select'}
            id={inputId}
            name={inputName}
            required={field.required ?? !isCandidateEnquiry}
            disabled={field.readOnly}
            value={
              isIndentPage && field.name === 'item'
                ? indentItemSelections[rowId] ?? ''
                : isGoodsIssueItemField
                  ? goodsIssueItemSelections[rowId] ?? ''
                  : isGoodsIssueSaleItemField
                    ? goodsIssueSaleItemSelections[rowId] ?? ''
                : isQuotationComparison
                  ? initialValue
                  : undefined
            }
            defaultValue={
              isQuotationComparison
                ? undefined
                : (isIndentPage || isGoodsIssueItemField || isGoodsIssueSaleItemField) && field.name === 'item'
                  ? undefined
                  : initialValue
            }
            onChange={async (event) => {
              if (isGoodsIssueItemField) {
                const selectedId = event.currentTarget.value
                const selectedItem = goodsIssueIndentItems.find(
                  (item) => item.id === selectedId
                )
                setGoodsIssueItemSelections((current) => ({
                  ...current,
                  [rowId]: selectedId
                }))
                const descriptionInput = getInputForRow(
                  rowId,
                  'itemDescription'
                )
                const quantityInput = getInputForRow(rowId, 'quantity')
                if (descriptionInput) {
                  descriptionInput.value = selectedItem?.itemDescription ?? ''
                }
                if (quantityInput) {
                  quantityInput.value = selectedItem?.quantity ?? ''
                }
                if (event.currentTarget.form) {
                  calculateFormValues(event.currentTarget.form)
                }
              }
              if (isGoodsIssueSaleItemField) {
                const selectedId = event.currentTarget.value
                const selectedItem = goodsIssueProformaItems.find(
                  (item) => item.id === selectedId
                )
                setGoodsIssueSaleItemSelections((current) => ({
                  ...current,
                  [rowId]: selectedId
                }))
                if (selectedItem) {
                  const values: Record<string, string> = {
                    description: selectedItem.description,
                    quantity: selectedItem.quantity,
                    rate: selectedItem.rate,
                    amount: selectedItem.amount,
                    gstRate: selectedItem.gstRate,
                    hsn: selectedItem.hsn,
                    uom: selectedItem.uom
                  }
                  Object.entries(values).forEach(([name, value]) => {
                    const input = getInputForRow(rowId, name)
                    if (input) input.value = value
                  })
                }
                if (event.currentTarget.form) {
                  calculateFormValues(event.currentTarget.form)
                }
              }
              if (
                module === 'ar' &&
                title === 'Quotation' &&
                field.name === 'item' &&
                event.currentTarget.value
              ) {
                try {
                  const stockItem = await getModuleFormRecord(
                    'inventory',
                    'stock-items',
                    event.currentTarget.value
                  )
                  const specificationInput = getInputForRow(rowId, 'specification')
                  if (specificationInput) {
                    specificationInput.value = String(stockItem.payload.description ?? '')
                  }
                } catch (stockItemError) {
                  setError(
                    stockItemError instanceof Error
                      ? `Unable to load the selected item's description: ${stockItemError.message}`
                      : "Unable to load the selected item's description."
                  )
                }
              }
              if (
                isQuotationComparison &&
                field.name === 'vendorname'
              ) {
                const selectedVendor = event.currentTarget.value
                setInventoryItemRows((current) =>
                  current.map((row) =>
                    row.id === rowId
                      ? {
                          ...row,
                          values: {
                            ...row.values,
                            vendorname: selectedVendor
                          }
                        }
                      : row
                  )
                )
                setQuotationComparisonRevision((current) => current + 1)
              }
              const kind = geoKind(field)
              const countryField =
                kind === 'country'
                  ? field
                  : itemFields.find(
                      (candidate) =>
                        geoKind(candidate) === 'country' &&
                        geoPrefix(candidate) === geoPrefix(field)
                    )
              const stateField = itemFields.find(
                (candidate) =>
                  geoKind(candidate) === 'state' &&
                  geoPrefix(candidate) === geoPrefix(field)
              )
              const pinField = itemFields.find(
                (candidate) =>
                  geoKind(candidate) === 'pin' &&
                  geoPrefix(candidate) === geoPrefix(field)
              )
              if (kind === 'country' && stateField?.lookup) {
                const stateInput = getInputForRow(rowId, stateField.name)
                const pinInput = pinField
                  ? getInputForRow(rowId, pinField.name)
                  : null
                if (stateInput) stateInput.value = ''
                if (pinInput) pinInput.value = ''
                getModuleFormLookups(module, stateField.lookup, {
                  country_id: event.currentTarget.value
                })
                  .then((states) =>
                    setLookupOptions((current) => ({
                      ...current,
                      [`field:${sectionName}_${rowId}_${stateField.name}`]: states,
                      ...(pinField
                        ? {
                            [`field:${sectionName}_${rowId}_${pinField.name}`]: []
                          }
                        : {})
                    }))
                  )
                  .catch((error) =>
                    setError(
                      error instanceof Error
                        ? error.message
                        : 'Unable to load states.'
                    )
                  )
              }
              if (kind === 'state' && countryField && pinField?.lookup) {
                const countryValue =
                  getInputForRow(rowId, countryField.name)?.value ?? ''
                const pinInput = getInputForRow(rowId, pinField.name)
                if (pinInput) pinInput.value = ''
                getModuleFormLookups(module, pinField.lookup, {
                  country_id: countryValue,
                  state_name: event.currentTarget.value
                })
                  .then((pincodes) =>
                    setLookupOptions((current) => ({
                      ...current,
                      [`field:${sectionName}_${rowId}_${pinField.name}`]: pincodes
                    }))
                  )
                  .catch((error) =>
                    setError(
                      error instanceof Error
                        ? error.message
                        : 'Unable to load pincodes.'
                    )
                  )
              }
              if (
                module === 'purchase' &&
                field.name === 'vendorname' &&
                event.currentTarget.value
              ) {
                const vendorId = event.currentTarget.value
                getPurchaseRecords('vendors')
                  .then(async (vendors) => {
                    const vendor = vendors.find(
                      (record) => String(record.id) === vendorId
                    )
                    if (!vendor) return
                    const values: Record<string, string> = {
                      streetNumber: vendor.payload.streetNumber ?? '',
                      streetName: vendor.payload.streetName ?? '',
                      city: vendor.payload.city ?? '',
                      state: vendor.payload.state ?? '',
                      country: vendor.payload.country ?? '',
                      zipcode: vendor.payload.zipcode ?? ''
                    }
                    for (const [name, value] of Object.entries(values)) {
                      const input = getInputForRow(rowId, name)
                      if (input) input.value = value
                    }
                    const countryInput = getInputForRow(rowId, 'country')
                    const countryOption = lookupOptions.countries?.find(
                      (option) =>
                        option.label === values.country ||
                        String(option.id) === values.country
                    )
                    if (countryInput && countryOption) {
                      countryInput.value = String(countryOption.id)
                    }
                    if (countryOption) {
                      const states = await getModuleFormLookups(
                        module,
                        'states',
                        { country_id: countryOption.id }
                      )
                      setLookupOptions((current) => ({
                        ...current,
                        [`field:inventoryItem_${rowId}_state`]: states
                      }))
                      const stateInput = getInputForRow(rowId, 'state')
                      const stateOption = states.find(
                        (option) =>
                          option.label === values.state ||
                          String(option.id) === values.state
                      )
                      if (stateInput && stateOption) {
                        stateInput.value = String(stateOption.id)
                      }
                      if (stateOption) {
                        const pincodes = await getModuleFormLookups(
                          module,
                          'pincodes',
                          {
                            country_id: countryOption.id,
                            state_name: stateOption.label
                          }
                        )
                        setLookupOptions((current) => ({
                          ...current,
                          [`field:inventoryItem_${rowId}_zipcode`]: pincodes
                        }))
                        const pinInput = getInputForRow(rowId, 'zipcode')
                        const pinOption = pincodes.find(
                          (option) =>
                            option.label === values.zipcode ||
                            String(option.id) === values.zipcode
                        )
                        if (pinInput && pinOption) {
                          pinInput.value = String(pinOption.id)
                        }
                      }
                    }
                  })
                  .catch((error) => {
                    setError(
                      error instanceof Error
                        ? error.message
                        : 'Unable to load vendor details.'
                    )
                  })
              }
              if (
                ((module === 'ar' &&
                  (isInvoiceForGoods || title === 'Proforma Invoice')) ||
                  module === 'purchase') &&
                field.name.toLowerCase() === 'item' &&
                event.currentTarget.value
              ) {
                const selectedId = event.currentTarget.value

                getModuleFormRecord('inventory', 'stock-items', selectedId)
                  .then(async (record) => {
                    const data = record.payload as unknown as Record<string, unknown>

                    const setValue = (names: string[], value: unknown) => {
                      if (value == null) return
                      const target = itemFields.find((f) =>
                        names.includes(f.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
                      )
                      if (target) {
                        const input = getInputForRow(rowId, target.name)
                        if (input) input.value = String(value ?? '')
                      }
                    }

                    setValue(
                      ['description', 'itemdescription'],
                      data.description ??
                        data.nameOfItem ??
                        data.name ??
                        data.item_name
                    )
                    setValue(
                      ['hsn', 'hsncode'],
                      data.hsn_code ??
                        data.hsn ??
                        data.hsnSac
                    )
                    const unitValue = data.unitOfMeasurement ?? data.uom ?? data.unit
                    const unitLabel = lookupOptions.units?.find(
                      (option) => String(option.id) === String(unitValue)
                    )?.label
                    let resolvedUnit = unitLabel
                    if (!resolvedUnit && unitValue != null) {
                      try {
                        const unit = await getModuleFormRecord(
                          'inventory',
                          'units',
                          String(unitValue)
                        )
                        resolvedUnit = String(
                          unit.payload.symbol ??
                            unit.payload.formalName ??
                            unitValue
                        )
                      } catch (error) {
                        console.error('Unit fetch failed:', error)
                      }
                    }
                    setValue(['uom', 'unitofmeasure'], resolvedUnit ?? unitValue)
                    setValue(['rate', 'unitrate'], data.rate ?? data.sales_rate ?? data.price)
                    setValue(['gst', 'taxrate', 'gstrate'], data.gstRate ?? data.gst_rate ?? data.tax_rate)
                    setValue(['grandtotal', 'totalamount'], data.total_amount ?? data.amount)
                  })
                  .catch((error) => console.error('Stock item fetch failed:', error))
              }
              if (isIndentPage && field.name === 'item') {
                setIndentItemSelections((current) => ({
                  ...current,
                  [rowId]: event.currentTarget.value
                }))
              }
              if (
                isDeliveryChallanOutward &&
                field.name === 'vendorInvoiceNumber'
              ) {
                void fillDeliveryInvoice(rowId, event.currentTarget.value)
              }
              if (
                isDeliveryChallanInward &&
                field.name === 'vendorInvoiceNumber'
              ) {
                void fillDeliveryInwardInvoice(rowId, event.currentTarget.value)
              }
              if (isCandidateEnquiry && field.name === 'employmentType') {
                setEmploymentType(event.currentTarget.value)
              }
            }}
          >
            <option value="" disabled>
              Select {field.label.toLowerCase()}
            </option>
            {isGoodsIssueSaleItemField
              ? goodsIssueProformaItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.item}
                  </option>
                ))
              : isGoodsIssueItemField
              ? goodsIssueIndentItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.item}
                  </option>
                ))
              : field.lookup
              ? (lookupOptions[`field:${inputName}`] ??
                  lookupOptions[`field:${field.name}`] ??
                  lookupOptions[field.lookup])?.map((option) => (
                  <option
                    key={option.id}
                    value={option.id}
                    style={
                      module === 'gl' && field.lookup === 'groups'
                        ? { fontWeight: isDefaultGLGroupOption(option) ? 700 : 400 }
                        : module === 'inventory' &&
                            field.lookup === 'stock-groups' &&
                            isDefaultStockGroup(option.label)
                          ? { fontWeight: 700 }
                          : undefined
                    }
                  >
                    {option.label}
                  </option>
                ))
              : field.options?.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea
            className={isQuotationComparison ? 'form-control form-control-sm' : 'form-control'}
            id={inputId}
            name={inputName}
            required={field.required ?? !isCandidateEnquiry}
            readOnly={field.readOnly}
            value={
              isQuotationComparison && field.name === 'gstRate'
                ? initialValue || field.defaultValue
                : undefined
            }
            defaultValue={
              isQuotationComparison && field.name === 'gstRate'
                ? undefined
                : field.name === 'serialNumber' &&
                    isInvoiceForGoods &&
                    rowIndex != null
                  ? String(rowIndex + 1)
                  : initialValue || field.defaultValue
            }
            rows={3}
          />
        ) : (
          <input
            className={isQuotationComparison ? 'form-control form-control-sm' : 'form-control'}
            id={inputId}
            name={inputName}
            type={field.type ?? 'text'}
            required={field.required ?? !isCandidateEnquiry}
            readOnly={field.readOnly}
            value={
              isQuotationComparison && field.name === 'gstRate'
                ? initialValue || field.defaultValue
                : undefined
            }
            defaultValue={
              isQuotationComparison && field.name === 'gstRate'
                ? undefined
                : field.name === 'serialNumber' &&
                    isInvoiceForGoods &&
                    rowIndex != null
                  ? String(rowIndex + 1)
                  : initialValue || field.defaultValue
            }
            onInput={(event) => {
              if (
                isQuotationComparison &&
                field.name === 'gstRate' &&
                event.currentTarget.form
              ) {
                calculateFormValues(event.currentTarget.form, true)
                setQuotationComparisonRevision((current) => current + 1)
              }
            }}
            onChange={(e) => {
              const form = e.currentTarget.form
if (form) {
  calculateFormValues(
    form,
    title === 'Quotation' || title === 'Quotation Comparison'
  )
}
  const input = e.currentTarget

  const normalizedFieldName = field.name.toLowerCase().replace(/[^a-z0-9]/g, '')

if (
  field.uppercase ||
  normalizedFieldName.includes('pan') ||
  normalizedFieldName.includes('gstin')
) {
  input.value = input.value.toUpperCase()
}

  if (!isGoodsIssueSalePage && ['quantity', 'rate', 'gstRate'].includes(field.name)) {
    const prefix = inputName.replace(/_(quantity|rate|gstRate|amount)$/, '')
    const form = input.form

    const quantity = Number(
      (form?.elements.namedItem(`${prefix}_quantity`) as HTMLInputElement)?.value || 0
    )
    const rate = Number(
      (form?.elements.namedItem(`${prefix}_rate`) as HTMLInputElement)?.value || 0
    )

    const amount = form?.elements.namedItem(`${prefix}_amount`) as HTMLInputElement
    if (amount) amount.value = String(quantity * rate)
  }
  if (
    title === 'Quotation Comparison' &&
    ['quantity', 'rate', 'gstRate'].includes(field.name)
  ) {
    setQuotationComparisonRevision((current) => current + 1)
  }
}}

          />
        )}
      </div>
    )
  }

  const renderComparisonField = (
    fieldName: string,
    rowId: string,
    rowIndex: number
  ) => {
    const field = itemFields.find((candidate) => candidate.name === fieldName)
    return field
      ? renderDynamicField(field, rowId, 'inventoryItem', rowIndex)
      : null
  }

  const quotationVendorGroups = isQuotationComparison
    ? inventoryItemRows.reduce<Array<{ key: string; rows: DynamicRow[] }>>(
        (groups, row) => {
          const vendorName =
            getInputForRow(row.id, 'vendorname')?.value ??
            row.values?.vendorname ??
            ''
          const key = vendorName.trim() || `__row_${row.id}`
          const group = groups.find((candidate) => candidate.key === key)
          if (group) group.rows.push(row)
          else groups.push({ key, rows: [row] })
          return groups
        },
        []
      )
    : []

  const lowestRateRowIds = new Set<string>()
  const maxProductCount = Math.max(
    0,
    ...quotationVendorGroups.map((group) => group.rows.length)
  )
  for (let productIndex = 0; productIndex < maxProductCount; productIndex += 1) {
    let lowestRate = Infinity
    let lowestRowId = ''
    quotationVendorGroups.forEach((group) => {
      const row = group.rows[productIndex]
      if (!row) return
      const value =
        getInputForRow(row.id, 'rate')?.value ??
        row.values?.rate ??
        ''
      const rate = Number(value)
      if (value && Number.isFinite(rate) && rate > 0 && rate < lowestRate) {
        lowestRate = rate
        lowestRowId = row.id
      }
    })
    if (lowestRowId) lowestRateRowIds.add(lowestRowId)
  }

  const quotationVendorTotals = quotationVendorGroups.map((group) => {
    const tax = group.rows.reduce((sum, row) => {
      const value =
        getInputForRow(row.id, 'tax')?.value ??
        row.values?.tax ??
        '0'
      return sum + (Number(value) || 0)
    }, 0)
    const total = group.rows.reduce((sum, row) => {
      const value =
        getInputForRow(row.id, 'totalAmount')?.value ??
        row.values?.totalAmount ??
        '0'
      return sum + (Number(value) || 0)
    }, 0)
    return { key: group.key, tax, total }
  })
  const lowestQuotationTotal = Math.min(
    ...quotationVendorTotals
      .filter((vendor) => vendor.total > 0)
      .map((vendor) => vendor.total)
  )
  const lowestTotalVendorKey =
    lowestQuotationTotal !== Infinity
      ? quotationVendorTotals.find(
          (vendor) => vendor.total === lowestQuotationTotal
        )?.key
      : undefined

  const addQuotationItem = (vendorKey: string) => {
    const group = quotationVendorGroups.find(
      (candidate) => candidate.key === vendorKey
    )
    const sourceRow = group?.rows[0]
    if (!sourceRow) return
    const vendorValues = Object.fromEntries(
      itemFields
        .filter((field) =>
          ![
            'item',
            'description',
            'quantity',
            'uom',
            'rate',
            'gstRate',
            'amount',
            'tax',
            'totalAmount'
          ].includes(field.name)
        )
        .map((field) => [
          field.name,
          getInputForRow(sourceRow.id, field.name)?.value ??
            sourceRow.values?.[field.name] ??
            ''
        ])
    )
    setInventoryItemRows((current) => {
      const sourceIndex = current.findIndex((row) => row.id === sourceRow.id)
      const insertIndex =
        sourceIndex >= 0 ? sourceIndex + group.rows.length : current.length
      const next = [...current]
      next.splice(insertIndex, 0, {
        id: crypto.randomUUID(),
        values: {
          ...vendorValues,
          gstRate: '18'
        }
      })
      return next
    })
  }

  const editRecord = (record: PageRecord) => {
    if (isGLGroupPage) {
      const parentId = glGroupParentId(record)
      setSelectedGLMainGroupId(parentId)
      setSelectedGLSubgroupId(parentId ? record.id : '')
    }
    if (isCandidateEnquiry && record.data) {
      const pendingValues: Record<string, string> = {}
      fields.forEach((field, index) => {
        if (!dynamicFieldIndexes.has(index) && field.type !== 'file') {
          pendingValues[field.name] = record.values[field.name] ?? ''
        }
      })

      const qualificationDetails = Array.isArray(record.data.qualification_details)
        ? record.data.qualification_details
        : []
      const qualificationIds = qualificationDetails.length
        ? qualificationDetails.map(() => crypto.randomUUID())
        : [crypto.randomUUID()]
      qualificationDetails.forEach((item, index) => {
        if (typeof item !== 'object' || item === null) return
        const detail = item as Record<string, unknown>
        const rowId = qualificationIds[index]
        pendingValues[`qualification_${rowId}_highestQualification`] =
          String(detail.highest_qualification ?? '')
        pendingValues[`qualification_${rowId}_yearOfPassing`] =
          String(detail.year_of_pass ?? '')
        pendingValues[`qualification_${rowId}_attachDocuments`] =
          String(detail.document ?? '')
      })

      const employmentDetails = Array.isArray(record.data.previous_employment_details)
        ? record.data.previous_employment_details
        : []
      const employmentIds = employmentDetails.length
        ? employmentDetails.map(() => crypto.randomUUID())
        : [crypto.randomUUID()]
      employmentDetails.forEach((item, index) => {
        if (typeof item !== 'object' || item === null) return
        const detail = item as Record<string, unknown>
        const rowId = employmentIds[index]
        const detailValues: Record<string, unknown> = {
          previousEmployer: detail.employer_name,
          previousDesignation: detail.position,
          previousDepartment: detail.department,
          previousWorkingFrom: detail.working_from,
          previousRelievedOn: detail.relieved_on,
          previousCTC: detail.ctc,
          previousTakeHome: detail.take_home,
          previousResponsibilities: detail.responsibilities,
          previousEmployerDocuments: detail.documents
        }
        Object.entries(detailValues).forEach(([name, value]) => {
          pendingValues[`previousEmployment_${rowId}_${name}`] = String(value ?? '')
        })
      })

      setQualificationRows(qualificationIds.map((id) => ({ id })))
      setPreviousEmploymentRows(employmentIds.map((id) => ({ id })))
      setEmploymentType(record.values.employmentType ?? '')
      setPendingFormValues(pendingValues)
    } else if (isTravellingAdvance && record.data) {
      const payload = record.data
      setEmployeeCode(String(payload.employee_code ?? ''))
      setEmployeeName(String(payload.employee_name ?? ''))
      setDesignation(String(payload.designation ?? ''))
      setDepartment(String(payload.department ?? ''))
      setFromDate(String(payload.from_date ?? ''))
      setToDate(String(payload.to_date ?? ''))
      setPlaceToBeVisited(String(payload.place_to_be_visited ?? ''))
      setPurpose(String(payload.purpose_of_visit ?? ''))
      setOtherExpenseType(String(payload.other_expense_type ?? ''))
      setOtherExpenseAmount(String(payload.other_expense_amount ?? ''))
      const items = Array.isArray(payload.budget_items) ? payload.budget_items : []
      const restoredBudgets = items.flatMap((item) => {
        if (typeof item !== 'object' || item === null) return []
        const detail = item as Record<string, unknown>
        return [{
          type: String(detail.type_of_budget ?? ''),
          amount: String(detail.amount ?? '')
        }]
      })
      setBudgets(restoredBudgets.length ? restoredBudgets : [{ type: '', amount: '' }])
    } else {
      const form = formRef.current
      if (!form) return
      // Load dependent lists for every address group before restoring saved selects.
      void (async () => {
        for (const countryField of fields.filter(field => geoKind(field) === 'country' && field.lookup)) {
          const country = record.values[countryField.name] ?? ''
          if (!country) continue
          const stateField = geoField(countryField, 'state')
          const pinField = geoField(countryField, 'pin')
          await loadGeo(countryField, country,
            stateField ? record.values[stateField.name] ?? '' : '',
            pinField ? record.values[pinField.name] ?? '' : '')
        }
        // Select options now include saved state/PIN values.
        setPendingFormValues(previous => ({ ...(previous ?? {}), ...record.values }))
        window.setTimeout(() => {
          for (const countryField of fields.filter(field => geoKind(field) === 'country')) {
            selectSavedValue(countryField, record.values[countryField.name] ?? '')
            const stateField = geoField(countryField, 'state')
            const pinField = geoField(countryField, 'pin')
            if (stateField) {
              selectSavedValue(stateField, record.values[stateField.name] ?? '')
            }
            if (pinField) {
              selectSavedValue(pinField, record.values[pinField.name] ?? '')
            }
          }
        }, 0)
      })()
      setConditionalValues(normalizeConditionalValues(fields, record.values, lookupOptions))
      if (isInventoryDetailForm && record.data) {
        const collectionName =
          module === 'purchase' && title === 'Vendor Registration'
            ? 'addresses'
            : 'items'
        const storedItems = Array.isArray(record.data[collectionName])
          ? record.data[collectionName].filter(
              (item): item is Record<string, unknown> =>
                typeof item === 'object' && item !== null
            )
          : []
        const itemIds = storedItems.length
          ? storedItems.map(() => crypto.randomUUID())
          : [crypto.randomUUID()]
        const itemValues: Record<string, string> = {}
        const itemSelections: Record<string, string> = {}
        storedItems.forEach((item, index) => {
          itemFields.forEach((field) => {
            const value =
              item[field.name] ??
              (isVendorRegistration && index === 0
                ? record.values[field.name] ?? record.data?.[field.name]
                : undefined) ??
              (isQuotationComparison &&
                ['deliveryterms', 'paymentterms', 'additionalTerms&Conditions']
                  .includes(field.name)
                ? record.values[field.name]
                : undefined)
            itemValues[`inventoryItem_${itemIds[index]}_${field.name}`] =
              value === null || value === undefined ? '' : String(value)
          })
          if (isIndentPage) {
            itemSelections[itemIds[index]] = String(item.item ?? '')
          }
        })
        void (async () => {
          const countryField = itemFields.find(
            (field) => geoKind(field) === 'country'
          )
          const stateField = countryField
            ? itemFields.find(
                (field) =>
                  geoKind(field) === 'state' &&
                  geoPrefix(field) === geoPrefix(countryField)
              )
            : undefined
          const pinField = countryField
            ? itemFields.find(
                (field) =>
                  geoKind(field) === 'pin' &&
                  geoPrefix(field) === geoPrefix(countryField)
              )
            : undefined
          for (let index = 0; index < storedItems.length; index += 1) {
            const item = storedItems[index]
            if (!countryField || !stateField?.lookup) continue
            const country = String(item[countryField.name] ?? '')
            if (!country) continue
            const countryOption = lookupOptions[countryField.lookup ?? 'countries']?.find(
              (option) =>
                String(option.id) === country || option.label === country
            )
            const countryId = String(countryOption?.id ?? country)
            const states = await getModuleFormLookups(
              module,
              stateField.lookup,
              { country_id: countryId }
            )
            const state = String(item[stateField.name] ?? '')
            const stateOption = states.find(
              (option) =>
                String(option.id) === state || option.label === state
            )
            let pincodes: ModuleFormLookup[] = []
            if (pinField?.lookup && stateOption) {
              pincodes = await getModuleFormLookups(
                module,
                pinField.lookup,
                {
                  country_id: countryId,
                  state_name: stateOption.label
                }
              )
            }
            const rowId = itemIds[index]
            setLookupOptions((current) => ({
              ...current,
              [`field:inventoryItem_${rowId}_${stateField.name}`]: states,
              ...(pinField
                ? {
                    [`field:inventoryItem_${rowId}_${pinField.name}`]: pincodes
                  }
                : {})
            }))
          }
        })()
        setInventoryItemRows(
          itemIds.map((id, index) => ({
            id,
            ...(isInvoiceForGoods
              ? {
                  values: {
                    inventoryIssueId: String(
                      storedItems[index]?.inventoryIssueId ?? ''
                    )
                  }
                }
              : {})
          }))
        )
        if (isVendorRegistration && !storedItems.length) {
          itemFields.forEach((field) => {
            const value = record.values[field.name] ?? record.data?.[field.name]
            if (value !== null && value !== undefined) {
              itemValues[`inventoryItem_${itemIds[0]}_${field.name}`] =
                String(value)
            }
          })
        }
        if (
          module === 'purchase' &&
          title === 'Vendor Registration' &&
          secondaryItemFieldsRef.current.length > 0
        ) {
          const storedBankAccounts = Array.isArray(record.data.bankAccounts)
            ? record.data.bankAccounts.filter(
                (item): item is Record<string, unknown> =>
                  typeof item === 'object' && item !== null
              )
            : []
          const bankIds = storedBankAccounts.length
            ? storedBankAccounts.map(() => crypto.randomUUID())
            : [crypto.randomUUID()]
          const bankValues: Record<string, string> = {}
          storedBankAccounts.forEach((item, index) => {
            secondaryItemFieldsRef.current.forEach((field) => {
              const value = item[field.name]
              bankValues[`secondaryInventoryItem_${bankIds[index]}_${field.name}`] =
                value === null || value === undefined ? '' : String(value)
            })
          })
          setSecondaryInventoryItemRows(bankIds.map((id) => ({ id })))
          setPendingFormValues((current) => ({
            ...(current ?? record.values),
            ...itemValues,
            ...bankValues
          }))
          return
        }
        if (isIndentPage) setIndentItemSelections(itemSelections)
        if (isGoodsIssuePage && record.values.indentId) {
          void getModuleFormRecord(
            'inventory',
            'indents',
            record.values.indentId
          ).then((indent) => {
            const indentItems = goodsIssueIndentItemsFromPayload(indent.payload)
            const selections: Record<string, string> = {}
            storedItems.forEach((storedItem, index) => {
              const name = String(storedItem.item ?? '').trim()
              const description = String(storedItem.itemDescription ?? '')
              let option = indentItems.find(
                (candidate) =>
                  candidate.item === name &&
                  candidate.itemDescription === description &&
                  !Object.values(selections).includes(candidate.id)
              )
              option ??= indentItems.find(
                (candidate) =>
                  candidate.item === name &&
                  !Object.values(selections).includes(candidate.id)
              )
              if (!option && name) {
                option = {
                  id: `saved-${index}`,
                  item: name,
                  itemDescription: description,
                  quantity: String(storedItem.quantity ?? '')
                }
                indentItems.push(option)
              }
              if (option) {
                selections[itemIds[index]] = option.id
                itemValues[`inventoryItem_${itemIds[index]}_item`] = option.id
              }
            })
            setGoodsIssueIndentItems(indentItems)
            setGoodsIssueItemSelections(selections)
            setPendingFormValues({ ...record.values, ...itemValues })
          }).catch((indentError) => {
            setError(
              indentError instanceof Error
                ? `Unable to load the selected Indent: ${indentError.message}`
                : 'Unable to load the selected Indent.'
            )
            setPendingFormValues({ ...record.values, ...itemValues })
          })
        } else if (isGoodsIssueSalePage && record.values.saleNumber) {
          const savedOptions = storedItems.map((item, index) => ({
            id: `saved-${index}`,
            item: String(item.item ?? ''),
            description: String(item.description ?? ''),
            quantity: String(item.quantity ?? ''),
            rate: String(item.rate ?? ''),
            amount: String(item.amount ?? ''),
            gstRate: String(item.gstRate ?? ''),
            hsn: String(item.hsn ?? ''),
            uom: String(item.uom ?? '')
          }))
          void getModuleFormRecord(
            'ar',
            'proforma-invoices',
            record.values.saleNumber
          ).then((proforma) => {
            const proformaItems = goodsIssueProformaItemsFromPayload(proforma.payload)
            const selections: Record<string, string> = {}
            storedItems.forEach((storedItem, index) => {
              const option = proformaItems.find(
                (candidate) =>
                  candidate.item === String(storedItem.item ?? '') &&
                  candidate.description === String(storedItem.description ?? '') &&
                  !Object.values(selections).includes(candidate.id)
              )
              const selected = option ?? savedOptions[index]
              if (selected) {
                if (!option) proformaItems.push(selected)
                selections[itemIds[index]] = selected.id
                itemValues[`inventoryItem_${itemIds[index]}_item`] = selected.id
              }
            })
            setGoodsIssueProformaItems(proformaItems)
            setGoodsIssueSaleItemSelections(selections)
            setPendingFormValues({ ...record.values, ...itemValues })
          }).catch((proformaError) => {
            setError(
              proformaError instanceof Error
                ? `Unable to load the selected Proforma Invoice: ${proformaError.message}`
                : 'Unable to load the selected Proforma Invoice.'
            )
            setGoodsIssueProformaItems(savedOptions)
            setGoodsIssueSaleItemSelections(
              Object.fromEntries(savedOptions.map((item, index) => [
                itemIds[index],
                item.id
              ]))
            )
            savedOptions.forEach((item, index) => {
              itemValues[`inventoryItem_${itemIds[index]}_item`] = item.id
            })
            setPendingFormValues({ ...record.values, ...itemValues })
          })
        } else {
          setGoodsIssueIndentItems([])
          setGoodsIssueItemSelections({})
          setGoodsIssueProformaItems([])
          setGoodsIssueSaleItemSelections({})
          setPendingFormValues({ ...record.values, ...itemValues })
        }
      } else {
        setPendingFormValues(record.values)
      }
      fields.forEach((field) => {
        const input = form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
          `[name="${field.name}"]`
        )
        if (input && !(input instanceof HTMLInputElement && input.type === 'file')) {
          input.value = record.values[field.name] ?? ''
        }
      })
      if (isOnEmployment) {
        const storedHealthInsurance = record.values.healthInsurance ?? ''
        let storedMembers: Record<string, unknown>[] = []
        let legacyDetails = ''
        try {
          const parsed = JSON.parse(storedHealthInsurance)
          if (Array.isArray(parsed)) {
            storedMembers = parsed
              .filter(
                (item): item is Record<string, unknown> =>
                  typeof item === 'object' && item !== null
              )
              .slice(0, 5)
          } else if (typeof parsed === 'object' && parsed !== null) {
            const payload = parsed as Record<string, unknown>
            if (Array.isArray(payload.familyMembers)) {
              storedMembers = payload.familyMembers
                .filter(
                  (item): item is Record<string, unknown> =>
                    typeof item === 'object' && item !== null
                )
                .slice(0, 5)
            }
            if (typeof payload.legacyDetails === 'string') {
              legacyDetails = payload.legacyDetails
            }
          } else {
            legacyDetails = storedHealthInsurance
          }
        } catch {
          legacyDetails = storedHealthInsurance
        }

        const memberIds = storedMembers.length
          ? storedMembers.map(() => crypto.randomUUID())
          : [crypto.randomUUID()]
        setLegacyHealthInsuranceDetails(legacyDetails)
        setHealthInsuranceMembers(
          memberIds.map((id, index) => ({
            id,
            documentName: String(storedMembers[index]?.aadhaarDocument ?? '')
          }))
        )
        const memberValues: Record<string, string> = {}
        storedMembers.forEach((member, index) => {
          memberValues[`healthInsurance_${memberIds[index]}_familyMemberName`] =
            String(member.familyMemberName ?? '')
          memberValues[`healthInsurance_${memberIds[index]}_relation`] =
            String(member.relation ?? '')
        })
        setPendingFormValues(memberValues)
      }
    }

    setEditingRecordId(record.id)
    setError('')
    setSuccessMessage('')
    setSubmitMessage('')
  }

  const deletePurchaseRecordFromList = async (record: PageRecord) => {
    if (!purchaseFormType || !window.confirm(`Delete this ${title.toLowerCase()} record?`)) {
      return
    }

    setIsSaving(true)
    setError('')
    setSuccessMessage('')
    try {
      await deletePurchaseRecord(purchaseFormType, record.id)
      setRecords((current) => current.filter((item) => item.id !== record.id))
      if (editingRecordId === record.id) cancelEdit()
      setSuccessMessage(`${title} deleted successfully.`)
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? `Unable to delete ${title}: ${deleteError.message}`
          : `Unable to delete ${title}.`
      )
    } finally {
      setIsSaving(false)
    }
  }

  const deleteModuleRecordFromList = async (record: PageRecord) => {
    if (!moduleFormResource || !window.confirm(`Delete this ${title.toLowerCase()} record?`)) {
      return
    }

    setIsSaving(true)
    setError('')
    setSuccessMessage('')
    try {
      await deleteModuleFormRecord(module, moduleFormResource, record.id)
      setRecords((current) => current.filter((item) => item.id !== record.id))
      if (editingRecordId === record.id) cancelEdit()
      setSuccessMessage(`${title} deleted successfully.`)
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? `Unable to delete ${title}: ${deleteError.message}`
          : `Unable to delete ${title}.`
      )
    } finally {
      setIsSaving(false)
    }
  }

  const submitProformaToProduction = async (record: PageRecord) => {
    if (!window.confirm('Submit this Proforma Invoice to Production?')) return
    setSendingProductionId(record.id)
    setError('')
    setSuccessMessage('')
    try {
      const saved = await sendProformaToProduction(record.id)
      const updated = mapModuleFormRecord(saved, records.length)
      setRecords((current) =>
        current.map((item) => item.id === updated.id ? updated : item)
      )
      setSuccessMessage(
        `${record.values.proformaNumber || 'Proforma Invoice'} submitted to Production.`
      )
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? `Unable to submit Proforma Invoice to Production: ${submitError.message}`
          : 'Unable to submit Proforma Invoice to Production.'
      )
    } finally {
      setSendingProductionId(null)
    }
  }

  const cancelEdit = () => {
    setEditingRecordId(null)
    setConditionalValues({})
    setShowReview(false)
    setSameAsConsignee(false)
    setSameAsBillTo(false)
    setError('')
    setSuccessMessage('')
    setBudgets([{ type: '', amount: '' }])
    setEmployeeCode('')
    setEmployeeName('')
    setDesignation('')
    setDepartment('')
    setFromDate('')
    setToDate('')
    setPlaceToBeVisited('')
    setPurpose('')
    setOtherExpenseType('')
    setOtherExpenseAmount('')
    if (isCandidateEnquiry) {
      setQualificationRows([{ id: crypto.randomUUID() }])
      setPreviousEmploymentRows([{ id: crypto.randomUUID() }])
      setEmploymentType('')
    }
    if (isOnEmployment) {
      setHealthInsuranceMembers([{ id: crypto.randomUUID(), documentName: '' }])
      setLegacyHealthInsuranceDetails('')
    }
    if (isInventoryDetailForm) {
      setInventoryItemRows([{ id: crypto.randomUUID() }])
      if (isIndentPage) setIndentItemSelections({})
    }
    if (isGoodsIssuePage) {
      setGoodsIssueIndentItems([])
      setGoodsIssueItemSelections({})
    }
    if (isGoodsIssueSalePage) {
      setGoodsIssueProformaItems([])
      setGoodsIssueSaleItemSelections({})
    }
    if (secondaryItemFields.length > 0) {
      setSecondaryInventoryItemRows([{ id: crypto.randomUUID() }])
    }
    if (isIndentPage) {
      indentConfirmedRef.current = false
      setIndentSubmissionStarted(false)
      setIndentReviewValues(null)
    }
    formRef.current?.reset()
  }

  const content = (
    <>
      {isTravellingAdvance ? (
        <>
          <div className="alert alert-info" role="status">
            Fill in the travelling advance details and review them before submitting.
          </div>

          <form className="row g-3 mb-4" onSubmit={handleSubmit}>
            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-employee-code">Employee Code</label>
              <input
                id="ta-employee-code"
                className="form-control"
                value={employeeCode}
                onChange={(e) => {
                  const code = e.target.value
                  employeeLookupRequestRef.current += 1
                  if (employeeLookupTimerRef.current !== null) {
                    window.clearTimeout(employeeLookupTimerRef.current)
                  }
                  setEmployeeCode(code)
                  setEmployeeName('')
                  setDesignation('')
                  setDepartment('')
                  setLookupMessage('')

                  if (code.trim()) {
                    employeeLookupTimerRef.current = window.setTimeout(() => {
                      employeeLookupTimerRef.current = null
                      void lookupEmployee(code)
                    }, 400)
                  }
                }}
                required
              />
              {lookupMessage && <small className="text-muted">{lookupMessage}</small>}
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-employee-name">Employee Name</label>
              <input id="ta-employee-name" className="form-control" value={employeeName} readOnly required />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-designation">Designation</label>
              <input id="ta-designation" className="form-control" value={designation} readOnly />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-department">Department</label>
              <input id="ta-department" className="form-control" value={department} readOnly />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-from-date">From Date</label>
              <input id="ta-from-date" className="form-control" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} required />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-to-date">To Date</label>
              <input id="ta-to-date" className="form-control" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} required />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-place">Place to be Visited</label>
              <input id="ta-place" className="form-control" value={placeToBeVisited} onChange={(e) => setPlaceToBeVisited(e.target.value)} required />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-purpose">Purpose of Visit</label>
              <textarea id="ta-purpose" className="form-control" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
            </div>

            <div className="col-12 mt-4">
              <h2 className="h5 border-bottom pb-2">Type of Budget</h2>
            </div>

            {budgets.map((row, index) => (
              <Fragment key={index}>
                <div className="col-md-6">
                  <label className="form-label">Budget Type {index + 1}</label>
                  <input
                    className="form-control"
                    value={row.type}
                    onChange={(e) => setBudgets((current) => current.map((item, i) => i === index ? { ...item, type: e.target.value } : item))}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Amount</label>
                  <input
                    className="form-control"
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.amount}
                    onChange={(e) => setBudgets((current) => current.map((item, i) => i === index ? { ...item, amount: e.target.value } : item))}
                    required
                  />
                </div>
                <div className="col-md-2 d-flex align-items-end">
                  <button
                    className="btn btn-outline-danger"
                    type="button"
                    disabled={budgets.length === 1}
                    onClick={() => setBudgets((current) => current.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                </div>
              </Fragment>
            ))}

            <div className="col-12">
              <button className="btn btn-outline-primary" type="button" onClick={() => setBudgets((current) => [...current, { type: '', amount: '' }])}>
                + Add Budget
              </button>
            </div>

            <div className="col-12 mt-4">
              <h2 className="h5 border-bottom pb-2">Other Expense</h2>
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-other-type">Other Expense Type</label>
              <input id="ta-other-type" className="form-control" value={otherExpenseType} onChange={(e) => setOtherExpenseType(e.target.value)} />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-other-amount">Other Expense Amount</label>
              <input id="ta-other-amount" className="form-control" type="number" min="0" step="0.01" value={otherExpenseAmount} onChange={(e) => setOtherExpenseAmount(e.target.value)} />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-total">Total Advance</label>
              <input id="ta-total" className="form-control" value={totalAdvance.toFixed(2)} readOnly />
            </div>

            <div className="col-md-6">
              <label className="form-label" htmlFor="ta-words">Value in Words</label>
              <input id="ta-words" className="form-control" value={totalWords} readOnly />
            </div>

            <div className="col-12">
              <button className="btn btn-primary" type="submit">Review</button>
              {editingRecordId && (
                <button className="btn btn-secondary ms-2" type="button" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          {submitMessage && <div className="alert alert-info" role="status">{submitMessage}</div>}

          {showReview && (
            <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="ta-review-title" style={{ background: 'rgba(0,0,0,0.45)' }}>
              <div className="modal-dialog modal-lg modal-dialog-scrollable">
                <div className="modal-content">
                  <div className="modal-header">
                    <h2 className="modal-title h5" id="ta-review-title">Review Travelling Advance</h2>
                    <button className="btn-close" type="button" onClick={() => setShowReview(false)} aria-label="Close" />
                  </div>
                  <div className="modal-body">
                    <p><strong>Employee Code:</strong> {employeeCode}</p>
                    <p><strong>Employee Name:</strong> {employeeName}</p>
                    <p><strong>Designation:</strong> {designation}</p>
                    <p><strong>Department:</strong> {department}</p>
                    <p><strong>From / To:</strong> {fromDate} — {toDate}</p>
                    <p><strong>Place to be Visited:</strong> {placeToBeVisited}</p>
                    <p><strong>Purpose:</strong> {purpose}</p>
                    <h3 className="h6">Budget Items</h3>
                    <table className="table table-sm table-striped">
                      <thead><tr><th>Type</th><th>Amount</th></tr></thead>
                      <tbody>
                        {budgets.map((row, index) => (
                          <tr key={index}><td>{row.type}</td><td>{Number(row.amount || 0).toFixed(2)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                    <p><strong>Other Expense:</strong> {otherExpenseType || '—'} — {(Number(otherExpenseAmount) || 0).toFixed(2)}</p>
                    <p><strong>Total Advance:</strong> {totalAdvance.toFixed(2)}</p>
                    <p><strong>Value in Words:</strong> {totalWords}</p>
                  </div>
                  <div className="modal-footer">
                    <button className="btn btn-secondary" type="button" onClick={() => setShowReview(false)}>Back to Edit</button>
                    <button className="btn btn-primary" type="button" disabled={submitting} onClick={submitTravellingAdvance}>
                      {submitting ? 'Submitting...' : editingRecordId ? 'Confirm & Update' : 'Confirm & Submit'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="table-responsive">
            <table className="table table-striped align-middle">
              <thead><tr><th>Employee Code</th><th>Employee Name</th><th>Place</th><th>Total Advance</th><th>Value in Words</th><th>Actions</th></tr></thead>
              <tbody>
                {records.length === 0 ? (
                  <tr><td className="text-center text-muted py-4" colSpan={6}>No travelling advance records have been added.</td></tr>
                ) : records.map((record) => (
                  <tr key={record.id}>
                    <td>{record.values.employeeCode}</td>
                    <td>{record.values.employeeName}</td>
                    <td>{record.values.placeToBeVisited}</td>
                    <td>{record.values.totalAdvance}</td>
                    <td>{record.values.totalAdvanceWords}</td>
                    <td><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editRecord(record)}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          {onSave || isHRRecordForm || isPurchaseRecordForm || isModuleRecordForm || isDesignationPage ? (
            <div className="alert alert-info" role="status">
              {isModuleRecordForm
                ? 'This form loads and saves its records through the API.'
                : isPurchaseRecordForm
                ? `This form loads and saves its records through the Purchase API.`
                : 'This form loads and saves its records through the HR API.'}
            </div>
          ) : (
            <div className="alert alert-info" role="status">
              {isCandidateEnquiry
                ? 'Candidate Enquiry records are loaded from the database.'
                : 'Entries on this page are held in the current browser session and are not saved to the database yet.'}
            </div>
          )}
          {isCandidateEnquiry && <CandidateEnquiryEmail />}

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="alert alert-success" role="status">
              {successMessage}
            </div>
          )}
          {isLoadingRecords && (
            <p className="text-muted" role="status">Loading {title.toLowerCase()} records…</p>
          )}

          <form
            ref={formRef}
            className="row g-3 mb-4"
            onChange={(event) => {
              const target = event.target
              if (
                !(target instanceof HTMLInputElement) &&
                !(target instanceof HTMLSelectElement) &&
                !(target instanceof HTMLTextAreaElement)
              ) return
              if (
                !sameAsBillTo ||
                module !== 'ar' ||
                title !== 'Customer Registration'
              ) return
              if (target.name.startsWith('billTo') || target.name === 'region') {
                void copyBillToShipTo(target.name)
              }
            }}
            onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            if (
              isIndentPage ||
              isGateEntryPage ||
              isGoodsIssuePage ||
              isGoodsIssueSalePage
            ) {
              calculateFormValues(form)
            }
            const formData = new FormData(form)
            const formValueToString = async (value: FormDataEntryValue | null) => {
              if (!(value instanceof File)) return String(value ?? '')
              if (value.size === 0) return ''
              if (isCandidateEnquiry) {
                const uploadedFile = await uploadUserEnquiryFile(value)
                return uploadedFile.path
              }
              if (module === 'gl' && moduleFormResource === 'cheque-ranges') {
                return (await uploadModuleFormFile('gl', value)).path
              }
              if (module === 'inventory' && moduleFormResource === 'gate-entries') {
                return (await uploadModuleFormFile('inventory', value)).path
              }
              return value.name
            }

            let values: Record<string, string>
            try {
              values = Object.fromEntries(
                await Promise.all(
                  Array.from(formData.entries()).map(async ([key, value]) => [
                   key,
                    key === 'employeeSignature' &&
                    module === 'hr' &&
                    title === 'On Employment' &&
                    value instanceof File &&
                    value.size > 0
                      ? (await uploadModuleFormFile('hr', value)).path
                      : await formValueToString(value)
                  ])
                )
              ) as Record<string, string>
            } catch (uploadError) {
              setError(uploadError instanceof Error ? uploadError.message : `Unable to upload ${title} attachment.`)
              return
            }

                          // Address columns are text; keep existing stored country labels rather than numeric lookup IDs.
              if (module === 'ar' || module === 'purchase' || isModuleRecordForm) {
                for (const field of fields.filter(candidate => geoKind(candidate) === 'country' && candidate.lookup)) {
                  const selected = values[field.name]
                  const option = lookupOptions[field.lookup!]?.find(item => String(item.id) === selected)
                  if (option) values[field.name] = option.label
                }
              }
              if (module === 'gl' && (title === 'Create HSN' || title === 'Create SAC')) {
                const cgst = Number(values.cgstRate || 0)
                const sgst = Number(values.sgstRate || 0)
                values.igstRate = String(Number((cgst + sgst).toFixed(4)))
              }

if (module === 'gl' && moduleFormResource === 'tax-applicability') {
              if (values.hsnSacApplicable === 'Not Applicable') {
                values.hsnSacType = 'Not Applicable'
              } else if (values.hsnSacApplicable === 'Applicable') {
                values.hsnSacType =
                  values.taxTypeSelection === 'HSN'
                    ? 'Goods - HSN'
                    : values.taxTypeSelection === 'SAC'
                      ? 'Services - SAC'
                      : ''
              }
            }

            if (isOnEmployment) {
              const familyMembers = await Promise.all(
                healthInsuranceMembers.map(async (member) => ({
                  familyMemberName: await formValueToString(
                    formData.get(`healthInsurance_${member.id}_familyMemberName`)
                  ),
                  relation: await formValueToString(
                    formData.get(`healthInsurance_${member.id}_relation`)
                  ),
                  aadhaarDocument:
                    (await formValueToString(
                      formData.get(`healthInsurance_${member.id}_aadhaarDocument`)
                    )) || member.documentName
                }))
              )
              const completedMembers = familyMembers.filter(
                (member) =>
                  member.familyMemberName.trim() ||
                  member.relation.trim() ||
                  member.aadhaarDocument
              )

              healthInsuranceMembers.forEach((member) => {
                delete values[`healthInsurance_${member.id}_familyMemberName`]
                delete values[`healthInsurance_${member.id}_relation`]
                delete values[`healthInsurance_${member.id}_aadhaarDocument`]
              })
              values.healthInsurance = completedMembers.length
                ? JSON.stringify(
                    legacyHealthInsuranceDetails
                      ? {
                          familyMembers: completedMembers,
                          legacyDetails: legacyHealthInsuranceDetails
                        }
                      : completedMembers
                  )
                : legacyHealthInsuranceDetails
            }

            // Collect multiple Qualification entries.
            if (isCandidateEnquiry) {
              values.qualificationDetails = JSON.stringify(
                await Promise.all(
                  qualificationRows.map(async (row) =>
                    Object.fromEntries(
                      await Promise.all(
                        qualificationFields.map(async (field) => [
                          field.name,
                          await formValueToString(
                            formData.get(`qualification_${row.id}_${field.name}`)
                          )
                        ])
                      )
                    )
                  )
                )
              )

              // Collect multiple Previous Employment entries.
              values.previousEmploymentDetails = JSON.stringify(
                await Promise.all(
                  previousEmploymentRows.map(async (row) =>
                    Object.fromEntries(
                      await Promise.all(
                        previousEmploymentFields.map(async (field) => [
                          field.name,
                          await formValueToString(
                            formData.get(`previousEmployment_${row.id}_${field.name}`)
                          )
                        ])
                      )
                    )
                  )
                )
              )
            }

            if (isCandidateEnquiry && editingRecordId) {
              const original = records.find((record) => record.id === editingRecordId)?.data
              const qualifications = Array.isArray(original?.qualification_details)
                ? original.qualification_details.map((item) =>
                    typeof item === 'object' && item !== null
                      ? item as Record<string, unknown>
                      : {}
                  )
                : []
              const previousEmployments = Array.isArray(original?.previous_employment_details)
                ? original.previous_employment_details.map((item) =>
                    typeof item === 'object' && item !== null
                      ? item as Record<string, unknown>
                      : {}
                  )
                : []

              values.attachDocuments ||= String(original?.highest_qualification_document ?? '')
              values.employerDocuments ||= String(original?.employer_documents ?? '')
              values.qualificationDetails = JSON.stringify(
                (JSON.parse(values.qualificationDetails) as Record<string, string>[]).map(
                  (detail, index) => ({
                    ...detail,
                    attachDocuments: detail.attachDocuments || String(qualifications[index]?.document ?? '')
                  })
                )
              )
              values.previousEmploymentDetails = JSON.stringify(
                (JSON.parse(values.previousEmploymentDetails) as Record<string, string>[]).map(
                  (detail, index) => ({
                    ...detail,
                    previousEmployerDocuments:
                      detail.previousEmployerDocuments || String(previousEmployments[index]?.documents ?? '')
                  })
                )
              )
            }

            if (isInventoryDetailForm) {
              const collectionName =
                module === 'purchase' && title === 'Vendor Registration'
                  ? 'addresses'
                  : 'items'
              const serializedItems =
                inventoryItemRows.map((row) => {
                  const itemValues = Object.fromEntries(
                    itemFields.map((field) => [
                      field.name,
                      formData.get(`inventoryItem_${row.id}_${field.name}`) ?? ''
                    ])
                  )
                  if (isGoodsIssuePage) {
                    const selectedItem = goodsIssueIndentItems.find(
                      (item) => item.id === String(itemValues.item ?? '')
                    )
                    itemValues.item = selectedItem?.item ?? ''
                  } else if (isGoodsIssueSalePage) {
                    const selectedItem = goodsIssueProformaItems.find(
                      (item) =>
                        item.id === goodsIssueSaleItemSelections[row.id]
                    )
                    itemValues.item = selectedItem?.item ?? ''
                  }
                  if (isInvoiceForGoods) {
                    itemValues.inventoryIssueId =
                      row.values?.inventoryIssueId ?? ''
                  }
                  return itemValues
                })
              values.items = JSON.stringify(serializedItems)
              if (isQuotationComparison && inventoryItemRows[0]) {
                const firstRowId = inventoryItemRows[0].id
                const itemValue = (fieldName: string) =>
                  formData.get(
                    `inventoryItem_${firstRowId}_${fieldName}`
                  )?.toString() ?? ''
                values.deliveryterms =
                  itemValue('deliveryterms') ||
                  formData.get('deliveryterms')?.toString() ||
                  ''
                values.paymentterms =
                  itemValue('paymentterms') ||
                  formData.get('paymentterms')?.toString() ||
                  ''
                values['additionalTerms&Conditions'] =
                  itemValue('additionalTerms&Conditions') ||
                  formData.get('additionalTerms&Conditions')?.toString() ||
                  ''
              }
              inventoryItemRows.forEach((row) => {
                itemFields.forEach((field) => {
                  delete values[`inventoryItem_${row.id}_${field.name}`]
                })
              })
              if (collectionName === 'addresses') {
                values.addresses = values.items
                delete values.items
                const primaryAddress = serializedItems[0] ?? {}
                for (const fieldName of [
                  'streetNumber',
                  'streetName',
                  'city',
                  'state',
                  'country',
                  'zipcode'
                ]) {
                  values[fieldName] = String(primaryAddress[fieldName] ?? '')
                }
              }
              if (
                module === 'purchase' &&
                ['Purchase Order', 'Quotation Comparison'].includes(title) &&
                inventoryItemRows[0]
              ) {
                for (const field of itemFieldsRef.current) {
                  if (
                    ['item', 'description', 'quantity', 'uom', 'rate', 'amount', 'totalAmount']
                      .includes(field.name)
                  ) {
                    values[field.name] =
                      formData.get(
                        `inventoryItem_${inventoryItemRows[0].id}_${field.name}`
                      )?.toString() ?? ''
                  }
                }
                if (title === 'Quotation Comparison') {
                  for (const fieldName of [
                    'vendorname',
                    'streetNumber',
                    'streetName',
                    'city',
                    'state',
                    'country',
                    'zipcode',
                    'validityTill'
                  ]) {
                    values[fieldName] =
                      formData.get(
                        `inventoryItem_${inventoryItemRows[0].id}_${fieldName}`
                      )?.toString() ?? ''
                  }
                }
              }
            }

            if (
              module === 'purchase' &&
              title === 'Vendor Registration' &&
              secondaryItemFieldsRef.current.length > 0
            ) {
              values.bankAccounts = JSON.stringify(
                secondaryInventoryItemRows.map((row) =>
                  Object.fromEntries(
                    secondaryItemFieldsRef.current.map((field) => [
                      field.name,
                      formData.get(`secondaryInventoryItem_${row.id}_${field.name}`) ?? ''
                    ])
                  )
                )
              )
              secondaryInventoryItemRows.forEach((row) => {
                secondaryItemFieldsRef.current.forEach((field) => {
                  delete values[`secondaryInventoryItem_${row.id}_${field.name}`]
                })
              })
            }

            if (
              module === 'inventory' &&
              moduleFormResource === 'gate-entries' &&
              editingRecordId &&
              !values.scanCopy
            ) {
              const original = records.find((record) => record.id === editingRecordId)?.data
              values.scanCopy = String(original?.scan_copy_path ?? '')
            }

            if (isIndentPage) {
              if (!indentConfirmedRef.current) {
                setIndentReviewValues(values)
                return
              }
              const now = new Date()
              values.indentDate = localDateValue(now)
              values.indentTime = localTimeValue(now)
              calculateFormValues(form)
            }

            setError('')
            setSuccessMessage('')
            let savedEnquiry: UserEnquiryRecord | undefined
            let savedHRForm: HRFormRecord | undefined
            let savedPurchaseForm: PurchaseFormRecord | undefined
            let savedModuleForm: ModuleFormRecord | undefined
            let savedDesignation: DesignationRecord | undefined
            let savedCompanyHoliday: CompanyHolidayRecord | undefined
            let savedSalaryDetails: SalaryDetailsRecord | undefined
            if (onSave || isCandidateEnquiry || hrFormType || purchaseFormType || isModuleRecordForm || isDesignationPage) {
              setIsSaving(true)
              try {
                if (isCandidateEnquiry) {
                  savedEnquiry = editingRecordId
                    ? await updateUserEnquiry(editingRecordId, values)
                    : await submitUserEnquiry(values)
                } else if (isDesignationPage) {
                  if (editingRecordId) throw new Error('Editing designations is not supported.')
                  savedDesignation = await createDesignation({
                    designationCode: values.designationCode,
                    designation: values.designation,
                    department: values.department,
                    reportingHead: values.reportingHead,
                    responsibilities: values.responsibilities,
                    description: values.description
                  })
                } else if (isCompanyHolidayPage) {
                  const payload = {
                    holidayName: values.holidayName,
                    holidayDate: values.holidayDate,
                    location: values.location,
                    holidayType: values.holidayType,
                    description: values.description
                  }
                  savedCompanyHoliday = editingRecordId
                    ? await updateCompanyHoliday(editingRecordId, payload)
                    : await createCompanyHoliday(payload)
                } else if (isSalaryStructurePage) {
                  const payload = salaryDetailsPayload(values)
                  savedSalaryDetails = editingRecordId
                    ? await updateSalaryDetails(editingRecordId, payload)
                    : await createSalaryDetails(payload)
                } else if (hrFormType) {
                  savedHRForm = editingRecordId
                    ? await updateHRFormRecord(hrFormType, editingRecordId, values)
                    : await createHRFormRecord(hrFormType, values)
                } else if (purchaseFormType) {
                  savedPurchaseForm = editingRecordId
                    ? await updatePurchaseRecord(purchaseFormType, editingRecordId, values)
                    : await createPurchaseRecord(purchaseFormType, values)
                } else if (moduleFormResource) {
                  savedModuleForm = editingRecordId
                    ? await updateModuleFormRecord(module, moduleFormResource, editingRecordId, values)
                    : await createModuleFormRecord(module, moduleFormResource, values)
                } else {
                  await onSave?.(values)
                }
              } catch (saveError) {
                if (isIndentPage) indentConfirmedRef.current = false
                if (isIndentPage) setIndentSubmissionStarted(false)
                setError(saveError instanceof Error ? saveError.message : `Unable to save ${title}.`)
                setIsSaving(false)
                return
              }
              setIsSaving(false)
            }

            if (isCandidateEnquiry && savedEnquiry) {
              const savedRecord = mapCandidateEnquiryRecord(savedEnquiry, records.length)
              setRecords((current) =>
                editingRecordId
                  ? current.map((record) =>
                      record.id === editingRecordId ? savedRecord : record
                    )
                  : [...current, savedRecord]
              )
            } else if (isDesignationPage && savedDesignation) {
              const savedRecord = mapDesignationRecord(savedDesignation)
              setRecords((current) => [...current, savedRecord])
              setSuccessMessage(`${title} saved successfully.`)
            } else if (isCompanyHolidayPage && savedCompanyHoliday) {
              const savedRecord = mapCompanyHolidayRecord(savedCompanyHoliday)
              setRecords((current) =>
                editingRecordId
                  ? current.map((record) =>
                      record.id === editingRecordId ? savedRecord : record
                    )
                  : [...current, savedRecord]
              )
              setSuccessMessage(
                editingRecordId
                  ? `${title} updated successfully.`
                  : `${title} saved successfully.`
              )
            } else if (isSalaryStructurePage && savedSalaryDetails) {
              const savedRecord = mapSalaryDetailsRecord(
                savedSalaryDetails,
                records.length,
                values.employeeName
              )
              setRecords((current) =>
                editingRecordId
                  ? current.map((record) =>
                      record.id === editingRecordId ? savedRecord : record
                    )
                  : [...current, savedRecord]
              )
              setSuccessMessage(
                editingRecordId
                  ? `${title} updated successfully.`
                  : `${title} saved successfully.`
              )
            } else if (hrFormType && savedHRForm) {
              const savedRecord = mapHRFormRecord(savedHRForm, records.length)
              setRecords((current) =>
                editingRecordId
                  ? current.map((record) =>
                      record.id === editingRecordId ? savedRecord : record
                    )
                  : [...current, savedRecord]
              )
              if (isOnEmployment) {
                setSuccessMessage(
                  `On Employment saved. Employee code: ${String(savedHRForm.payload.employeeCode ?? '')}`
                )
              }
            } else if (purchaseFormType && savedPurchaseForm) {
              const savedRecord = mapPurchaseFormRecord(savedPurchaseForm, records.length)
              setRecords((current) =>
                editingRecordId
                  ? current.map((record) =>
                      record.id === editingRecordId ? savedRecord : record
                    )
                  : [...current, savedRecord]
              )
              setSuccessMessage(
                editingRecordId
                  ? `${title} updated successfully.`
                  : `${title} saved successfully.`
              )
            } else if (moduleFormResource && savedModuleForm) {
              if (isStockItemPage) {
                try {
                  const refreshed = await Promise.all(
                    ['hsn-sac-masters', 'stock-item-descriptions', 'gst-rates']
                      .map(async (lookup) => [
                        lookup,
                        await getModuleFormLookups(module, lookup)
                      ] as const)
                  )
                  setLookupOptions((current) => ({
                    ...current,
                    ...Object.fromEntries(refreshed)
                  }))
                } catch (lookupError) {
                  setError(
                    lookupError instanceof Error
                      ? `Stock Item saved, but its lists could not be refreshed: ${lookupError.message}`
                      : 'Stock Item saved, but its lists could not be refreshed.'
                  )
                }
              }
              const savedRecord = mapModuleFormRecord(savedModuleForm, records.length)
              setRecords((current) =>
                editingRecordId
                  ? current.map((record) =>
                      record.id === editingRecordId ? savedRecord : record
                    )
                  : [...current, savedRecord]
              )
              setSuccessMessage(
                editingRecordId
                  ? `${title} updated successfully.`
                  : `${title} saved successfully.`
              )
            } else {
              setRecords((current) => [
                ...current,
                { id: crypto.randomUUID(), values }
              ])
            }
            setEditingRecordId(null)
            if (isIndentPage) {
              indentConfirmedRef.current = false
              setIndentSubmissionStarted(false)
              setIndentReviewValues(null)
            }
            form.reset()
            setConditionalValues({})
            setSameAsBillTo(false)
            onRecordSaved?.(values)

            if (isCandidateEnquiry) {
              setQualificationRows([{ id: crypto.randomUUID() }])
              setPreviousEmploymentRows([{ id: crypto.randomUUID() }])
              setEmploymentType('')
            }
            if (isOnEmployment) {
              setHealthInsuranceMembers([{ id: crypto.randomUUID(), documentName: '' }])
              setLegacyHealthInsuranceDetails('')
            }
            if (isInventoryDetailForm) {
              setInventoryItemRows([{ id: crypto.randomUUID() }])
              if (isIndentPage) setIndentItemSelections({})
            }
            if (isGoodsIssuePage) {
              setGoodsIssueIndentItems([])
              setGoodsIssueItemSelections({})
            }
            if (isGoodsIssueSalePage) {
              setGoodsIssueProformaItems([])
              setGoodsIssueSaleItemSelections({})
            }
          }}>
            {fields.map((field, index) => {
              if (field.afterItems) return null
              if (field.hidden) {
                return (
                  <input
                    key={field.name}
                    type="hidden"
                    name={field.name}
                    defaultValue={
                      initialValues?.fields[field.name] ??
                      field.defaultValue
                    }
                  />
                )
              }
              if (!isFieldVisible(field, conditionalValues, fields, lookupOptions)) return null

              if (isOnEmployment && field.name === 'healthInsurance') {
                return (
                  <Fragment key="health-insurance-details">
                    <div className="col-12">
                      <h2 className="h5 border-bottom pb-2 mb-0">
                        Health Insurance Details
                      </h2>
                    </div>

                    {legacyHealthInsuranceDetails && (
                      <div className="col-12">
                        <div className="alert alert-secondary mb-0">
                          Previously saved details: {legacyHealthInsuranceDetails}
                        </div>
                      </div>
                    )}

                    {healthInsuranceMembers.map((member, memberIndex) => (
                      <div className="col-12" key={member.id}>
                        <div className="border rounded p-3">
                          <div className="d-flex justify-content-between align-items-center mb-3">
                            <strong>Family Member {memberIndex + 1}</strong>
                            <button
                              className="btn btn-outline-danger btn-sm"
                              type="button"
                              onClick={() =>
                                setHealthInsuranceMembers((current) =>
                                  current.filter((item) => item.id !== member.id)
                                )
                              }
                            >
                              Remove
                            </button>
                          </div>

                          <div className="row g-3">
                            <div className="col-md-6">
                              <label
                                className="form-label"
                                htmlFor={`health-insurance-${member.id}-name`}
                              >
                               Name
                              </label>
                              <input
                                className="form-control"
                                id={`health-insurance-${member.id}-name`}
                                name={`healthInsurance_${member.id}_familyMemberName`}
                              />
                            </div>

                            <div className="col-md-6">
                              <label
                                className="form-label"
                                htmlFor={`health-insurance-${member.id}-relation`}
                              >
                                Relation
                              </label>
                              <input
                                className="form-control"
                                id={`health-insurance-${member.id}-relation`}
                                name={`healthInsurance_${member.id}_relation`}
                              />
                            </div>

                            <div className="col-md-6">
                              <label
                                className="form-label"
                                htmlFor={`health-insurance-${member.id}-document`}
                              >
                                Aadhaar Document Upload
                              </label>
                              <input
                                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                className="form-control"
                                id={`health-insurance-${member.id}-document`}
                                name={`healthInsurance_${member.id}_aadhaarDocument`}
                                type="file"
                                onChange={(event) => {
                                  const documentName = event.currentTarget.files?.[0]?.name ?? ''
                                  setHealthInsuranceMembers((current) =>
                                    current.map((item) =>
                                      item.id === member.id
                                        ? { ...item, documentName }
                                        : item
                                    )
                                  )
                                }}
                              />
                              {member.documentName && (
                                <div className="form-text">
                                  {member.documentName}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {healthInsuranceMembers.length < 5 && (
                      <div className="col-12">
                        <button
                          className="btn btn-outline-primary"
                          type="button"
                          onClick={() =>
                            setHealthInsuranceMembers((current) =>
                              current.length < 5
                                ? [...current, { id: crypto.randomUUID(), documentName: '' }]
                                : current
                            )
                          }
                        >
                          + Add Member
                        </button>
                      </div>
                    )}
                  </Fragment>
                )
              }

              if (
                isCandidateEnquiry &&
                employmentType === 'Fresher' &&
                (currentEmploymentIndexes.has(index) ||
                  index === previousEmploymentStart)
              ) {
                return null
              }

              if (dynamicFieldIndexes.has(index)) {
                if (index === qualificationStart) {
                  return (
                    <Fragment key="qualification-section">
                      <div className="col-12 mt-2">
                        <h2 className="h5 border-bottom pb-2 mb-0">
                          Qualification
                        </h2>
                      </div>

                      {qualificationRows.map((row, rowIndex) => (
                        <Fragment key={row.id}>
                          <div className="col-12">
                            <div className="d-flex justify-content-between align-items-center">
                              <strong>Qualification {rowIndex + 1}</strong>

                              {qualificationRows.length > 1 && (
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  onClick={() =>
                                    setQualificationRows((current) =>
                                      current.filter((item) => item.id !== row.id)
                                    )
                                  }
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>

                          {qualificationFields.map((item) =>
                            renderDynamicField(item, row.id, 'qualification')
                          )}
                        </Fragment>
                      ))}

                      <div className="col-12">
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          onClick={() =>
                            setQualificationRows((current) => [
                              ...current,
                              { id: crypto.randomUUID() }
                            ])
                          }
                        >
                          + Add Qualification
                        </button>
                      </div>
                    </Fragment>
                  )
                }

                if (index === previousEmploymentStart) {
                  return (
                    <Fragment key="previous-employment-section">
                      <div className="col-12 mt-4">
                        <h2 className="h5 border-bottom pb-2 mb-0">
                          Previous Employment Details
                        </h2>
                      </div>

                      {previousEmploymentRows.map((row, rowIndex) => (
                        <Fragment key={row.id}>
                          <div className="col-12">
                            <div className="d-flex justify-content-between align-items-center">
                              <strong>
                                Previous Employment {rowIndex + 1}
                              </strong>

                              {previousEmploymentRows.length > 1 && (
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm"
                                  onClick={() =>
                                    setPreviousEmploymentRows((current) =>
                                      current.filter((item) => item.id !== row.id)
                                    )
                                  }
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>

                          {previousEmploymentFields.map((item) =>
                            renderDynamicField(
                              item,
                              row.id,
                              'previousEmployment'
                            )
                          )}
                        </Fragment>
                      ))}

                      <div className="col-12">
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          onClick={() =>
                            setPreviousEmploymentRows((current) => [
                              ...current,
                              { id: crypto.randomUUID() }
                            ])
                          }
                        >
                          + Add Previous Employment
                        </button>
                      </div>
                    </Fragment>
                  )
                }

                return null
              }

              return (
                <Fragment key={`${field.name}-${index}`}>
                  {field.section && (
                    <div className="col-12 mt-2">
                      <h2 className="h5 border-bottom pb-2 mb-0">{field.section}</h2>
                    </div>
                  )}
                  {module === 'ar' && (isInvoiceForGoods || title === 'Proforma Invoice') && field.name === 'buyer' && (
                    <div className="col-12 form-check ms-2">
                      <input id={`${fieldIdPrefix}-same-as-consignee`} className="form-check-input"
                        type="checkbox" checked={sameAsConsignee}
                        onChange={event => {
                          setSameAsConsignee(event.currentTarget.checked)
                          if (event.currentTarget.checked) copyConsigneeToBuyer()
                        }} />
                      <label className="form-check-label" htmlFor={`${fieldIdPrefix}-same-as-consignee`}>
                        Same as Consignee
                      </label>
                    </div>
                  )}
                  {module === 'ar' &&
                    title === 'Customer Registration' &&
                    field.name === 'shipToStreetNumber' && (
                      <div className="col-12 form-check ms-2">
                        <input
                          id={`${fieldIdPrefix}-same-as-bill-to`}
                          className="form-check-input"
                          type="checkbox"
                          checked={sameAsBillTo}
                          onChange={(event) => {
                            const checked = event.currentTarget.checked
                            setSameAsBillTo(checked)
                            if (checked) void copyBillToShipTo()
                          }}
                        />
                        <label
                          className="form-check-label"
                          htmlFor={`${fieldIdPrefix}-same-as-bill-to`}
                        >
                          Same as Bill To Address
                        </label>
                      </div>
                    )}
                  <div className={field.columnClass ?? 'col-md-6'}>
                    <label
                      className="form-label"
                      htmlFor={`${fieldIdPrefix}-${field.name}-${index}`}
                    >
                      {field.label}
                    </label>

                    {isGLGroupPage && field.name === 'parentGroup' ? (
                      <>
                        <select
                          className="form-select"
                          id={`${fieldIdPrefix}-${field.name}-${index}`}
                          name={field.name}
                          value={selectedGLMainGroupId}
                          onChange={(event) => {
                            setSelectedGLMainGroupId(event.currentTarget.value)
                            setSelectedGLSubgroupId('')
                          }}
                        >
                          <option value="">Select main group</option>
                          {glGroupRoots
                            .filter((group) => group.id !== editingRecordId)
                            .map((group) => (
                              <option
                                key={group.id}
                                value={group.id}
                                style={{ fontWeight: isDefaultGLGroup(group) ? 700 : 400 }}
                              >
                                {glGroupName(group)}
                              </option>
                            ))}
                        </select>
                        {selectedGLSubgroups.length > 0 && (
                          <>
                            <label
                              className="form-label mt-2"
                              htmlFor={`${fieldIdPrefix}-subgroup-${index}`}
                            >
                              Subgroup
                            </label>
                            <select
                              className="form-select"
                              id={`${fieldIdPrefix}-subgroup-${index}`}
                              value={selectedGLSubgroupId}
                              onChange={(event) => {
                                const subgroupId = event.currentTarget.value
                                const subgroup = selectedGLSubgroups.find(
                                  (group) => group.id === subgroupId
                                )
                                if (!subgroup) {
                                  setSelectedGLSubgroupId('')
                                  return
                                }
                                setSelectedGLSubgroupId(subgroupId)
                                if (!isDefaultGLGroup(subgroup)) editRecord(subgroup)
                              }}
                            >
                              <option value="">Select subgroup</option>
                              {selectedGLSubgroups.map((group) => (
                                <option
                                  key={group.id}
                                  value={group.id}
                                  style={{ fontWeight: isDefaultGLGroup(group) ? 700 : 400 }}
                                >
                                  {glGroupName(group)}
                                </option>
                              ))}
                            </select>
                          </>
                        )}
                      </>
                    ) : field.type === 'select' && field.lookup === 'pincodes' ? (
                      <>
                        <input
                          className="form-control"
                          id={`${fieldIdPrefix}-${field.name}-${index}`}
                          name={field.name}
                          list={`${fieldIdPrefix}-${field.name}-${index}-options`}
                          required={field.required ?? !isCandidateEnquiry}
                          readOnly={field.readOnly}
                          defaultValue={
                            initialValues?.fields[field.name] ??
                            field.defaultValue
                          }
                          onChange={(event) => {
                            const value = event.currentTarget.value
                            setConditionalValues((current) =>
                              normalizeConditionalValues(fields, {
                                ...current,
                                [field.name]: value
                              }, lookupOptions)
                            )
                            onFieldChange?.(field.name, value)
                          }}
                        />
                        <datalist
                          id={`${fieldIdPrefix}-${field.name}-${index}-options`}
                        >
                          {(lookupOptions[`field:${field.name}`] ??
                            lookupOptions[field.lookup ?? ''])?.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                        </datalist>
                      </>
                    ) : field.type === 'select' &&
                      module === 'purchase' &&
                      title === 'Purchase Order' &&
                      field.name === 'quotationNumber' ? (
                      <>
                        <input
                          className="form-control"
                          id={`${fieldIdPrefix}-${field.name}-${index}`}
                          name={field.name}
                          list={`${fieldIdPrefix}-${field.name}-${index}-options`}
                          required={field.required ?? !isCandidateEnquiry}
                          readOnly={field.readOnly}
                          defaultValue={
                            initialValues?.fields[field.name] ?? ''
                          }
                          onChange={async (event) => {
                            const value = event.currentTarget.value
                            const quotation = (
                              await getPurchaseRecords('quotation-comparisons')
                            ).find(
                              (record) =>
                                String(record.id) === value ||
                                String(record.payload.quotationNumber ?? '') === value
                            )
                            const dateInput = formInput('quotationDate')
                            if (dateInput && quotation) {
                              const quotationDate =
                                quotation.payload.quotationDate
                              dateInput.value =
                                typeof quotationDate === 'string'
                                  ? quotationDate.slice(0, 10)
                                  : String(quotationDate ?? '')
                            }
                            onFieldChange?.(field.name, value)
                          }}
                        />
                        <datalist
                          id={`${fieldIdPrefix}-${field.name}-${index}-options`}
                        >
                          {(lookupOptions[`field:${field.name}`] ??
                            lookupOptions[field.lookup ?? ''])?.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                        </datalist>
                      </>
                    ) : module === 'inventory' &&
                      (field.name === 'vendorName' ||
                        field.name === 'transporterName' ||
                        field.name === 'vehicleNumber') ? (
                      <>
                        <input
                          className="form-control"
                          id={`${fieldIdPrefix}-${field.name}-${index}`}
                          name={field.name}
                          list={`${fieldIdPrefix}-${field.name}-${index}-options`}
                          required={field.required ?? !isCandidateEnquiry}
                          readOnly={field.readOnly}
                          defaultValue={
                            field.name === 'vendorName'
                              ? (lookupOptions.vendors?.find(
                                  (option) =>
                                    String(option.id) ===
                                    String(initialValues?.fields[field.name] ?? '')
                                )?.label ??
                                initialValues?.fields[field.name] ??
                                '')
                              : (initialValues?.fields[field.name] ??
                                field.defaultValue ??
                                '')
                          }
                          onChange={async (event) => {
                            const value = event.currentTarget.value
                            if (field.name === 'vendorName' && isGateEntryPage) {
                              const vendor = lookupOptions.vendors?.find(
                                (option) =>
                                  option.label === value ||
                                  String(option.id) === value
                              )
                              if (vendor) await fillGateVendor(String(vendor.id))
                            }
                          }}
                        />
                        <datalist
                          id={`${fieldIdPrefix}-${field.name}-${index}-options`}
                        >
                          {(field.name === 'vendorName'
                            ? lookupOptions.vendors
                            : lookupOptions[`field:${field.name}`] ??
                              lookupOptions[field.lookup ?? ''])?.map((option) => (
                            <option key={option.id} value={option.label}>
                              {option.label}
                            </option>
                          ))}
                        </datalist>
                      </>
                    ) : field.type === 'select' ? (
                      <select
                        className="form-select"
                        id={`${fieldIdPrefix}-${field.name}-${index}`}
                        name={field.name}
                        required={field.required ?? !isCandidateEnquiry}
                        disabled={field.readOnly}
                        defaultValue={
                          initialValues?.fields[field.name] ?? ''
                        }
                        onMouseEnter={async (event) => {
                          if (!field.copyOnHover) return
                          const value = event.currentTarget.value
                          if (!value) return
                          try {
                            await navigator.clipboard.writeText(value)
                            setSuccessMessage('Copied')
                          } catch {
                            setError('Unable to copy PAN. Please copy it manually.')
                          }
                        }}
                        onChange={async (event) => {
                          const value = event.currentTarget.value
                          const kind = geoKind(field)
                          const countryField =
                            kind === 'country'
                              ? field
                              : geoField(field, 'country')
                          const stateField = geoField(field, 'state')
                          const pinField = geoField(field, 'pin')
                          if (kind === 'country' && stateField) {
                            const requestKey = field.name
                            geoRequests.current[requestKey] = (geoRequests.current[requestKey] ?? 0) + 1
                            if (formInput(stateField.name)) formInput(stateField.name)!.value = ''
                            if (pinField && formInput(pinField.name)) formInput(pinField.name)!.value = ''
                            setLookupOptions(current => ({
                              ...current, [`field:${stateField.name}`]: [],
                              ...(pinField ? { [`field:${pinField.name}`]: [] } : {})
                            }))
                            await loadGeo(field, value, '', '')
                          }
                          if (kind === 'state' && countryField && pinField?.lookup) {
                            if (formInput(pinField.name)) formInput(pinField.name)!.value = ''
                            setLookupOptions(current => ({ ...current, [`field:${pinField.name}`]: [] }))
                            const countryValue = String(formInput(countryField.name)?.value ?? '')
                            if (countryValue) {
                              await loadGeo(countryField, countryValue, value, '')
                            }
                          }
                          if (
                            module === 'purchase' &&
                            field.name === 'vendorname'
                          ) {
                            await fillPurchaseVendor(value)
                          }
                          if (isGateEntryPage && field.name === 'vendorName') {
                            await fillGateVendor(value)
                          }
                          if (isMRNPage && field.name === 'gateEntryNumber') {
                            await fillMRNGate(value)
                          }
                          if (isGoodsIssuePage && field.name === 'indentId') {
                            await fillGoodsIssueIndent(value)
                          }
                          if (isGoodsIssueSalePage && field.name === 'saleNumber') {
                            await fillGoodsIssueProforma(value)
                          }
                          if (
                            module === 'ar' &&
                            title === 'Proforma Invoice' &&
                            field.name === 'quotationNumber'
                          ) {
                            await fillProformaQuotation(value)
                          }
                          if (
                            isInvoiceForGoods &&
                            field.name === 'goodsIssueSaleNumber'
                          ) {
                            await fillInvoiceFromGoodsIssueSale(value)
                            await fillInvoiceItemsFromGoodsIssueSales(value)
                          }
                          if (isMRNPage && field.name === 'purchaseOrderNumber') {
                            await fillPurchaseOrder(value)
                          }
                          if (
                            isDeliveryChallanInward &&
                            field.name === 'jobWorker'
                          ) {
                            await fillDeliveryInwardJobWorker(value)
                          }
                          if (
                            isDeliveryChallanInward &&
                            field.name === 'purpose' &&
                            value === 'Jobwork'
                          ) {
                            requestAnimationFrame(() => {
                              const jobWorkerId = String(
                                formInput('jobWorker')?.value ?? ''
                              )
                              if (jobWorkerId) {
                                void fillDeliveryInwardJobWorker(jobWorkerId)
                              }
                            })
                          }
                          if (
                            isDeliveryChallanOutward &&
                            ['transporterName', 'vehicleNumber'].includes(field.name)
                          ) {
                            await fillDeliveryTransport(
                              value,
                              field.name as 'transporterName' | 'vehicleNumber'
                            )
                          }
                          if (
                            module === 'purchase' &&
                            title === 'Advance Requisition' &&
                            field.name === 'purchaseOrderNumber'
                          ) {
                            await fillPurchaseOrder(value)
                          }
                          if (
                            module === 'purchase' &&
                            title === 'Purchase Order' &&
                            field.name === 'indentNumber'
                          ) {
                            const indent = await getModuleFormRecord(
                              'inventory',
                              'indents',
                              value
                            )
                            const dateInput = formInput('indentDate')
                            if (dateInput) {
                              const indentDate = indent.payload.indentDate
                              dateInput.value =
                                typeof indentDate === 'string'
                                  ? indentDate.slice(0, 10)
                                  : String(indentDate ?? '')
                            }
                          }
                          if (
                            module === 'purchase' &&
                            title === 'Purchase Order' &&
                            field.name === 'quotationNumber'
                          ) {
                            const quotation = (
                              await getPurchaseRecords('quotation-comparisons')
                            ).find(
                              (record) => String(record.id) === value
                            )
                            const dateInput = formInput('quotationDate')
                            if (dateInput && quotation) {
                              const quotationDate = quotation.payload.quotationDate
                              dateInput.value =
                                typeof quotationDate === 'string'
                                  ? quotationDate.slice(0, 10)
                                  : String(quotationDate ?? '')
                            }
                          }
                          if (module === 'ar' && (isInvoiceForGoods || title === 'Proforma Invoice')) {
                            if (field.name === 'consignee' || field.name === 'buyer') {
                              await fillCustomer(field.name, value)
                            }
                          }
                          if (module === 'ar' && title === 'Quotation' && field.name === 'customer') {
                            await fillCustomer('customer', value)
                          }
                          if (sameAsConsignee && module === 'ar' &&
                              (isInvoiceForGoods || title === 'Proforma Invoice') &&
                              field.name.startsWith('consignee')) copyConsigneeToBuyer()
                          if (field.actionOption && value === '__action__') {
                            event.currentTarget.value = ''
                            field.actionOption.onSelect()
                            return
                          }
                          setConditionalValues((current) =>
                            normalizeConditionalValues(fields, {
                              ...current,
                              [field.name]: value
                            }, lookupOptions)
                          )
                          if (isStockItemPage && field.name === 'hsnSac') {
                            const selected = lookupOptions['hsn-sac-masters']?.find(
                              (option) => String(option.id) === value
                            )
                            const descriptionInput = formRef.current?.querySelector<
                              HTMLInputElement | HTMLSelectElement
                            >('[name="description"]')
                            const gstInput = formRef.current?.querySelector<
                              HTMLInputElement | HTMLSelectElement
                            >('[name="gstRate"]')
                            if (descriptionInput && selected?.description !== undefined) {
                              descriptionInput.value = String(selected.description ?? '')
                            }
                            if (gstInput && selected?.gstRate !== undefined) {
                              const gstValue = String(selected.gstRate ?? '')
                              if (gstInput instanceof HTMLSelectElement) {
                                const matchingOption = Array.from(gstInput.options).find(
                                  (option) => Number(option.value) === Number(gstValue)
                                )
                                gstInput.value = matchingOption?.value ?? ''
                              } else {
                                gstInput.value = gstValue
                              }
                            }
                          }
                          if (
  module === 'ar' &&
  ['Invoice for Goods', 'Proforma Invoice', 'Quotation'].includes(title) &&
  ['customer', 'consignee'].includes(field.name)
) {
                            const selectedCustomer = (
                              lookupOptions[`field:${field.name}`] ??
                              lookupOptions[field.lookup ?? 'customers']
                            )?.find((option) => String(option.id) === value)
                            console.log('CUSTOMER DATA:', selectedCustomer)

                            const addressFields = [
                              'streetNumber',
                              'streetName',
                              'city',
                              'state',
                              'country',
                              'pin',
                              'region'
                            ]

                            addressFields.forEach((name) => {
                              const input = formRef.current?.querySelector<
                                HTMLInputElement | HTMLSelectElement
                              >(`[name="${name}"]`)

                              const customerValue = (
  selectedCustomer as (ModuleFormLookup & Record<string, unknown>) | undefined
)?.[name]

                              if (input && customerValue !== undefined) {
                                input.value = String(customerValue ?? '')
                              }
                            })
                          }
                          onFieldChange?.(
                            field.name,
                            value,
                            formRef.current
                              ? { ...readFormValues(formRef.current), [field.name]: value }
                              : { [field.name]: value }
                          )
                        }}
                      >
                        <option value="" disabled>
                          Select {field.label.toLowerCase()}
                        </option>
                        {field.actionOption && (
                          <option value="__action__">{field.actionOption.label}</option>
                        )}
                        {field.lookup
                          ? (lookupOptions[`field:${field.name}`] ?? lookupOptions[field.lookup])
                              ?.filter((option) =>
                                field.lookup !== 'hsn-sac-masters' ||
                                String(option.id).startsWith(
                                  `${conditionalValues.hsnSacType ?? ''}:`
                                )
                              )
                              .map((option) => (
                              <option
                                key={option.id}
                                value={option.id}
                                style={
                                  module === 'gl' && field.lookup === 'groups'
                                    ? { fontWeight: isDefaultGLGroupOption(option) ? 700 : 400 }
                                    : module === 'inventory' &&
                                        field.lookup === 'stock-groups' &&
                                        isDefaultStockGroup(option.label)
                                      ? { fontWeight: 700 }
                                      : undefined
                                }
                              >
                                {option.label}
                              </option>
                            ))
                          : field.options?.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                      </select>
                    ) : module === 'ar' &&
                      title === 'Quotation' &&
                      field.name === 'addressOfDelivery' ? (
                      <>
                        <input
                          className="form-control"
                          id={`${fieldIdPrefix}-${field.name}-${index}`}
                          name={field.name}
                          list={`${fieldIdPrefix}-${field.name}-addresses`}
                          required={field.required ?? !isCandidateEnquiry}
                          defaultValue={
                            initialValues?.fields[field.name] ??
                            field.defaultValue
                          }
                        />
                        <datalist id={`${fieldIdPrefix}-${field.name}-addresses`}>
                          {(lookupOptions['field:addressOfDelivery'] ?? []).map(
                            (address) => (
                              <option key={address.id} value={address.id} />
                            )
                          )}
                        </datalist>
                      </>
                    ) : field.type === 'textarea' ? (
                      <>
                      <textarea
                        className="form-control"
                        id={`${fieldIdPrefix}-${field.name}-${index}`}
                        name={field.name}
                        required={field.required ?? !isCandidateEnquiry}
                        readOnly={field.readOnly}
                        rows={3}
                        defaultValue={initialValues?.fields[field.name]}
                      />
                      </>
                    ) : (
                      <input
                        className="form-control"
                        id={`${fieldIdPrefix}-${field.name}-${index}`}
                        name={field.name}
                        type={field.type ?? 'text'}
                        step={field.step}
                        required={field.required ?? !isCandidateEnquiry}
                          readOnly={field.readOnly || (module === 'gl' && (title === 'Create HSN' || title === 'Create SAC') && field.name === 'igstRate')}
                          defaultValue={
                            initialValues?.fields[field.name] ??
                            field.defaultValue
                          }
                        onMouseEnter={async (event) => {
                          if (!field.copyOnHover) return
                          const value = event.currentTarget.value
                          if (!value) return
                          try {
                            await navigator.clipboard.writeText(value)
                            setSuccessMessage('Copied')
                          } catch {
                            setError('Unable to copy PAN. Please copy it manually.')
                          }
                        }}
                        onChange={async (e) => {
  if (isGateEntryPage && field.name === 'scanCopy') {
    const file = e.currentTarget.files?.[0]
    if (file) {
      try {
        let text = ''
        if (/\.(jpg|jpeg|png)$/i.test(file.name)) {
          const worker = await createWorker('eng')
          const result = await worker.recognize(file)
          text = result.data.text
          await worker.terminate()
        } else {
          text = await extractQuotationDocument(file)
        }
        const extracted = gateExtractValues(text)
        for (const [name, value] of Object.entries(extracted)) {
          if (!value) continue
          const input = formInput(name)
          if (input) input.value = value
          const row = inventoryItemRows[0]
          if (row) {
            const itemInput = getInputForRow(row.id, name)
            if (itemInput) itemInput.value = value
          }
        }
        if (e.currentTarget.form) calculateFormValues(e.currentTarget.form)
        setSuccessMessage('Document read. Review extracted values before saving.')
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : 'Gate Entry document could not be read.'
        )
      }
    }
  }
  if (
    module === 'purchase' &&
    title === 'Quotation Comparison' &&
    field.name === 'quotationDocument'
  ) {
    const file = e.currentTarget.files?.[0]
    if (file) {
      try {
        let text = ''
        if (/\.(jpg|jpeg|png)$/i.test(file.name)) {
          const worker = await createWorker('eng')
          const result = await worker.recognize(file)
          text = result.data.text
          await worker.terminate()
        } else {
          text = await extractQuotationDocument(file)
        }
        const extracted = quotationExtractValues(text)
        for (const name of Object.keys(extracted)) {
          const value = extracted[name]
          if (!value) continue
          const input = formInput(name)
          if (input) input.value = value
          const row = inventoryItemRows[0]
          if (row) {
            const itemInput = getInputForRow(row.id, name)
            if (itemInput) itemInput.value = value
          }
        }
        setSuccessMessage('Document read. Review extracted values before saving.')
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : 'Quotation document could not be read.'
        )
      }
    }
  }
  const normalizedFieldName = field.name.toLowerCase().replace(/[^a-z0-9]/g, '')

  if (
    field.uppercase ||
    normalizedFieldName.includes('pan') ||
    normalizedFieldName.includes('gstin')
  ) {
      e.currentTarget.value = e.currentTarget.value.toUpperCase()
    }
    if (
      module === 'gl' &&
      (title === 'Create HSN' || title === 'Create SAC') &&
      (field.name === 'cgstRate' || field.name === 'sgstRate')
    ) {
      const form = e.currentTarget.form
      const cgst = Number((form?.elements.namedItem('cgstRate') as HTMLInputElement | null)?.value || 0)
      const sgst = Number((form?.elements.namedItem('sgstRate') as HTMLInputElement | null)?.value || 0)
      const igst = form?.elements.namedItem('igstRate') as HTMLInputElement | null
      if (igst) igst.value = String(Number((cgst + sgst).toFixed(4)))
    }
    if (sameAsConsignee && module === 'ar' &&
        (isInvoiceForGoods || title === 'Proforma Invoice') &&
        field.name.startsWith('consignee')) copyConsigneeToBuyer()
      onFieldChange?.(field.name, e.currentTarget.value)
  }}
                        />
                    )}
                  </div>
                  {isVendorRegistration &&
                    field.name === 'contactPersonName' && (
                      <Fragment key="vendor-addresses">
                        <div className="col-12 mt-2">
                          <h2 className="h5 border-bottom pb-2 mb-0">
                            {itemSectionTitle}
                          </h2>
                        </div>
                        {inventoryItemRows.map((row, rowIndex) => (
                          <Fragment key={row.id}>
                            <div className="col-12">
                              <div className="d-flex justify-content-between align-items-center">
                                <strong>{itemSectionTitle} {rowIndex + 1}</strong>
                                {inventoryItemRows.length > 1 && (
                                  <button
                                    type="button"
                                    className="btn btn-outline-danger btn-sm"
                                    onClick={() =>
                                      setInventoryItemRows((current) =>
                                        current.filter((item) => item.id !== row.id)
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                            {itemFields.map((itemField) =>
                              renderDynamicField(
                                itemField,
                                row.id,
                                'inventoryItem',
                                rowIndex
                              )
                            )}
                          </Fragment>
                        ))}
                        <div className="col-12">
                          <button
                            type="button"
                            className="btn btn-outline-primary"
                            onClick={() =>
                              setInventoryItemRows((current) => [
                                ...current,
                                { id: crypto.randomUUID() }
                              ])
                            }
                          >
                            {itemAddLabel}
                          </button>
                        </div>
                      </Fragment>
                    )}
                </Fragment>
              )
            })}
            {isInventoryDetailForm && !isVendorRegistration && (
  <Fragment>
    {!isQuotationComparison && (
      <div className="col-12 mt-2">
        <h2 className="h5 border-bottom pb-2 mb-0">{itemSectionTitle}</h2>
      </div>
    )}

              {isInventoryDetailForm && (
  <Fragment>
    

    {isQuotationComparison ? (
      <div className="col-12">
        <div className="table-responsive">
          <table className="table table-bordered table-sm align-middle mb-0">
            <thead>
              <tr>
                <th className="bg-light" style={{ minWidth: 280 }}>
                  Vendor Details
                </th>
                {quotationVendorGroups.map((group, vendorIndex) => {
                  const row = group.rows[0]
                  return (
                    <th
                      key={`vendor-header-${group.key}`}
                      className={lowestTotalVendorKey === group.key ? 'table-success' : ''}
                      style={{ minWidth: 220 }}
                    >
                      <div className="d-flex justify-content-between">
                        <strong>Vendor {vendorIndex + 1}</strong>
                        {quotationVendorGroups.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() =>
                              setInventoryItemRows((current) =>
                                current.filter(
                                  (item) => !group.rows.some((candidate) => candidate.id === item.id)
                                )
                              )
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {renderComparisonField('vendorname', row.id, vendorIndex)}
                      {[
                        'streetNumber',
                        'streetName',
                        'city',
                        'state',
                        'country',
                        'zipcode'
                      ].map((fieldName) =>
                        renderComparisonField(fieldName, row.id, vendorIndex)
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th className="bg-light">Quote Details</th>
                {quotationVendorGroups.map((group, vendorIndex) => {
                  const row = group.rows[0]
                  return (
                    <td key={`quote-details-${group.key}`}>
                      {renderComparisonField('quotationNumber', row.id, vendorIndex)}
                      {renderComparisonField('quotationDate', row.id, vendorIndex)}
                      {renderComparisonField('validityTill', row.id, vendorIndex)}
                      {renderComparisonField('quotationDocument', row.id, vendorIndex)}
                    </td>
                  )
                })}
              </tr>
              <tr>
                <th className="bg-light">Product Details</th>
                {quotationVendorGroups.map((group, vendorIndex) => (
                  <td key={`items-${group.key}`}>
                    {group.rows.map((row, productIndex) => (
                      <div
                        key={`item-${row.id}`}
                        className={lowestRateRowIds.has(row.id) ? 'table-success p-1 mb-1' : 'p-1 mb-1'}
                      >
                        <strong className="small">Item {productIndex + 1}</strong>
                        {renderComparisonField('item', row.id, vendorIndex)}
                        {renderComparisonField('description', row.id, vendorIndex)}
                        {renderComparisonField('quantity', row.id, vendorIndex)}
                        {renderComparisonField('uom', row.id, vendorIndex)}
                        {renderComparisonField('rate', row.id, vendorIndex)}
                        {renderComparisonField('gstRate', row.id, vendorIndex)}
                        {renderComparisonField('amount', row.id, vendorIndex)}
                        {renderComparisonField('tax', row.id, vendorIndex)}
                        {renderComparisonField('totalAmount', row.id, vendorIndex)}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => addQuotationItem(group.key)}
                    >
                      + Add Item
                    </button>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="bg-light">Tax</th>
                {quotationVendorGroups.map((group) => {
                  const totals = quotationVendorTotals.find(
                    (vendor) => vendor.key === group.key
                  )
                  return (
                    <td key={`tax-${group.key}`}>
                      {totals ? totals.tax.toFixed(2) : '0.00'}
                    </td>
                  )
                })}
              </tr>
              <tr>
                <th className="bg-light">Total</th>
                {quotationVendorGroups.map((group) => {
                  const totals = quotationVendorTotals.find(
                    (vendor) => vendor.key === group.key
                  )
                  return (
                    <td
                      key={`total-${group.key}`}
                      className={lowestTotalVendorKey === group.key ? 'table-success' : ''}
                    >
                      {totals ? totals.total.toFixed(2) : '0.00'}
                    </td>
                  )
                })}
              </tr>
              {[
                ['deliveryterms', 'Delivery Terms'],
                ['paymentterms', 'Payment Terms'],
                ['additionalTerms&Conditions', 'Additional Terms & Conditions']
              ].map(([fieldName, label]) => (
                <tr key={fieldName}>
                  <th className="bg-light">{label}</th>
                  {quotationVendorGroups.map((group, vendorIndex) => {
                    const row = group.rows[0]
                    return (
                      <td key={`${fieldName}-${group.key}`}>
                        {renderComparisonField(fieldName, row.id, vendorIndex)}
                      </td>
                    )
                  })}
                </tr>
              ))}
              <tr>
                <th className="bg-light">Create PO</th>
                {quotationVendorGroups.map((group) => (
                  <td key={`create-po-${group.key}`}>
                    {onCreatePurchaseOrder && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          const fields = Object.fromEntries(
                            fieldsRef.current.map((field) => [
                              field.name,
                              formInput(field.name)?.value ?? ''
                            ])
                          )
                          const sourceVendorRow = group.rows[0]
                          const vendorDetailNames = [
                            'vendorname',
                            'streetNumber',
                            'streetName',
                            'city',
                            'state',
                            'country',
                            'zipcode'
                          ]
                          const items = inventoryItemRows.map((itemRow) =>
                            Object.fromEntries(
                              itemFieldsRef.current.map((field) => {
                                const value =
                                  getInputForRow(itemRow.id, field.name)?.value ?? ''
                                const sourceValue =
                                  vendorDetailNames.includes(field.name)
                                    ? getInputForRow(sourceVendorRow.id, field.name)?.value ??
                                      sourceVendorRow.values?.[field.name] ??
                                      ''
                                    : ''
                                return [
                                  field.name,
                                  value || sourceValue
                                ]
                              })
                            )
                          )
                          onCreatePurchaseOrder(
                            { fields, items },
                            inventoryItemRows.findIndex(
                              (row) => row.id === group.rows[0].id
                            )
                          )
                        }}
                      >
                        Create PO
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    ) : (
      inventoryItemRows.map((row, rowIndex) => (
        <Fragment key={row.id}>
          <div className="col-12">
            <div className="d-flex justify-content-between align-items-center">
              <strong>Item {rowIndex + 1}</strong>
              {inventoryItemRows.length > 1 && (
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => {
                    setInventoryItemRows((current) =>
                      current.filter((item) => item.id !== row.id)
                    )
                    if (isProformaInvoice) {
                      const remainingTotal = inventoryItemRows
                        .filter((item) => item.id !== row.id)
                        .reduce(
                          (total, item) =>
                            total +
                            Number(
                              getInputForRow(item.id, 'totalAmount')?.value || 0
                            ),
                          0
                        )
                      setProformaGrandTotal(Number(remainingTotal.toFixed(2)))
                    }
                    if (isIndentPage) {
                      setIndentItemSelections((current) => {
                        const next = { ...current }
                        delete next[row.id]
                        return next
                      })
                    }
                    if (isGoodsIssuePage) {
                      setGoodsIssueItemSelections((current) => {
                        const next = { ...current }
                        delete next[row.id]
                        return next
                      })
                    }
                    if (isGoodsIssueSalePage) {
                      setGoodsIssueSaleItemSelections((current) => {
                        const next = { ...current }
                        delete next[row.id]
                        return next
                      })
                    }
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          {itemFields.map((field) => (
            <Fragment key={`${row.id}-${field.name}`}>
              {renderDynamicField(field, row.id, 'inventoryItem', rowIndex)}
              {isGoodsIssueSalePage &&
                rowIndex === 0 &&
                field.name === 'rate' && (
                  <div className="col-md-4">
                    <label
                      className="form-label"
                      htmlFor={`${fieldIdPrefix}-totalQuantity`}
                    >
                      Total
                    </label>
                    <input
                      className="form-control"
                      id={`${fieldIdPrefix}-totalQuantity`}
                      name="totalQuantity"
                      type="number"
                      readOnly
                    />
                  </div>
                )}
            </Fragment>
          ))}
          {isGoodsIssuePage && rowIndex === 0 && (
            <div className="col-md-3">
              <label
                className="form-label"
                htmlFor={`${fieldIdPrefix}-totalQuantity`}
              >
                Total Quantity
              </label>
              <input
                className="form-control"
                id={`${fieldIdPrefix}-totalQuantity`}
                name="totalQuantity"
                type="number"
                readOnly
              />
            </div>
          )}
          {onCreatePurchaseOrder && (
            <div className="col-12">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const fields = Object.fromEntries(
                    fieldsRef.current.map((field) => [
                      field.name,
                      formInput(field.name)?.value ?? ''
                    ])
                  )
                  const items = inventoryItemRows.map((itemRow) =>
                    Object.fromEntries(
                      itemFieldsRef.current.map((field) => [
                        field.name,
                        getInputForRow(itemRow.id, field.name)?.value ?? ''
                      ])
                    )
                  )
                  onCreatePurchaseOrder({ fields, items }, rowIndex)
                }}
              >
                Create PO
              </button>
            </div>
          )}
        </Fragment>
      ))
    )}

    <div className="col-12">
      
    </div>
  </Fragment>
)}

    <div className="col-12">
      <button
        type="button"
        className="btn btn-outline-primary"
        disabled={
          (isGoodsIssuePage && goodsIssueIndentItems.length === 0) ||
          (isGoodsIssueSalePage && goodsIssueProformaItems.length === 0)
        }
        onClick={() =>
          setInventoryItemRows((current) => [
            ...current,
            { id: crypto.randomUUID() }
          ])
        }
      >
        {itemAddLabel}
      </button>
    </div>
  </Fragment>
)}
            {fields.filter((field) => field.afterItems).map((field, index) => (
      <div className={field.columnClass ?? 'col-md-6'} key={`after-items-${field.name}-${index}`}>
          <label className="form-label" htmlFor={`${fieldIdPrefix}-${field.name}-after-items`}>
            {field.label}
          </label>
          {isArTermsEditorPage && field.name === 'otherTermsAndConditions' ? (
            <>
              <textarea
                className="form-control"
                id={`${fieldIdPrefix}-${field.name}-after-items`}
                name={field.name}
                required={field.required ?? !isCandidateEnquiry}
                readOnly
                onClick={openTermsEditor}
                placeholder="Click to add terms and conditions"
                rows={3}
                defaultValue={
                  initialValues?.fields[field.name] ??
                  field.defaultValue
                }
              />
            </>
          ) : field.type === 'select' && field.lookup === 'pincodes' ? (
            <>
              <input
                className="form-control"
                id={`${fieldIdPrefix}-${field.name}-after-items`}
                name={field.name}
                list={`${fieldIdPrefix}-${field.name}-after-items-options`}
                required={field.required ?? !isCandidateEnquiry}
                readOnly={field.readOnly}
                defaultValue={field.defaultValue}
              />
              <datalist
                id={`${fieldIdPrefix}-${field.name}-after-items-options`}
              >
                {(lookupOptions[`field:${field.name}`] ??
                  lookupOptions[field.lookup])?.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
              </datalist>
            </>
          ) : field.type === 'select' ? (
            <select
              className="form-select"
              id={`${fieldIdPrefix}-${field.name}-after-items`}
              name={field.name}
              required={field.required ?? !isCandidateEnquiry}
              defaultValue=""
            >
              <option value="" disabled>
                Select {field.label.toLowerCase()}
              </option>
              {field.options?.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="form-control"
              id={`${fieldIdPrefix}-${field.name}-after-items`}
              name={field.name}
              type={field.type ?? 'text'}
              required={field.required ?? !isCandidateEnquiry}
              readOnly={field.readOnly}
              defaultValue={
                initialValues?.fields[field.name] ??
                field.defaultValue
              }
            />
          )}
      </div>
            ))}
            {secondaryItemFields.length > 0 && (
              <Fragment>
                <div className="col-12 mt-2">
                  <h2 className="h5 border-bottom pb-2 mb-0">
                    {secondaryItemSectionTitle}
                  </h2>
                </div>
                {secondaryInventoryItemRows.map((row, rowIndex) => (
                  <Fragment key={row.id}>
                    <div className="col-12">
                      <div className="d-flex justify-content-between align-items-center">
                        <strong>{secondaryItemSectionTitle} {rowIndex + 1}</strong>
                        {secondaryInventoryItemRows.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            onClick={() =>
                              setSecondaryInventoryItemRows((current) =>
                                current.filter((item) => item.id !== row.id)
                              )
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                    {secondaryItemFields.map((field) =>
                      renderDynamicField(field, row.id, 'secondaryInventoryItem')
                    )}
                  </Fragment>
                ))}
                <div className="col-12">
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() =>
                      setSecondaryInventoryItemRows((current) => [
                        ...current,
                        { id: crypto.randomUUID() }
                      ])
                    }
                  >
                    {secondaryItemAddLabel}
                  </button>
                </div>
              </Fragment>
            )}
            <div className="col-12">
              <button className="btn btn-primary" type="submit" disabled={isSaving}>
                {isSaving
                  ? 'Sending…'
                  : isIndentPage
                    ? 'View'
                    : editingRecordId
                      ? `Update ${title}`
                      : `Add ${title}`}
              </button>
              {editingRecordId && (
                <button className="btn btn-secondary ms-2" type="button" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {termsEditorOpen && (
            <div
              className="modal d-block"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ar-terms-editor-title"
              style={{ background: 'rgba(0,0,0,0.45)' }}
            >
              <div
                className="modal-dialog modal-dialog-scrollable"
                style={{ width: 'min(230mm, 96vw)', maxWidth: '96vw' }}
              >
                <div className="modal-content">
                  <div className="modal-header">
                    <h2
                      className="modal-title h5"
                      id="ar-terms-editor-title"
                    >
                      Other Terms and Conditions
                    </h2>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close"
                      onClick={() => setTermsEditorOpen(false)}
                    />
                  </div>
                  <div className="modal-body d-flex justify-content-center">
                    <textarea
                      className="form-control"
                      aria-label="Other Terms and Conditions editor"
                      value={termsEditorContent}
                      onChange={(event) =>
                        setTermsEditorContent(event.currentTarget.value)
                      }
                      style={{
                        width: '210mm',
                        maxWidth: '100%',
                        minHeight: '297mm',
                        resize: 'vertical',
                        padding: '20mm',
                        fontFamily: 'serif',
                        lineHeight: 1.5
                      }}
                    />
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setTermsEditorOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        const input = formInput('otherTermsAndConditions')
                        if (input) {
                          input.value = termsEditorContent
                          input.dispatchEvent(new Event('input', { bubbles: true }))
                          input.dispatchEvent(new Event('change', { bubbles: true }))
                        }
                        setTermsEditorOpen(false)
                      }}
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isIndentPage && indentReviewValues && (
            <div
              className="modal d-block"
              role="dialog"
              aria-modal="true"
              aria-labelledby="indent-review-title"
              style={{ background: 'rgba(0,0,0,0.45)' }}
            >
              <div className="modal-dialog modal-lg modal-dialog-scrollable">
                <div className="modal-content">
                  <div className="modal-header">
                    <h2 className="modal-title h5" id="indent-review-title">
                      Review Indent
                    </h2>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close"
                      onClick={() => {
                        indentConfirmedRef.current = false
                        setIndentSubmissionStarted(false)
                        setIndentReviewValues(null)
                      }}
                    />
                  </div>
                  <div className="modal-body">
                    {fields.map((field) => {
                      const value = indentReviewValues[field.name] ?? ''
                      const displayValue = field.lookup
                        ? (lookupOptions[`field:${field.name}`] ?? lookupOptions[field.lookup])?.find(
                            (option) => String(option.id) === value
                          )?.label ?? value
                        : value
                      return (
                        <p key={field.name}>
                          <strong>{field.label}:</strong> {displayValue || '—'}
                        </p>
                      )
                    })}
                    <h3 className="h6">Item Details</h3>
                    <table className="table table-sm table-striped">
                      <thead>
                        <tr>
                          {itemFields.map((field) => (
                            <th key={field.name}>{field.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          try {
                            const rows = JSON.parse(indentReviewValues.items ?? '[]') as Array<
                              Record<string, unknown>
                            >
                            return rows.map((row, index) => (
                              <tr key={index}>
                                {itemFields.map((field) => {
                                  const value = String(row[field.name] ?? '')
                                  const label = field.lookup
                                    ? (lookupOptions[`field:${field.name}`] ?? lookupOptions[field.lookup])?.find(
                                        (option) => String(option.id) === value
                                      )?.label ?? value
                                    : value
                                  return <td key={field.name}>{label || '—'}</td>
                                })}
                              </tr>
                            ))
                          } catch {
                            return (
                              <tr>
                                <td colSpan={itemFields.length}>Invalid item details.</td>
                              </tr>
                            )
                          }
                        })()}
                      </tbody>
                    </table>
                  </div>
                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        indentConfirmedRef.current = false
                        setIndentSubmissionStarted(false)
                        setIndentReviewValues(null)
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isSaving || indentSubmissionStarted}
                      onClick={() => {
                        if (indentConfirmedRef.current) return
                        indentConfirmedRef.current = true
                        setIndentSubmissionStarted(true)
                        setIndentReviewValues(null)
                        formRef.current?.requestSubmit()
                      }}
                    >
                      OK / Confirm
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="table-responsive">
              <table className="table table-striped align-middle">
                <thead><tr>{fields.filter((field) => !field.hidden).map((field, index) => <th key={`${field.name}-${index}`} scope="col">{field.label}</th>)}{isInventoryDetailForm && <th scope="col">{itemSectionTitle}</th>}{secondaryItemFields.length > 0 && <th scope="col">{secondaryItemSectionTitle}</th>}{canEditRecords && <th scope="col">Actions</th>}</tr></thead>
                <tbody>
                  {records.length === 0 ? (
                      <tr><td className="text-center text-muted py-4" colSpan={fields.filter((field) => !field.hidden).length + (isInventoryDetailForm ? 1 : 0) + (secondaryItemFields.length > 0 ? 1 : 0) + (canEditRecords ? 1 : 0)}>{isLoadingRecords ? `Loading ${title.toLowerCase()} records…` : `No ${title.toLowerCase()} records have been added.`}</td></tr>
                  ) : records.map((record) => (
                    <tr key={record.id}>
                      {fields.filter((field) => !field.hidden).map((field, index) => (
                        <td
                          key={`${field.name}-${index}`}
                          style={
                            module === 'inventory' &&
                            title === 'Stock Group' &&
                            field.name === 'nameOfGroup' &&
                            isDefaultStockGroup(record.values[field.name] ?? '')
                              ? { fontWeight: 700 }
                              : isGLGroupPage &&
                                field.name === 'groupName' &&
                                isDefaultGLGroup(record)
                                ? { fontWeight: 700 }
                              : undefined
                          }
                        >
                          {field.image && record.values[field.name]
                            ? <img src={record.values[field.name]} alt={field.label} style={{ maxHeight: 32 }} />
                            : field.lookup
                            ? lookupOptions[field.lookup]?.find(
                                (option) => String(option.id) === record.values[field.name]
                              )?.label ?? record.values[field.name] ?? ''
                            : record.values[field.name] ?? ''}
                        </td>
                      ))}
                      {isInventoryDetailForm && (
                        <td>
                          {record.data &&
                            Array.isArray(
                            record.data[
                              module === 'purchase' && title === 'Vendor Registration'
                                ? 'addresses'
                                : 'items'
                            ]
                          )
                            ? (record.data[
                                module === 'purchase' && title === 'Vendor Registration'
                                  ? 'addresses'
                                  : 'items'
                              ] as Record<string, unknown>[]).map((item, itemIndex) => {
                                if (typeof item !== 'object' || item === null) return null
                                const detail = item as Record<string, unknown>
                                const itemLabel = itemFields.find((field) => field.name === 'item')?.lookup
                                  ? lookupOptions[itemFields.find((field) => field.name === 'item')?.lookup ?? '']?.find(
                                      (option) => String(option.id) === String(detail.item)
                                    )?.label ?? detail.item
                                  : detail.item ??
                                    [
                                      detail.streetNumber,
                                      detail.streetName,
                                      detail.city,
                                      detail.state,
                                      detail.country,
                                      detail.zipcode
                                    ].filter(Boolean).join(', ')
                                return (
                                  <div key={`${record.id}-${itemIndex}`}>
                                    {String(itemLabel ?? '')}
                                    {detail.quantity !== undefined ? ` × ${String(detail.quantity)}` : ''}
                                  </div>
                                )
                              })
                            : record.values[
                                module === 'purchase' && title === 'Vendor Registration'
                                  ? 'addresses'
                                  : 'items'
                              ] ?? ''}
                        </td>
                      )}
                      {secondaryItemFields.length > 0 && (
                        <td>
                          {Array.isArray(record.data?.bankAccounts)
                            ? (record.data.bankAccounts as Record<string, unknown>[]).map(
                                (bank, bankIndex) => (
                                  <div key={`${record.id}-bank-${bankIndex}`}>
                                    {String(bank.bankName ?? '')}
                                    {bank.accountNumber ? ` - ${String(bank.accountNumber)}` : ''}
                                  </div>
                                )
                              )
                            : record.values.bankAccounts ?? ''}
                        </td>
                      )}
                      {canEditRecords && (
                        <td>
                          {module === 'ar' &&
                            title === 'Proforma Invoice' &&
                            (record.data?.sentToProductionAt ? (
                              <span className="badge text-bg-success me-2">
                                Sent to Production
                              </span>
                            ) : (
                              <button
                                className="btn btn-sm btn-outline-success me-2"
                                type="button"
                                disabled={sendingProductionId === record.id}
                                onClick={() => void submitProformaToProduction(record)}
                              >
                                {sendingProductionId === record.id
                                  ? 'Submitting…'
                                  : 'Send To Production'}
                              </button>
                            ))}
                          {module === 'purchase' &&
                            title === 'Quotation Comparison' &&
                            onCreatePurchaseOrder &&
                            (Array.isArray(record.data?.items)
                              ? record.data.items as Array<Record<string, string>>
                              : []
                            ).map((_item, itemIndex) => (
                              <button
                                key={`create-po-${record.id}-${itemIndex}`}
                                className="btn btn-sm btn-outline-primary me-2"
                                type="button"
                                onClick={() =>
                                  onCreatePurchaseOrder({
                                    fields: record.values,
                                    items: Array.isArray(record.data?.items)
                                      ? record.data.items as Array<Record<string, string>>
                                      : []
                                  }, itemIndex)
                                }
                              >
                                Create PO
                              </button>
                            ))}
                          {!(isGLGroupPage && isDefaultGLGroup(record)) && (
                            <>
                              <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editRecord(record)}>
                                Edit
                              </button>
                              {(isPurchaseRecordForm || canDeleteModuleRecord) && (
                                <button
                                  className="btn btn-sm btn-outline-danger ms-2"
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void (isModuleRecordForm
                                    ? deleteModuleRecordFromList(record)
                                    : deletePurchaseRecordFromList(record))}
                                >
                                  Delete
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
          </div>
        </>
      )}
    </>
  )

  return embedded
    ? content
    : <ModulePageFrame module={module} page={title}>{content}</ModulePageFrame>
}

export default ModuleDataPage