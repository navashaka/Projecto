import ModuleDataPage from '../../shared/ModuleDataPage'

export const CustomerPage = () => (
  <ModuleDataPage
    module="ar"
    title="Customer"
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

      { name: 'shipToAddress', label: 'Ship to Address', section: 'Ship to Address' },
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
  <ModuleDataPage module="ar" title="Invoice" fields={[
    { name: 'invoiceNumber', label: 'Invoice number' },
    { name: 'invoiceDate', label: 'Invoice date', type: 'date' },
    { name: 'invoiceType', label: 'Invoice type', type: 'select', options: ['Goods', 'Services', 'Export'] },
    { name: 'dispatchType', label: 'Dispatch type', type: 'select', options: ['Direct', 'Transfer', 'OC Site'] },
    { name: 'proformaInvoiceNumber', label: 'Proforma invoice number', type: 'select', lookup: 'proforma-invoices' },
    { name: 'quotationNumber', label: 'Quotation number', type: 'select', lookup: 'quotations' },
    { name: 'orderby', label: 'Order by' },
    { name: 'orderApprovedBy', label: 'Order approved by' },
    { name: 'dueDate', label: 'Due date', type: 'date' },
    { name: 'amountDue', label: 'Amount due', type: 'number' },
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
    { name: 'serialNumber', label: 'Serial Number' },
    { name: 'item', label: 'Item' },
    { name: 'description', label: 'Description' },
    { name: 'quantity', label: 'Quantity', type: 'number' },
    { name: 'rate', label: 'Rate', type: 'number' },
    { name: 'gstrate', label: 'GST Rate', type: 'number' },
    { name: 'hsn', label: 'HSN' },
    { name: 'uom', label: 'UOM' },
    { name: 'amount', label: 'Amount', type: 'number' },
    { name: 'ewayBillNumber', label: 'E-way Bill Number' },
    { name: 'einvoiceNumber', label: 'E-invoice Number' },
    { name: 'serviceInvoice', label: 'Service Invoice' },
    { name: 'exportInvoice', label: 'Export Invoice' },
  ]} />
)

export const ProformaInvoicePage = () => (
  <ModuleDataPage
    module="ar"
    title="Proforma Invoice"
    fields={[
      { name: 'proformaNumber', label: 'Proforma Number' },
      { name: 'issueDate', label: 'Issue Date', type: 'date' },
      { name: 'validUntil', label: 'Valid Until', type: 'date' },
      {
        name: 'invoiceType',
        label: 'Invoice Type',
        type: 'select',
        options: ['Goods', 'Services', 'Export'],
      },
      { name: 'ocNumber', label: 'OC Number' },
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
    ]}
    itemFields={[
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
      { name: 'quotationNumber', label: 'Quotation Number' },
      { name: 'quotationDate', label: 'Quotation Date', type: 'date' },

      { name: 'customer', label: 'Vendor Name', type: 'select', lookup: 'customers' },

      { name: 'streetNumber', label: 'Street Number' },
      { name: 'streetName', label: 'Street Name' },
      { name: 'city', label: 'City' },
      { name: 'state', label: 'State', type: 'select', lookup: 'states' },
      { name: 'country', label: 'Country', type: 'select', lookup: 'countries' },
      { name: 'pin', label: 'PIN Code', type: 'select', lookup: 'pincodes' },
      { name: 'region', label: 'Region' },

      { name: 'deliveryAddress', label: 'Address of Delivery' },

      { name: 'total', label: 'Total', type: 'number' },
      { name: 'gst', label: 'GST', type: 'number' },
      { name: 'grandAmount', label: 'Grand Total', type: 'number' },

      { name: 'termsOfDelivery', label: 'Terms of Delivery' },
      { name: 'paymentTerms', label: 'Terms of Payment' },
    ]}
    itemFields={[
      { name: 'item', label: 'Product / Item Description', type: 'select', lookup: 'stockItems' },
      { name: 'specification', label: 'Item as per Specification' },
      { name: 'quantity', label: 'Quantity', type: 'number' },
      { name: 'rate', label: 'Rate', type: 'number' },
      { name: 'amount', label: 'Amount', type: 'number' },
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
