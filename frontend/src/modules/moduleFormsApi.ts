import axios from 'axios'
import type { ModuleId } from './types'
import { getProfiles } from './profile/api'

const configuredApiUrl = import.meta.env.VITE_API_URL
  ?? import.meta.env.VITE_API_BASE_URL
  ?? 'http://localhost:8000'

const baseURL =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    configuredApiUrl.startsWith('http:'))
    ? ''
    : configuredApiUrl

const moduleFormsApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' }
})

export type ModuleFormRecord = {
  id: number
  payload: Record<string, unknown>
}

export type ModuleFormLookup = {
  id: number | string
  label: string
  parentGroupId?: number | string | null
  isDefault?: boolean | string
  description?: string | null
  gstRate?: number | string | null
  district?: string | null
  city?: string | null
}

export type DesignationRecord = {
  id: number
  designation_code: string
  designation_name: string
  department: string | null
  immediate_reporting_head: string | null
  role_and_responsibilities: string | null
  description: string | null
  created_at: string | null
  updated_at: string | null
}

export type DesignationPayload = {
  designationCode: string
  designation: string
  department: string
  reportingHead: string
  responsibilities: string
  description: string
}

export type CompanyHolidayRecord = {
  id: number
  holiday_name: string
  holiday_date: string
  location_office: string | null
  holiday_type: string | null
  description: string | null
  created_at: string | null
  updated_at: string | null
}

export type CompanyHolidayPayload = {
  holidayName: string
  holidayDate: string
  location: string
  holidayType: string
  description: string
}

export type SalaryDetailsRecord = {
  id: number
  employee_code: string | number | null
  effective_date: string | null
  employee_name?: string | null
  salary_offered_ctc: number | string | null
  yearly_increment: number | string | null
  basic: number | string | null
  allowance1: number | string | null
  allowance2: number | string | null
  allowance3: number | string | null
  allowance4: number | string | null
  allowance5: number | string | null
  allowance6: number | string | null
  arrears: number | string | null
  gross: number | string | null
  epf_deduction: number | string | null
  esi_insurance_deduction: number | string | null
  tds: number | string | null
  canteen_deduction: number | string | null
  advance_deduction: number | string | null
  loan_emi: number | string | null
  total_deductions: number | string | null
  net_salary: number | string | null
  epf_employer_share: number | string | null
  esi_employer_share: number | string | null
  insurance_employer_share: number | string | null
  transport_allowance: number | string | null
  canteen_allowance: number | string | null
  bonus: number | string | null
  total_ctc: number | string | null
}

export type SalaryDetailsPayload = Record<string, string | null>

export type AttendanceRecord = {
  id: number
  employee_code: number | null
  employee_display_code?: string | null
  employee_name: string | null
  attendance_month: string | null
  cl: number | string | null
  el: number | string | null
  pl: number | string | null
  lop: number | string | null
  nh: number | string | null
  sundays: number | string | null
  other_paid_days: number | string | null
  net_present_days: number | string | null
  net_payable_days: number | string | null
  cost_item: string | null
  cost_item_1: string | null
}

export type AttendancePayload = {
  employee_code: string
  employee_name: string
  attendance_month: string
  cl: number
  el: number
  pl: number
  lop: number
  other_paid_days: number
  nh: number
  sundays: number
  net_present_days: number
  net_payable_days: number
  cost_item: string | null
  cost_item_1: string | null
}

// Cost Element
export type CostElementRecord = {
  id: number
  name: string
}

export type CostElementPayload = {
  name: string
}

// Pay Structure
export type PayComponent = {
  id?: number
  name: string
  type: 'Earning' | 'Deduction' | 'Employer Contribution' | 'Gross'
  calculation:
    | 'Fixed Amount'
    | 'Percentage of CTC'
    | 'Percentage of Basic'
  value: string | number
  costElement: string
  glAccount?: string
}

export type PayStructureRecord = {
  id: number
  name: string
  effective_from: string
  components: PayComponent[]
}

export type PayStructurePayload = {
  name: string
  effective_from: string
  components: PayComponent[]
}

const resourceByTitle: Partial<Record<ModuleId, Record<string, string>>> = {
  inventory: {
    'Unit of Measurement': 'units',
    'Gate Entry': 'gate-entries',
    'Stock Group': 'stock-groups',
    'Stock Item': 'stock-items',
    Indent: 'indents',
    'Material Receipt Note': 'material-receipt-notes',
    'Delivery Challan (Inward)': 'delivery-challans-inward',
    'Delivery Challan (Outward)': 'delivery-challans-outward',
    'Goods Issue (For Consumption)': 'goods-issues',
      'Goods Issue (For Sale)': 'goods-issue-sales'
  },
  ar: {
    'Customer Registration': 'customers',
    'Invoice for Goods': 'invoices',
    'Proforma Invoice': 'proforma-invoices',
    Quotation: 'quotations',
    'Tax Invoice': 'tax-invoices'
  },
  gl: {
    'Tax Type': 'tax-types',
    Group: 'groups',
    'GL Account': 'accounts',
    'Create HSN': 'hsn-masters',
    'Create SAC': 'sac-masters',
    'Bank Accounts': 'bank-accounts',
    'Check Book': 'cheque-ranges',
    'OD Limit': 'od-limits',
    'Tax Applicability': 'tax-applicability',
    'Bank OCC Account / OD Account / CC Account': 'bank-accounts',
    'Bank OCC Account': 'bank-accounts',
    'OD Account': 'bank-accounts',
    'CC Account': 'bank-accounts',
    'Fixed Assets': 'fixed-assets',
    'Secured Loans': 'secured-loans',
    'Unsecured Loans': 'unsecured-loans',
    'Sundry Creditors': 'sundry-creditors',
    'Sundry Debtors': 'sundry-debtors'
  }
}

