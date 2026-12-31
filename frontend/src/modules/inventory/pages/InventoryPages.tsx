import ModuleDataPage from '../../shared/ModuleDataPage'

const localDateValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

const localTimeValue = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`

const itemFields = [
  { name: 'item', label: 'Product / Item Description', type: 'select' as const, lookup: 'stock-items', required: true },
  { name: 'quantity', label: 'Qty', type: 'number' as const, required: true },
]

const valuedItemFields = [
  ...itemFields,
  { name: 'rate', label: 'Rate', type: 'number' as const, required: true },
  { name: 'amount', label: 'Amount', type: 'number' as const, readOnly: true },
]

const deliveryItemFields = [
  ...valuedItemFields,
  { name: 'gst', label: 'GST (%)', type: 'number' as const, required: true },
  { name: 'vendorInvoiceNumber', label: 'Vendor Invoice No.' },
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
      { name: 'transporterName', label: 'Transporter Name' },
      { name: 'vehicleNumber', label: 'Vehicle No.' },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'creation', label: 'Creation', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'scanCopy', label: 'Add Scan Copy of Papers', type: 'file' },
      { name: 'createdBy', label: 'Created By' },
      { name: 'approvedBy', label: 'Approved By' }
    ]}
    itemFields={valuedItemFields}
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
      { name: 'total', label: 'Total', type: 'number', required: true },
      { name: 'creation', label: 'Creation', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'approved', label: 'Approved', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'createdBy', label: 'Created By' },
    ]}
    itemFields={itemFields}
  />
)

export const MaterialReceiptNotePage = () => (
  <ModuleDataPage
    module="inventory"
    title="Material Receipt Note"
    fields={[
      { name: 'gateEntryNumber', label: 'Gate Entry No.', type: 'select', lookup: 'gate-entries', required: true },
      { name: 'entryDate', label: 'Date', type: 'date', readOnly: true },
      { name: 'entryTime', label: 'Time', type: 'time', readOnly: true },
      { name: 'receiptNumber', label: 'Material Receipt Note No.', readOnly: true },
      { name: 'receiptDate', label: 'Material Receipt Note Dt.', type: 'date', readOnly: true },
      { name: 'purchaseOrderNumber', label: 'Purchase Order No.', type: 'select', lookup: 'purchase-orders', required: true },
      { name: 'purchaseOrderDate', label: 'Purchase Order Dt.', type: 'date', readOnly: true },
      { name: 'vendorInvoiceNumber', label: 'Vendor Invoice No.', readOnly: true },
      { name: 'vendorInvoiceDate', label: 'Vendor Invoice Dt.', type: 'date', readOnly: true },
      { name: 'vendorName', label: 'Vendor Name', readOnly: true },
      { name: 'streetNumber', label: 'Street Number', section: 'Address' },
      { name: 'streetName', label: 'Street Name'},
      { name: 'city', label: 'City'},
      { name: 'state', label: 'State', type: 'select', lookup: 'states' },
      { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
      { name: 'zipCode', label: 'Zip Code', type: 'select', lookup: 'pincodes' },
      { name: 'ewayBillNumber', label: 'Eway Bill No.' },
      { name: 'ewayBillDate', label: 'Eway Bill Dt.', type: 'date' },
      { name: 'transporterName', label: 'Transporter Name', readOnly: true },
      { name: 'vehicleNumber', label: 'Vehicle No.', readOnly: true },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'creation', label: 'Creation', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'checked', label: 'Checked', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'approved', label: 'Approved', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'createdBy', label: 'Created By' },
      { name: 'checkedBy', label: 'Checked By' },
      { name: 'approvedBy', label: 'Approved By' }
    ]}
    itemFields={[
      ...valuedItemFields,
      { name: 'fgProduct', label: 'Selection for Costing Purpose', type: 'select', lookup: 'stock-items', required: true }
    ]}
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
      { name: 'transporterName', label: 'Transporter Name' },
      { name: 'vehicleNumber', label: 'Vehicle No.' },
      { name: 'ewayBill', label: 'Eway Bill', type: 'select', options: ['Required', 'Not Required'], required: true },
      { name: 'ewayBillNumber', label: 'Eway Bill No.' },
      { name: 'ewayBillDate', label: 'Eway Bill Dt.', type: 'date' },
      { name: 'creation', label: 'Creation', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'checked', label: 'Checked', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'approved', label: 'Approved', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'createdBy', label: 'Created By' },
      { name: 'checkedBy', label: 'Checked By' },
      { name: 'approvedBy', label: 'Approved By' }
    ]}
    itemFields={deliveryItemFields}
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
      { name: 'jobWorker', label: 'Job Worker', type: 'select', lookup: 'vendors', required: true },
      { name: 'address', label: 'Address', type: 'textarea' },
      { name: 'workOrder', label: 'Work Order / Agreement / Contract No.' },
      { name: 'workOrderDate', label: 'Date', type: 'date' },
      { name: 'total', label: 'Total', type: 'number', readOnly: true },
      { name: 'gst', label: 'GST', type: 'number', readOnly: true },
      { name: 'grandTotal', label: 'Grand Total', type: 'number', readOnly: true },
      { name: 'transporterName', label: 'Transporter Name' },
      { name: 'vehicleNumber', label: 'Vehicle No.' },
      { name: 'ewayBill', label: 'Eway Bill', type: 'select', options: ['Required', 'Not Required'], required: true },
      { name: 'ewayBillNumber', label: 'Eway Bill No.' },
      { name: 'ewayBillDate', label: 'Eway Bill Dt.', type: 'date' },
      { name: 'creation', label: 'Creation', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'checked', label: 'Checked', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'approved', label: 'Approved', type: 'select', options: ['Yes', 'No'], required: true },
      { name: 'createdBy', label: 'Created By' },
      { name: 'checkedBy', label: 'Checked By' },
      { name: 'approvedBy', label: 'Approved By' }
    ]}
    itemFields={deliveryItemFields}
  />
)

export const GoodsIssueForConsumptionPage = () => (
  <ModuleDataPage module="inventory" title="Goods Issue (For Consumption)" fields={[
    { name: 'issueNumber', label: 'Issue number' },
    { name: 'indentId', label: 'Indent', type: 'select', lookup: 'indents', required: true },
    { name: 'department', label: 'Department' },
    { name: 'issueDate', label: 'Issue date', type: 'date' },
    { name: 'itemCount', label: 'Item count', type: 'number' },
    { name: 'item', label: 'Item', type: 'select', lookup: 'stock-items' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'rate', label: 'Rate', type: 'number' },
    { name: 'amount', label: 'Amount', type: 'number' },
    { name: 'gst', label: 'GST', type: 'number' },
    { name: 'totalAmount', label: 'Grand Total', type: 'number' }
  ]} />
)

export const GoodsIssueForSalePage = () => (
  <ModuleDataPage module="inventory" title="Goods Issue (For Sale)" fields={[
    { name: 'saleNumber', label: 'Sale number' },
    { name: 'saleOrderDate', label: 'Sale Order Date', type: 'date' },
    { name: 'department', label: 'Department' },
    { name: 'itemCount', label: 'Item count', type: 'number' },
    { name: 'item', label: 'Item', type: 'select', lookup: 'stock-items' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'costElementId', label: 'Cost Element', type: 'select', lookup: 'accounts' },
    { name: 'totalAmount', label: 'Grand Total', type: 'number' },
    { name: 'createdBy', label: 'Created by' },
    { name: 'checkedBy', label: 'Checked by' },
    { name: 'approvedBy', label: 'Approved by' }
  ]} />
)
