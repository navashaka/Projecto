import ModuleDataPage from '../../shared/ModuleDataPage'

const localDateValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

const localTimeValue = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`

const goodsIssueDateTimeDefault = (() => {
  const now = new Date()
  return `${localDateValue(now)}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
})()

const indentItemFields = [
  { name: 'product', label: 'Product', required: true },
  { name: 'itemDescription', label: 'Item Description', required: true },
  { name: 'quantity', label: 'Qty', type: 'number' as const, required: true },
  { name: 'totalQuantity', label: 'Total Quantity', type: 'number' as const, readOnly: true },
]

const goodsIssueItemFields = [
  { name: 'item', label: 'Item', type: 'select' as const, required: true, columnClass: 'col-md-3' },
  { name: 'itemDescription', label: 'Item Description', required: false, columnClass: 'col-md-4' },
  { name: 'quantity', label: 'Quantity', type: 'number' as const, required: true, columnClass: 'col-md-2' },
]

const gateEntryItemFields = [
  { name: 'item', label: 'Item', required: true },
  { name: 'quantity', label: 'Qty', type: 'number' as const, required: true },
  { name: 'rate', label: 'Rate', type: 'number' as const, required: true },
  { name: 'amount', label: 'Amount', type: 'number' as const, readOnly: true },
]

const mrnItemFields = [
  { name: 'item', label: 'Item', required: true },
  { name: 'quantity', label: 'Qty', type: 'number' as const, required: true },
  { name: 'rate', label: 'Rate', type: 'number' as const, required: true },
  { name: 'amount', label: 'Amount', type: 'number' as const, readOnly: true },
  { name: 'gst', label: 'GST (%)', type: 'number' as const, required: true },
  { name: 'totalAmount', label: 'Total Amount', type: 'number' as const, readOnly: true },
  { name: 'fgProduct', label: 'Selection for Costing Purpose', type: 'select' as const, lookup: 'stock-items', required: true },
]

const deliveryInwardItemFields = [
  { name: 'item', label: 'Item', required: true },
  { name: 'quantity', label: 'Qty', type: 'number' as const, required: true },
  { name: 'rate', label: 'Rate', type: 'number' as const, required: true },
  { name: 'amount', label: 'Amount', type: 'number' as const, readOnly: true },
  { name: 'gst', label: 'GST (%)', type: 'number' as const, required: true },
  { name: 'vendorInvoiceNumber', label: 'Vendor Invoice No.', type: 'select' as const, lookup: 'gate-entries', required: true },
  { name: 'vendorInvoiceDate', label: 'Vendor Invoice Dt.', type: 'date' as const },
]

const deliveryOutwardItemFields = [
  { name: 'item', label: 'Item', required: true },
  { name: 'quantity', label: 'Qty', type: 'number' as const, required: true },
  { name: 'rate', label: 'Rate', type: 'number' as const, required: true },
  { name: 'amount', label: 'Amount', type: 'number' as const, readOnly: true },
  { name: 'gst', label: 'GST (%)', type: 'number' as const, required: true, readOnly: true, defaultValue: '18' },
  { name: 'vendorInvoiceNumber', label: 'Vendor Invoice No.', type: 'select' as const, lookup: 'gate-entries', required: true },
  { name: 'vendorInvoiceDate', label: 'Vendor Invoice Dt.', type: 'date' as const },
]

export const UnitOfMeasurementPage = () => (
  <ModuleDataPage module="inventory" title="Unit of Measurement" fields={[
    { name: 'symbol', label: 'Symbol', required: true },
    { name: 'formalName', label: 'Name', required: true },
    { name: 'numberOfDecimals', label: 'Number of Decimals', type: 'number', required: true }
  ]} />
)

