import ModuleDataPage from '../../shared/ModuleDataPage'

const invoiceDateDefault = (() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})()

const quotationDateDefault = (() => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
})()

export const CustomerPage = () => (
  <ModuleDataPage
    module="ar"
    title="Customer Registration"
    fields={[
      { name: 'customerName', label: 'Name' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Phone' },
      { name: 'billToStreetNumber', label: 'Street Number',section: 'Bill to Address' },
      { name: 'billToStreetName', label: 'Street Name' },
      { name: 'billToCity', label: 'City' },
      { name: 'billToState', label: 'State',type: 'select' , lookup: 'states'},
      { name: 'billToCountry', label: 'Country',type: 'select' , lookup: 'countries'},
      { name: 'billToPin', label: 'PIN Code', type: 'select', lookup: 'pincodes' },
      { name: 'region', label: 'Region', required: false },
      { name: 'billToPan', label: 'PAN', uppercase: true },
      { name: 'billToGstin', label: 'GSTIN', uppercase: true },

      { name: 'shipToStreetNumber', label: 'Street Number'},
      { name: 'shipToStreetName', label: 'Street Name' },
      { name: 'shipToCity', label: 'City' },
      { name: 'shipToState', label: 'State',type: 'select' , lookup: 'states'},
      { name: 'shipToCountry', label: 'Country',type: 'select' , lookup: 'countries'},
      { name: 'shipToPin', label: 'PIN Code' ,type: 'select' , lookup: 'pincodes'},
      { name: 'shipToRegion', label: 'Region', required: false },
      { name: 'contactPerson', label: 'Contact Person' },
      { name: 'contactPhone', label: 'Contact Phone', type: 'tel' },
      { name: 'contactEmail', label: 'Contact Email', type: 'email' },
      { name: 'shipToPan', label: 'PAN', uppercase: true },
      { name: 'shipToGstin', label: 'GSTIN', uppercase: true },

      { name: 'accountNumber', label: 'Account Number', section: 'Bank Account Details' },
      { name: 'ifscCode', label: 'IFSC Code', uppercase: true },

      {
        name: 'msmestatus',
        label: 'MSME Status',
        type: 'select',
        options: ['Registered', 'Not Registered'], section: 'MSME Details'
      },
      { name: 'msmeNumber', label: 'MSME Number' , visibleWhen: [
        { field: 'msmestatus', values: ['Registered'] }
      ]},
      {
        name: 'Activity',
        label: 'Activity',
        type: 'select',
        options: ['Manufacturing', 'Service', 'Trading'], visibleWhen: [
          { field: 'msmestatus', values: ['Registered'] }
        ]
      },
    ]}
  />
)

export const InvoicePage = () => (
  <ModuleDataPage module="ar" title="Invoice for Goods" fields={[
    { name: 'invoiceNumber', label: 'Invoice number', readOnly: true, required: false },
    { name: 'invoiceDate', label: 'Invoice date', type: 'date', defaultValue: invoiceDateDefault },
    { name: 'dispatchType', label: 'Dispatch type', type: 'select', options: ['Direct', 'Transfer', 'OC Site'] },
    { name: 'goodsIssueSaleNumber', label: 'Goods Issue Sale Number', type: 'select', lookup: 'goods-issue-sales' },
    { name: 'proformaInvoiceNumber', label: 'Proforma invoice number', type: 'select', lookup: 'proforma-invoices', required: false },
    { name: 'quotationNumber', label: 'Quotation number', type: 'select', lookup: 'quotations' },
    { name: 'orderby', label: 'Order by' },
    { name: 'orderApprovedBy', label: 'Order approved by' },
    { name: 'consignee', label: 'Consignee', section: 'Consignee', type: 'select', lookup: 'customers' },
    { name: 'consigneeStreetNumber', label: 'Street Number' },
    { name: 'consigneeStreetName', label: 'Street Name' },
    { name: 'consigneeCity', label: 'City' },
    { name: 'consigneeState', label: 'State', type: 'select', lookup: 'states' },
    { name: 'consigneeCountry', label: 'Country', type: 'select', lookup: 'countries' },
    { name: 'consigneePin', label: 'PIN Code', type: 'select', lookup: 'pincodes' },
    { name: 'consigneeRegion', label: 'Region' },
    { name: 'consigneePan', label: 'PAN' },
    { name: 'consigneeGstin', label: 'GSTIN' },
    { name: 'buyer', label: 'Buyer', section: 'Buyer', type: 'select', lookup: 'customers' },
    { name: 'buyerStreetNumber', label: 'Street Number' },
    { name: 'buyerStreetName', label: 'Street Name' },
    { name: 'buyerCity', label: 'City' },
    { name: 'buyerState', label: 'State', type: 'select', lookup: 'states' },
    { name: 'buyerCountry', label: 'Country', type: 'select', lookup: 'countries' },
    { name: 'buyerPin', label: 'PIN Code', type: 'select', lookup: 'pincodes' },
    { name: 'buyerRegion', label: 'Region' },
    { name: 'buyerPan', label: 'PAN' },
    { name: 'buyerGstin', label: 'GSTIN' },
    { name: 'total', label: 'Total', type: 'number', readOnly: true, afterItems: true },
    { name: 'gst', label: 'GST', type: 'number', readOnly: true, afterItems: true },
    { name: 'grandTotal', label: 'Grand Total', type: 'number', readOnly: true, afterItems: true },
    { name: 'termsOfDelivery', label: 'Delivery Terms', afterItems: true },
    { name: 'paymentTerms', label: 'Payment Terms', afterItems: true },
    { name: 'otherTermsAndConditions', label: 'Other Terms and Conditions', type: 'textarea', afterItems: true, required: false },
    { name: 'generateEwayBill', label: 'Generate E-way Bill', type: 'select', options: ['Yes', 'No'], required: false, afterItems: true },
    { name: 'generateEinvoice', label: 'Generate E-invoice', type: 'select', options: ['Yes', 'No'], required: false, afterItems: true },
  ]} itemFields={[
    { name: 'serialNumber', label: 'S.No.', readOnly: true, required: false },
    { name: 'item', label: 'Item', type: 'select', lookup: 'stock-items' },
    { name: 'description', label: 'Customer Requirements as per PO' },
    { name: 'hsn', label: 'HSN', readOnly: true },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'rate', label: 'Rate', type: 'number' },
    { name: 'uom', label: 'UOM', readOnly: true },
    { name: 'amount', label: 'Value (in Rs.)', type: 'number', readOnly: true },
    { name: 'gstrate', label: 'GST (%)', type: 'number', readOnly: true, defaultValue: '18' },
    { name: 'gst', label: 'GST', type: 'number', readOnly: true },
    { name: 'totalAmount', label: 'Total Amount', type: 'number', readOnly: true },
  ]} />
)

