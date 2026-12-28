import type { ComponentType } from 'react'
import {
  CustomerPage,
  InvoicePage,
  ProformaInvoicePage,
  QuotationPage
} from './ARPages'

export const arPages: Record<string, ComponentType> = {
  customer: CustomerPage,
  invoice: InvoicePage,
  'proforma-invoice': ProformaInvoicePage,
  quotation: QuotationPage
}
