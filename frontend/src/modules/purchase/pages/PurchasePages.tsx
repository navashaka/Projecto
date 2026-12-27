import ModuleDataPage from '../../shared/ModuleDataPage'
import { useAppStore } from '../../../store'
import type { ModulePageInitialValues, ModulePageSelection } from '../../types'

const quotationDateDefault = (() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})()
const purchaseDateDefault = (() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})()

export const VendorPage = () => (
  <ModuleDataPage module="purchase" title="Vendor Registration" fields={[
    { name: 'vendorName', label: 'Vendor name' },
    { name: 'email', label: 'Email ID', type: 'email' },
    { name: 'phone', label: 'Contact Number' },
    { name: 'contactPersonName', label: 'Contact Person Name' },
    { name: 'streetNumber', label: 'Street/Area', hidden: true },
    { name: 'streetName', label: 'Village / Town / District', hidden: true },
    { name: 'city', label: 'City', hidden: true },
    { name: 'state', label: 'State', type: 'select', lookup: 'states', hidden: true },
    { name: 'country', label: 'Country', type: 'select', lookup: 'countries', hidden: true },
    { name: 'zipcode', label: 'Pincode', type: 'select', lookup: 'pincodes', hidden: true },
    { name: 'pan', label: 'PAN', copyOnHover: true },
    { name: 'gstin', label: 'GSTIN' },
    { name: 'bankName', label: 'Bank Name' , section: 'Bank Details'},
    { name: 'accountNumber', label: 'Account Number' },
    { name: 'ifscCode', label: 'IFSC Code' },
    { name: 'msmeStatus', label: 'MSME Status', section: 'MSME Details', type: 'select', options: ['Registered', 'Unregistered'] },
    { name: 'msmeNumber', label: 'MSME Number' , required: false, visibleWhen: [
        { field: 'msmeStatus', values: ['Registered'] }
      ]},
    
    { name: 'activity', label: 'Activity', type: 'select', required: false, options: ['Manufacturer', 'Service Provider', 'Trader'], visibleWhen: [
        { field: 'msmeStatus', values: ['Registered'], }, 
      ]},
  ]} itemSectionTitle="Address" itemAddLabel="+ Add Address" itemFields={[
    { name: 'streetNumber', label: 'Street/Area' },
    { name: 'streetName', label: 'Village / Town / District' },
    { name: 'city', label: 'City' },
    { name: 'state', label: 'State', type: 'select', lookup: 'states' },
    { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
    { name: 'zipcode', label: 'Pincode', type: 'select', lookup: 'pincodes' }
  ]} />
)

export const AdvanceRequisitionPage = () => {
  const session = useAppStore((state) => state.session)
  return <ModuleDataPage module="purchase" title="Advance Requisition" fields={[
    { name: 'vendorname', label: 'Vendor Name', type: 'select', lookup: 'vendors' },
    { name: 'vendorId', label: 'Vendor ID', hidden: true },
    { name: 'purchaseOrderNumber', label: 'Purchase Order Number', type: 'select', lookup: 'purchase-orders' },
    { name: 'purchaseOrderId', label: 'Purchase Order ID', hidden: true },
    { name: 'purchaseOrderDate', label: 'Purchase Order Date', type: 'date' },
    { name: 'streetNumber', label: 'Street/Area' },
    { name: 'streetName', label: 'Village / Town / District' },
    { name: 'city', label: 'City' },
    { name: 'state', label: 'State', type: 'select', lookup: 'states' },
    { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
    { name: 'zipcode', label: 'Zip Code', type: 'select', lookup: 'pincodes' },
    { name: 'bankName', label: 'Bank Name' , section: 'Bank Details' },
    { name: 'accountNumber', label: 'Account Number' },
    { name: 'ifscCode', label: 'IFSC Code' },
    { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'] },
    { name: 'payBy', label: 'Pay By', type: 'date' },
    { name: 'PurchaseOrderValueBeforeGST', label: 'Purchase Order Value Before GST', type: 'number' },
    { name: 'purchaseOrderValueAfterGST', label: 'Purchase Order Value After GST', type: 'number' },
    { name: 'advanceRequestedAmount', label: 'Advance Requested Amount', type: 'number' },
    { name: 'createdBy', label: 'Created by', defaultValue: session?.name ?? '' },
    { name: 'createdByEmployeeId', label: 'Employee ID', hidden: true, defaultValue: session?.employee_id ? String(session.employee_id) : '' },
    { name: 'createdByEmployeeName', label: 'Employee Name', readOnly: true, defaultValue: session?.employee_name ?? session?.name ?? '' },
    { name: 'createdByDesignation', label: 'Employee Designation', readOnly: true, defaultValue: session?.designation ?? '' },
    { name: 'createdBySignature', label: 'Employee Signature', readOnly: true, image: true, defaultValue: session?.signature ?? '' },
    { name: 'checkedBy', label: 'Checked by' },
    { name: 'approvedBy', label: 'Approved by' }
  ]} />
}

type PurchasePageProps = {
  onSelectPage?: (selection: ModulePageSelection) => void
  initialValues?: ModulePageInitialValues
}

export const QuotationComparisonPage = ({ onSelectPage }: PurchasePageProps) => (
  <ModuleDataPage module="purchase" title="Quotation Comparison" fields={[
    { name: 'quotationNumber', label: 'Quotation Number', required: false, hidden: true },
    { name: 'quotationDate', label: 'Quotation date', type: 'date', defaultValue: quotationDateDefault, hidden: true },
    { name: 'quotationDocument', label: 'Quotation Document', type: 'file', required: false, hidden: true },
    { name: 'deliveryterms', label: 'Delivery Terms', hidden: true },
    { name: 'paymentterms', label: 'Payment Terms', hidden: true },
    { name: 'additionalTerms&Conditions', label: 'Additional Terms & Conditions', hidden: true },
  ]} itemFields={[
    { name: 'vendorname', label: 'Vendor Name', type: 'select', lookup: 'vendors' },
    { name: 'quotationNumber', label: 'Quotation Number', readOnly: true, required: false },
    { name: 'quotationDate', label: 'Quotation date', type: 'date', defaultValue: quotationDateDefault },
    { name: 'quotationDocument', label: 'Quotation Document', type: 'file', required: false },
    { name: 'deliveryterms', label: 'Delivery Terms' },
    { name: 'paymentterms', label: 'Payment Terms' },
    { name: 'additionalTerms&Conditions', label: 'Additional Terms & Conditions' },
    { name: 'streetNumber', label: 'Street/Area' },
    { name: 'streetName', label: 'Village / Town / District' },
    { name: 'city', label: 'City' },
    { name: 'state', label: 'State', type: 'select', lookup: 'states' },
    { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
    { name: 'zipcode', label: 'Pincode', type: 'select', lookup: 'pincodes' },
    { name: 'validityTill', label: 'Validity Till', type: 'date' },
    { name: 'item', label: 'Item', type: 'select', lookup: 'stock-items' },
    { name: 'description', label: 'Description' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'uom', label: 'UOM' },
    { name: 'rate', label: 'Rate', type: 'number' },
    { name: 'gstRate', label: 'GST Rate', type: 'number', readOnly: true, defaultValue: '18' },
    { name: 'amount', label: 'Amount', type: 'number', readOnly: true },
    { name: 'tax', label: 'Tax', type: 'number', readOnly: true },
    { name: 'totalAmount', label: 'Total', type: 'number', readOnly: true },
  ]} itemSectionTitle="Vendor Details" itemAddLabel="+ Add Vendor"
    onCreatePurchaseOrder={(values, itemIndex = 0) => {
      const selected = values.items[itemIndex] ?? {}
      const vendorItems = values.items.filter(
        (item) =>
          item.vendorname === selected.vendorname &&
          Boolean(selected.vendorname)
      )
      const itemsForVendor =
        vendorItems.length > 0 ? vendorItems : [selected]
      const item = itemsForVendor[0] ?? {}
      onSelectPage?.({
        module: 'purchase',
        page: 'purchase-order',
        purchaseOrderPrefill: {
          fields: {
            quotationNumber: item.quotationNumber ?? values.fields.quotationNumber ?? '',
            quotationDate: item.quotationDate ?? values.fields.quotationDate ?? '',
            quotationDocument: item.quotationDocument ?? '',
            Deliveryterms: item.deliveryterms ?? values.fields.deliveryterms ?? '',
            Paymentterms: item.paymentterms ?? values.fields.paymentterms ?? '',
            'additionalTerms&Conditions':
              item['additionalTerms&Conditions'] ??
              values.fields['additionalTerms&Conditions'] ??
              '',
            vendorname: item.vendorname ?? '',
            streetNumber: item.streetNumber ?? '',
            streetName: item.streetName ?? '',
            city: item.city ?? '',
            state: item.state ?? '',
            country: item.country ?? '',
            zipcode: item.zipcode ?? ''
          },
          items: itemsForVendor.map((vendorItem) => ({
            item: vendorItem.item ?? '',
            description: vendorItem.description ?? '',
            quantity: vendorItem.quantity ?? '',
            uom: vendorItem.uom ?? '',
            rate: vendorItem.rate ?? '',
            gstRate: vendorItem.gstRate ?? '',
            amount: vendorItem.amount ?? '',
            tax: vendorItem.tax ?? '',
            totalAmount: vendorItem.totalAmount ?? ''
          }))
        }
      })
    }}
  />
)

export const PurchaseOrderPage = ({ initialValues }: PurchasePageProps) => (
  <ModuleDataPage module="purchase" title="Purchase Order" fields={[
    { name: 'orderNumber', label: 'Order number', readOnly: true, required: false },
    { name: 'orderDate', label: 'Order date', type: 'date', readOnly: true, defaultValue: purchaseDateDefault },
    { name: 'select gst purchased by', label: 'Select GST purchased by', type: 'select', lookup: 'name&address' },
    { name: 'select gst delivery at', label: 'Select GST delivery at', type: 'select', lookup: 'address' },
    { name: 'indentNumber', label: 'Indent number', type: 'select', lookup: 'indents' },
    { name: 'indentDate', label: 'Indent date', type: 'date' },
    { name: 'quotationNumber', label: 'Quotation number', type: 'select', lookup: 'quotation-comparisons' },
    { name: 'quotationDate', label: 'Quotation date', type: 'date', readOnly: true },
    { name: 'quotationDocument', label: 'Quotation Document', type: 'file', required: false },
    { name: 'vendorname', label: 'Vendor Name', type: 'select', lookup: 'vendors' },
    { name: 'vendorId', label: 'Vendor ID', hidden: true },
    { name: 'streetNumber', label: 'Street/Area' },
    { name: 'streetName', label: 'Street Name' },
    { name: 'city', label: 'City' },
    { name: 'state', label: 'State', type: 'select', lookup: 'states' },
    { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
    { name: 'zipcode', label: 'Zip Code', type: 'select', lookup: 'pincodes' },
    { name: 'bankName', label: 'Bank Name' },
    { name: 'accountNumber', label: 'Account Number' },
    { name: 'ifscCode', label: 'IFSC Code' },
    { name: 'Deliveryterms', label: 'Delivery Terms', afterItems: true },
    { name: 'Paymentterms', label: 'Payment Terms', afterItems: true },
    { name: 'defaultTerms&Conditions', label: 'Default Terms & Conditions', afterItems: true },
    { name: 'additionalTerms&Conditions', label: 'Additional Terms & Conditions', afterItems: true },
    { name: 'createdBy', label: 'Created by', required: false },
    { name: 'checkedBy', label: 'Checked by', required: false },
    { name: 'approvedBy', label: 'Approved by', required: false }
  ]} itemFields={[
    { name: 'item', label: 'Item', type: 'select', lookup: 'stock-items' },
    { name: 'description', label: 'Description' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'uom', label: 'UOM' },
    { name: 'rate', label: 'Rate', type: 'number' },
    { name: 'gstRate', label: 'GST Rate', type: 'number', readOnly: true, defaultValue: '18' },
    { name: 'costElement', label: 'Cost Element', type: 'select', lookup: 'cost-elements' },
    { name: 'amount', label: 'Amount', type: 'number', readOnly: true },
    { name: 'tax', label: 'Tax', type: 'number', readOnly: true },
    { name: 'totalAmount', label: 'Total', type: 'number', readOnly: true },
  ]} initialValues={initialValues} />
)