export const ProformaInvoicePage = () => (
  <ModuleDataPage
    module="ar"
    title="Proforma Invoice"
    fields={[
      { name: 'proformaNumber', label: 'Proforma Number', readOnly: true, required: false },
      { name: 'issueDate', label: 'Issue Date', type: 'date' },
      { name: 'validUntil', label: 'Valid Until', type: 'date' },
      {
        name: 'invoiceType',
        label: 'Invoice Type',
        type: 'select',
        options: ['Goods', 'Services', 'Export'],
      },
      { name: 'ocNumber', label: 'OC Number', required: false },
      {
        name: 'quotationNumber',
        label: 'Quotation Number',
        type: 'select',
        lookup: 'quotations',
      },
      { name: 'orderBy', label: 'Order By' },
      { name: 'orderApprovedBy', label: 'Order Approved By' },
      { name: 'dueDate', label: 'Due Date', type: 'date' },

      {
        name: 'consignee',
        label: 'Consignee',
        section: 'Consignee',
        type: 'select',
        lookup: 'customers',
      },
      { name: 'consigneeStreetNumber', label: 'Street Number' },
      { name: 'consigneeStreetName', label: 'Street Name' },
      { name: 'consigneeCity', label: 'City' },
      {
        name: 'consigneeState',
        label: 'State',
        type: 'select',
        lookup: 'states',
      },
      {
        name: 'consigneeCountry',
        label: 'Country',
        type: 'select',
        lookup: 'countries',
      },
      {
        name: 'consigneePin',
        label: 'PIN Code',
        type: 'select',
        lookup: 'pincodes',
      },
      { name: 'consigneeRegion', label: 'Region' },
      { name: 'consigneePan', label: 'PAN' },
      { name: 'consigneeGstin', label: 'GSTIN' },

      // Buyer Details
      {
        name: 'buyer',
        label: 'Buyer',
        section: 'Buyer',
        type: 'select',
        lookup: 'customers',
      },
      { name: 'buyerStreetNumber', label: 'Street Number' },
      { name: 'buyerStreetName', label: 'Street Name' },
      { name: 'buyerCity', label: 'City' },
      {
        name: 'buyerState',
        label: 'State',
        type: 'select',
        lookup: 'states',
      },
      {
        name: 'buyerCountry',
        label: 'Country',
        type: 'select',
        lookup: 'countries',
      },
      {
        name: 'buyerPin',
        label: 'PIN Code',
        type: 'select',
        lookup: 'pincodes',
      },
      { name: 'buyerRegion', label: 'Region' },
      { name: 'buyerPan', label: 'PAN' },
      { name: 'buyerGstin', label: 'GSTIN' },
      { name: 'termsOfDelivery', label: 'Delivery Terms', afterItems: true, required: false },
      { name: 'paymentTerms', label: 'Payment Terms', afterItems: true, required: false },
      { name: 'otherTermsAndConditions', label: 'Other Terms and Conditions', type: 'textarea', afterItems: true, required: false },
    ]}
    itemFields={[
      { name: 'item', label: 'Item', type: 'select', lookup: 'stock-items' },
      { name: 'description', label: 'Description' },
      { name: 'hsn', label: 'HSN' },
      { name: 'quantity', label: 'Quantity', type: 'number' },
      { name: 'rate', label: 'Rate', type: 'number' },
      { name: 'uom', label: 'UOM' },
      { name: 'value', label: 'Value', type: 'number' },
      { name: 'gstrate', label: 'GST Rate', type: 'number' },
      { name: 'tax', label: 'Tax', type: 'number' },
      { name: 'totalAmount', label: 'Total Amount', type: 'number' },
    ]}
  />
)