const unwrapError = (error: unknown): Error => {
  if (axios.isAxiosError<{ detail?: string | Array<{ msg?: string }> }>(error)) {
    const detail = error.response?.data?.detail
    const message = Array.isArray(detail)
      ? detail.map((issue) => issue.msg).filter(Boolean).join('; ')
      : detail

    return new Error(
      typeof message === 'string' && message
        ? message
        : error.message || 'Module API request failed.'
    )
  }

  return error instanceof Error
    ? error
    : new Error('Module API request failed.')
}

const request = async <T,>(operation: () => Promise<T>): Promise<T> => {
  try {
    return await operation()
  } catch (error) {
    throw unwrapError(error)
  }
}

export const getModuleFormResource = (module: ModuleId, title: string) =>
  resourceByTitle[module]?.[title.trim()]

const designationsPath = '/api/v1/hr/designations/'
const companyHolidaysPath = '/api/v1/company-holidays/'
const salaryDetailsPath = '/api/v1/salary-details/'
const attendancePath = '/api/v1/attendance/'
const costElementsPath = '/api/v1/gl-transactions/cost-elements'
const payStructuresPath = '/api/v1/pay-structures/'

export const getDesignations = () =>
  request(() =>
    moduleFormsApi.get<DesignationRecord[]>(designationsPath)
      .then((response) => response.data)
  )

export const createDesignation = (payload: DesignationPayload) =>
  request(() =>
    moduleFormsApi.post<DesignationRecord>(designationsPath, payload)
      .then((response) => response.data)
  )

export const getCompanyHolidays = (month?: string) =>
  request(() =>
    moduleFormsApi.get<CompanyHolidayRecord[]>(companyHolidaysPath, {
      params: month ? { month } : undefined
    }).then((response) => response.data)
  )

export const createCompanyHoliday = (payload: CompanyHolidayPayload) =>
  request(() =>
    moduleFormsApi.post<CompanyHolidayRecord>(companyHolidaysPath, payload)
      .then((response) => response.data)
  )

export const updateCompanyHoliday = (
  id: string,
  payload: CompanyHolidayPayload
) =>
  request(() =>
    moduleFormsApi.put<CompanyHolidayRecord>(
      `${companyHolidaysPath}${encodeURIComponent(id)}`,
      payload
    ).then((response) => response.data)
  )

export const getSalaryDetails = () =>
  request(() =>
    moduleFormsApi.get<SalaryDetailsRecord[]>(salaryDetailsPath)
      .then((response) => response.data)
  )

export const createSalaryDetails = (payload: SalaryDetailsPayload) =>
  request(() =>
    moduleFormsApi.post<SalaryDetailsRecord>(salaryDetailsPath, payload)
      .then((response) => response.data)
  )

export const updateSalaryDetails = (
  id: string,
  payload: SalaryDetailsPayload
) =>
  request(() =>
    moduleFormsApi.put<SalaryDetailsRecord>(
      `${salaryDetailsPath}${encodeURIComponent(id)}`,
      payload
    ).then((response) => response.data)
  )

export const getAttendanceRecords = (
  employeeCode?: string,
  attendanceMonth?: string
) =>
  request(() =>
    moduleFormsApi.get<AttendanceRecord[]>(attendancePath, {
      params: {
        ...(employeeCode ? { employee_code: employeeCode } : {}),
        ...(attendanceMonth ? { attendance_month: attendanceMonth } : {})
      }
    }).then((response) => response.data)
  )

export const createAttendanceRecord = (payload: AttendancePayload) =>
  request(() =>
    moduleFormsApi.post<AttendanceRecord>(attendancePath, payload)
      .then((response) => response.data)
  )

export const updateAttendanceRecord = (
  id: number,
  payload: AttendancePayload
) =>
  request(() =>
    moduleFormsApi.put<AttendanceRecord>(
      `${attendancePath}${encodeURIComponent(id)}`,
      payload
    ).then((response) => response.data)
  )

// Cost Element API functions
export const getCostElements = () =>
  request(() =>
    moduleFormsApi.get<CostElementRecord[]>(costElementsPath)
      .then((response) => response.data)
  )