export const GateEntryPage = () => (
  <ModuleDataPage
    module="inventory"
    title="Gate Entry"
    fields={[
      { name: 'gateNumber', label: 'Gate Entry No.', readOnly: true },
      { name: 'date', label: 'Date', type: 'date', readOnly: true },
      { name: 'entryTime', label: 'Time', type: 'time', readOnly: true },
      { name: 'vendorInvoiceNumber', label: 'Vendor Invoice No.' },
      { name: 'vendorInvoiceDate', label: 'Vendor Invoice Dt.', type: 'date' },
      { name: 'vendorName', label: 'Vendor Name', type: 'select', lookup: 'vendors', required: true },
      { name: 'streetNumber', label: 'Street Number', section: 'Address' },
      { name: 'streetName', label: 'Street Name' },
      { name: 'city', label: 'City' },
      { name: 'state', label: 'State', type: 'select', lookup: 'states' },
      { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
      { name: 'zipCode', label: 'Zip Code', type: 'select', lookup: 'pincodes' },
      { name: 'transporterName', label: 'Transporter Name', type: 'select', lookup: 'gate-entries' },
      { name: 'vehicleNumber', label: 'Vehicle No.', type: 'select', lookup: 'gate-entries' },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'scanCopy', label: 'Add Scan Copy of Papers', type: 'file' },
      { name: 'createdBy', label: 'Created By', afterItems: true },
      { name: 'approvedBy', label: 'Approved By' }
    ]}
    itemFields={gateEntryItemFields}
  />
)

export const StockGroupPage = () => (
  <ModuleDataPage module="inventory" title="Stock Group" fields={[
    { name: 'nameOfGroup', label: 'Name of Group', required: true },
    { name: 'underGroup', label: 'Under (Stock Group)', type: 'select', lookup: 'stock-groups', required: false }
  ]} />
)

export const StockItemPage = () => (
  <ModuleDataPage module="inventory" title="Stock Item" fields={[
    { name: 'nameOfItem', label: 'Name of Item', required: true },
    { name: 'unitOfMeasurement', label: 'Unit of Measure', type: 'select', lookup: 'units', required: true },
    { name: 'underGroup', label: 'Under (Stock Group)', type: 'select', lookup: 'stock-groups', required: true },
    { name: 'selectCosting', label: 'Select Costing', type: 'select', options: ['Yes', 'No'], required: true },
    { name: 'glAccount', label: 'Select GL Account', type: 'select', lookup: 'accounts', required: true },
    {
      name: 'hsnSacType',
      label: 'HSN/SAC',
      type: 'select',
      options: ['HSN', 'SAC'],
      required: true,
      visibleWhen: [{ field: 'glAccount', values: ['*'] }]
    },
    {
      name: 'hsnSac',
      label: 'Select HSN/SAC',
      type: 'select',
      lookup: 'hsn-sac-masters',
      required: true,
      visibleWhen: [{ field: 'hsnSacType', values: ['HSN', 'SAC'] }]
    },
    { name: 'description', label: 'Description', type: 'select', lookup: 'stock-item-descriptions', required: false },
    { name: 'gstRate', label: 'Rate of GST', type: 'select', lookup: 'gst-rates', required: false },
    {
      name: 'bom',
      label: 'Create BoM',
      type: 'textarea',
      visibleWhen: [{ field: 'selectCosting', values: ['Yes'] }]
    }
  ]} />
)

export const IndentPage = () => (
  <ModuleDataPage
    module="inventory"
    title="Indent"
    fields={[
      { name: 'indentNumber', label: 'Indent No.', readOnly: true, columnClass: 'col-md-4' },
      {
        name: 'indentDate',
        label: 'Indent Dt.',
        type: 'date',
        readOnly: true,
        defaultValue: localDateValue(new Date()),
        columnClass: 'col-md-4'
      },
      {
        name: 'indentTime',
        label: 'Indent Time',
        type: 'time',
        readOnly: true,
        defaultValue: localTimeValue(new Date()),
        columnClass: 'col-md-4'
      },
      { name: 'department', label: 'Department', type: 'select', lookup: 'departments', required: true },
      {
        name: 'total',
        label: 'Total Quantity',
        type: 'number',
        readOnly: true,
        hidden: true
      },
      {
        name: 'creation',
        label: 'Creation',
        afterItems: true,
        columnClass: 'col-md-3'
      },
      {
        name: 'approved',
        label: 'Approved',
        afterItems: true,
        columnClass: 'col-md-3'
      },
    ]}
    itemFields={indentItemFields}
  />
)