export const QuotationPage = () => (
  <ModuleDataPage
    module="ar"
    title="Quotation"
    fields={[
      { name: 'quotationNumber', label: 'Quotation Number', required: false },
      { name: 'quotationDate', label: 'Quotation Date', type: 'date', defaultValue: quotationDateDefault },

      { name: 'customer', label: 'Customer', type: 'select', lookup: 'customers' },

      { name: 'streetNumber', label: 'Street Number' },
      { name: 'streetName', label: 'Street Name' },
      { name: 'city', label: 'City' },
      { name: 'state', label: 'State', type: 'select', lookup: 'states' },
      { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
      { name: 'pin', label: 'PIN Code', type: 'select', lookup: 'pincodes' },
      { name: 'region', label: 'Region' },

      { name: 'addressOfDelivery', label: 'Address of Delivery' },

      { name: 'total', label: 'Total', type: 'number', readOnly: true, afterItems: true },
      { name: 'gst', label: 'GST', type: 'number', readOnly: true, afterItems: true },
      { name: 'grandTotal', label: 'Grand Total', type: 'number', readOnly: true, afterItems: true },

      { name: 'termsOfDelivery', label: 'Terms of Delivery', afterItems: true },
      { name: 'paymentTerms', label: 'Terms of Payment', afterItems: true },
      { name: 'otherTermsAndConditions', label: 'Other Terms and Conditions', type: 'textarea', afterItems: true, required: false },
    ]}
    itemFields={[
      { name: 'item', label: 'Product / Item Description', type: 'select', lookup: 'stock-items' },
      { name: 'specification', label: 'Item as per Customer Requirements' },
      { name: 'quantity', label: 'Quantity', type: 'number' },
      { name: 'rate', label: 'Rate', type: 'number' },
      { name: 'gstRate', label: 'GST Rate', type: 'number', readOnly: true, defaultValue: '18' },
      { name: 'amount', label: 'Amount', type: 'number', readOnly: true },
      { name: 'gst', label: 'GST', type: 'number', readOnly: true },
      { name: 'totalAmount', label: 'Total', type: 'number', readOnly: true },
    ]}
  />
);

export const TaxInvoicePage = () => (
  <ModuleDataPage module="ar" title="Tax Invoice" fields={[
    { name: 'invoiceNumber', label: 'Tax invoice number' },
    { name: 'customer', label: 'Customer', type: 'select', lookup: 'customers' },
    { name: 'invoiceDate', label: 'Invoice date', type: 'date' },
    { name: 'invoiceType', label: 'Invoice type', type: 'select', options: ['Goods', 'Services', 'Export'] },
    { name: 'serialNumber', label: 'Serial Number', type: 'number' },
    { name: 'item', label: 'Item' },
    { name: 'description', label: 'Description' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'rate', label: 'Rate', type: 'number' },
    { name: 'amount', label: 'Amount', type: 'number' },
    { name: 'taxAmount', label: 'Tax amount', type: 'number' },
    { name: 'totalDue', label: 'Total due', type: 'number' }
  ]} />
)
