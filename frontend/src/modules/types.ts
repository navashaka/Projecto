export type ModuleId = 'hr' | 'gl' | 'ar' | 'inventory' | 'purchase' | 'bank' | 'create organization' | 'production'

export type ModulePageInitialValues = {
  fields: Record<string, string>
  items: Array<Record<string, string>>
}

export type ModulePageSelection = {
  module: ModuleId
  page: string
  purchaseOrderPrefill?: ModulePageInitialValues
  bankAccountPrefill?: ModulePageInitialValues
}

export type ModulePageField = {
  name: string
  label: string
  section?: string
  type?: 'text' | 'date' | 'datetime-local' | 'email' | 'number' | 'month' | 'time' | 'tel' | 'select' | 'textarea' | 'file'
  options?: string[]
  lookup?: string
  actionOption?: {
    label: string
    onSelect: () => void
  }
  required?: boolean
  uppercase?: boolean
  readOnly?: boolean
  copyOnHover?: boolean
  defaultValue?: string
  step?: number | 'any'
  hidden?: boolean
  image?: boolean
  afterItems?: boolean
  columnClass?: string
  visibleWhen?: Array<{
    field: string
    values: string[]
    lookupLabel?: boolean
  }>
}