export const MaterialReceiptNotePage = () => (
  <ModuleDataPage
    module="inventory"
    title="Material Receipt Note"
    fields={[
      { name: 'gateEntryNumber', label: 'Gate Entry No.', type: 'select', lookup: 'gate-entries', required: true },
      { name: 'entryDate', label: 'Date', type: 'date' },
      { name: 'entryTime', label: 'Time', type: 'time' },
      { name: 'receiptNumber', label: 'Material Receipt Note No.', readOnly: true },
      { name: 'receiptDate', label: 'Material Receipt Note Dt.', type: 'date', readOnly: true },
      { name: 'receiptTime', label: 'Material Receipt Note Time', type: 'time', readOnly: true },
      { name: 'purchaseOrderNumber', label: 'Purchase Order No.', type: 'select', lookup: 'purchase-orders', required: true },
      { name: 'purchaseOrderDate', label: 'Purchase Order Dt.', type: 'date' },
      { name: 'vendorInvoiceNumber', label: 'Vendor Invoice No.' },
      { name: 'vendorInvoiceDate', label: 'Vendor Invoice Dt.', type: 'date' },
      { name: 'vendorName', label: 'Vendor Name' },
      { name: 'streetNumber', label: 'Street Number', section: 'Address' },
      { name: 'streetName', label: 'Street Name'},
      { name: 'city', label: 'City'},
      { name: 'state', label: 'State', type: 'select', lookup: 'states' },
      { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
      { name: 'zipCode', label: 'Zip Code', type: 'select', lookup: 'pincodes' },
      { name: 'ewayBillNumber', label: 'Eway Bill No.', required: false, visibleWhen: [{ field: 'ewayBill', values: ['Required'] }] },
      { name: 'ewayBillDate', label: 'Eway Bill Dt.', type: 'date', required: false, visibleWhen: [{ field: 'ewayBill', values: ['Required'] }] },
      { name: 'transporterName', label: 'Transporter Name', type: 'select', lookup: 'gate-entries' },
      { name: 'vehicleNumber', label: 'Vehicle No.', type: 'select', lookup: 'gate-entries' },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'gst', label: 'GST', type: 'number', readOnly: true },
      { name: 'grandTotal', label: 'Grand Total', type: 'number', readOnly: true },
      { name: 'createdBy', label: 'Created By', afterItems: true }
    ]}
    itemFields={mrnItemFields}
  />
)

export const DeliveryChallanOutwardPage = () => (
  <ModuleDataPage
    module="inventory"
    title="Delivery Challan (Outward)"
    fields={[
      { name: 'challanNumber', label: 'Delivery Challan No.', readOnly: true },
      { name: 'challanDate', label: 'Delivery Challan Dt.', type: 'date', readOnly: true },
      { name: 'purpose', label: 'Purpose', type: 'select', options: ['Delivery', 'Jobwork'], required: true },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'gst', label: 'GST', type: 'number', readOnly: true },
      { name: 'grandTotal', label: 'Grand Total', type: 'number', readOnly: true },
      { name: 'transporterName', label: 'Transporter Name', type: 'select', lookup: 'gate-entries' },
      { name: 'vehicleNumber', label: 'Vehicle No.', type: 'select', lookup: 'gate-entries' },
      { name: 'ewayBill', label: 'Eway Bill', type: 'select', options: ['Required', 'Not Required'], required: true },
      { name: 'ewayBillNumber', label: 'Eway Bill No.', required: false, visibleWhen: [{ field: 'ewayBill', values: ['Required'] }] },
      { name: 'ewayBillDate', label: 'Eway Bill Dt.', type: 'date', required: false, visibleWhen: [{ field: 'ewayBill', values: ['Required'] }] },
      { name: 'createdBy', label: 'Created By', required: false, afterItems: true },
      { name: 'approvedBy', label: 'Approved By', required: false, afterItems: true }
    ]}
    itemFields={deliveryOutwardItemFields}
  />
)