export const createCostElement = (payload: CostElementPayload) =>
  request(() =>
    moduleFormsApi.post<CostElementRecord>(costElementsPath, payload)
      .then((response) => response.data)
  )

export const updateCostElement = (
  id: number,
  payload: CostElementPayload
) =>
  request(() =>
    moduleFormsApi.put<CostElementRecord>(
      `${costElementsPath}/${encodeURIComponent(id)}`,
      payload
    ).then((response) => response.data)
  )

export const deleteCostElement = (id: number) =>
  request(() =>
    moduleFormsApi.delete(
      `${costElementsPath}/${encodeURIComponent(id)}`
    )
  )
  // Pay Structure API functions
export const getPayStructures = () =>
  request(() =>
    moduleFormsApi.get<PayStructureRecord[]>(payStructuresPath)
      .then((response) => response.data)
  )

export const getPayStructure = (id: number) =>
  request(() =>
    moduleFormsApi.get<PayStructureRecord>(
      `${payStructuresPath}${encodeURIComponent(id)}`
    ).then((response) => response.data)
  )

export const createPayStructure = (payload: PayStructurePayload) =>
  request(() =>
    moduleFormsApi.post<PayStructureRecord>(payStructuresPath, payload)
      .then((response) => response.data)
  )

export const updatePayStructure = (
  id: number,
  payload: PayStructurePayload
) =>
  request(() =>
    moduleFormsApi.put<PayStructureRecord>(
      `${payStructuresPath}${encodeURIComponent(id)}`,
      payload
    ).then((response) => response.data)
  )

export const deletePayStructure = (id: number) =>
  request(() =>
    moduleFormsApi.delete(
      `${payStructuresPath}${encodeURIComponent(id)}`
    )
  )

const resourcePath = (module: ModuleId, resource: string) =>
  `/api/v1/module-forms/${encodeURIComponent(module)}/${encodeURIComponent(resource)}`

export const getModuleFormRecords = (module: ModuleId, resource: string) =>
  request(() =>
    moduleFormsApi.get<ModuleFormRecord[]>(resourcePath(module, resource))
      .then((response) => response.data)
  )

export const getProductionPendingOrders = () =>
  request(() =>
    moduleFormsApi.get<ModuleFormRecord[]>(
      '/api/v1/module-forms/production/pending-orders'
    ).then((response) => response.data)
  )

export const getModuleFormRecord = (
  module: ModuleId,
  resource: string,
  id: string
) =>
  request(() =>
    moduleFormsApi.get<ModuleFormRecord>(
      `${resourcePath(module, resource)}/${encodeURIComponent(id)}`
    ).then((response) => response.data)
  )

export const createModuleFormRecord = (
  module: ModuleId,
  resource: string,
  payload: Record<string, string>
) =>
  request(() =>
    moduleFormsApi.post<ModuleFormRecord>(
      resourcePath(module, resource),
      { payload }
    ).then((response) => response.data)
  )

export const updateModuleFormRecord = (
  module: ModuleId,
  resource: string,
  id: string,
  payload: Record<string, string>
) =>
  request(() =>
    moduleFormsApi.put<ModuleFormRecord>(
      `${resourcePath(module, resource)}/${encodeURIComponent(id)}`,
      { payload }
    ).then((response) => response.data)
  )

export const sendProformaToProduction = (id: string) =>
  request(() =>
    moduleFormsApi.post<ModuleFormRecord>(
      `${resourcePath('ar', 'proforma-invoices')}/${encodeURIComponent(id)}/send-to-production`
    ).then((response) => response.data)
  )

export const deleteModuleFormRecord = (
  module: ModuleId,
  resource: string,
  id: string
) =>
  request(() =>
    moduleFormsApi.delete(
      `${resourcePath(module, resource)}/${encodeURIComponent(id)}`
    )
  )

export const getModuleFormLookups = (
  module: ModuleId,
  resource: string,
  params?: {
    country_id?: number | string
    state_name?: string
  }
) => {
  if (
    module === 'purchase' &&
    ['name&address', 'address'].includes(resource)
  ) {
    return request(async () => {
      const profiles = await getProfiles()
      return profiles.map((profile) => {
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
            resource === 'name&address'
              ? `${String(profile.nameOfOrganization ?? '')} - ${address}`
              : address
        }
      })
    })
  }
  return request(() =>
    moduleFormsApi.get<ModuleFormLookup[]>(
      `/api/v1/module-forms/${encodeURIComponent(module)}/lookups/${encodeURIComponent(resource)}`,
      {
        params: {
          ...(params?.country_id
            ? { country_id: params.country_id }
            : {}),
          ...(params?.state_name
            ? { state_name: params.state_name }
            : {})
        }
      }
    ).then((response) => response.data)
  )
}

export const uploadModuleFormFile = (
  module: ModuleId,
  file: File
) =>
  request(() => {
    const formData = new FormData()
    formData.append('file', file)

    return moduleFormsApi
      .post<{ path: string }>(
        `/api/v1/module-forms/${encodeURIComponent(module)}/uploads`,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' }
        }
      )
      .then((response) => response.data)
  })