export const DeliveryChallanInwardPage = () => (
  <ModuleDataPage
    module="inventory"
    title="Delivery Challan (Inward)"
    fields={[
      { name: 'challanNumber', label: 'Delivery Challan No.', readOnly: true },
      { name: 'challanDate', label: 'Delivery Challan Dt.', type: 'date', readOnly: true },
      { name: 'purpose', label: 'Purpose', type: 'select', options: ['Delivery', 'Jobwork'], required: true },
      { name: 'deliveryType', label: 'Delivery Type', type: 'select', options: ['Work Order', 'Agreement', 'Contract'], required: true, visibleWhen: [{ field: 'purpose', values: ['Delivery'] }] },
      { name: 'jobWorker', label: 'Job Worker', type: 'select', lookup: 'vendors', required: true, visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'streetNumber', label: 'Street Name / Area', section: 'Jobworker Address', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'streetName', label: 'Village / Town', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'district', label: 'District', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'city', label: 'City', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'country', label: 'Country', type: 'select', lookup: 'countries', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'state', label: 'State', type: 'select', lookup: 'states', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'zipCode', label: 'PIN Code', type: 'select', lookup: 'pincodes', visibleWhen: [{ field: 'purpose', values: ['Jobwork'] }] },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'gst', label: 'GST', type: 'number', readOnly: true },
      { name: 'grandTotal', label: 'Grand Total', type: 'number', readOnly: true },
      { name: 'transporterName', label: 'Transporter Name' },
      { name: 'vehicleNumber', label: 'Vehicle No.' },
      { name: 'ewayBill', label: 'Eway Bill', type: 'select', options: ['Required', 'Not Required'], required: true },
      { name: 'ewayBillNumber', label: 'Eway Bill No.', required: false, visibleWhen: [{ field: 'ewayBill', values: ['Required'] }] },
      { name: 'ewayBillDate', label: 'Eway Bill Dt.', type: 'date', required: false, visibleWhen: [{ field: 'ewayBill', values: ['Required'] }] },
      { name: 'createdBy', label: 'Created By', required: false, afterItems: true },
      { name: 'approvedBy', label: 'Approved By', required: false, afterItems: true }
    ]}
    itemFields={deliveryInwardItemFields}
  />
)

export const GoodsIssueForConsumptionPage = () => (
  <ModuleDataPage module="inventory" title="Goods Issue (For Consumption)" fields={[
    { name: 'indentId', label: 'Indent Number', type: 'select', lookup: 'indents', required: true, columnClass: 'col-md-6' },
    { name: 'issueDate', label: 'Indent Date', type: 'date', columnClass: 'col-md-6' },
    { name: 'department', label: 'Department', type: 'select', lookup: 'departments' },
    { name: 'createdBy', label: 'Created By', required: false, afterItems: true },
    { name: 'approvedBy', label: 'Approved By', required: false, afterItems: true }
  ]} itemFields={goodsIssueItemFields} />
)

export const GoodsIssueForSalePage = () => (
  <ModuleDataPage module="inventory" title="Goods Issue (For Sale)" fields={[
    { name: 'goodsIssueNumber', label: 'Goods Issue Number', readOnly: true, required: false },
    { name: 'goodsIssueDateTime', label: 'Goods Issue Date and Time', type: 'datetime-local', defaultValue: goodsIssueDateTimeDefault },
    { name: 'saleNumber', label: 'Proforma Invoice Number', type: 'select', lookup: 'proforma-invoices' },
    { name: 'saleOrderDate', label: 'Proforma Invoice Date', type: 'date', readOnly: true, required: false },
    { name: 'createdBy', label: 'Created by', required: false, afterItems: true },
    { name: 'approvedBy', label: 'Approved by', required: false, afterItems: true }
  ]} itemFields={[
    { name: 'item', label: 'Item', type: 'select' },
    { name: 'description', label: 'Item as per Customer Requirements' },
    { name: 'quantity', label: 'Quantity', type: 'number', columnClass: 'col-md-4' },
    { name: 'rate', label: 'Rate', type: 'number', columnClass: 'col-md-4' }
  ]} />
)
