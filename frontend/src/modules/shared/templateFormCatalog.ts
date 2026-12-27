import type { ModuleId } from '../types'

export type TemplateForm = {
  id: string
  title: string
  headers: string[]
  headerLabels?: string[]
  targetModule?: 'gl'
  targetResource?: string
}

export const templateModuleNames: Record<ModuleId, string> = {
  hr: 'Human Resources',
  gl: 'General Ledger',
  ar: 'AR/CRM',
  inventory: 'Inventory',
  purchase: 'Purchase',
  bank: 'Bank',
  production: 'Production',
  'create organization': 'Create Organization'
}

export const templateForms: Record<ModuleId, TemplateForm[]> = {
  hr: [
    { id: 'candidate-enquiry', title: 'Candidate Enquiry', headers: ['candidateName', 'fatherName', 'dob', 'bloodGroup', 'maritalStatus', 'religion', 'nationality', 'motherTongue', 'otherLanguages', 'phone', 'email', 'aadhaarNumber', 'panNumber', 'passportNumber', 'emergencyContact1', 'emergencyContact2', 'streetNumber', 'streetName', 'city', 'state', 'country', 'zipCode', 'highestQualification', 'yearOfPassing', 'attachDocuments', 'employmentType', 'currentEmployer', 'designation', 'department', 'currentWorkingFrom', 'currentCTC', 'currentTakeHome', 'employerDocuments', 'currentResponsibilities', 'previousEmployer', 'previousDesignation', 'previousDepartment', 'previousWorkingFrom', 'previousRelievedOn', 'previousCTC', 'previousTakeHome', 'previousEmployerDocuments', 'previousResponsibilities'] },
    {
      id: 'attendance',
      title: 'Attendance',
      headers: [
        'employeeCode',
        'employeeName',
        'cl',
        'el',
        'pl',
        'lop',
        'nh',
        'sundays',
        'otherPaidHolidays',
        'netPresentDays',
        'costItem',
        'costItem1',
        'attendanceMonth'
      ],
      headerLabels: [
        'Employee Code',
        'Employee Name',
        'Casual Leave (CL)',
        'Earned Leave (EL)',
        'Paid Leave (PL)',
        'Loss of Pay (LOP)',
        'National Holidays (NH)',
        'Sundays',
        'Other Paid Holidays',
        'Net Present Days',
        'Cost Item',
        'Cost Item 1',
        'Attendance Month'
      ]
    },
    { id: 'company-holidays', title: 'Company Holidays', headers: ['holidayName', 'holidayDate', 'location', 'holidayType', 'description'] },
    { id: 'salary', title: 'Salary Structure', headers: ['employeeCode', 'employeeName', 'month', 'salaryOfferedCtc', 'yearlyIncrement', 'basic', 'allowance1', 'allowance2', 'allowance3', 'allowance4', 'allowance5', 'allowance6', 'arrears', 'gross', 'epf', 'esiInsurance', 'tds', 'canteenDeductions', 'advance', 'loanEmi', 'totalDeductions', 'netSalary', 'employerEpf', 'employerEsi', 'employerInsurance', 'transportAllowance', 'canteenAllowance', 'bonus', 'totalCtc'] },
    { id: 'designations', title: 'Employee Hierarchy', headers: ['designationCode', 'designation', 'department', 'reportingHead', 'responsibilities', 'description'] },
    { id: 'payroll', title: 'Payroll', headers: ['employeeCode', 'employeeName', 'payPeriod', 'basic', 'allowance1', 'allowance2', 'allowance3', 'allowance4', 'allowance5', 'allowance6', 'arrears', 'grossPay', 'epf', 'esiInsurance', 'tds', 'canteenDeduction', 'advanceDeduction', 'loanEmi', 'totalDeductions', 'netPay'] },
    { id: 'leave', title: 'Leave', headers: ['employeeCode', 'employeeName', 'leaveType', 'startDate', 'endDate', 'status', 'reason'] },
    { id: 'on-employment', title: 'On Employment', headers: ['employeeCode', 'designation', 'department', 'reportingHead', 'departmentHead', 'epfUan', 'esi','accountName', 'accountNumber', 'bank', 'branch', 'ifsc', 'salaryOfferedCtc', 'yearlyIncrement', 'incrementYear', 'basic', 'allowance1', 'allowance2', 'allowance3', 'allowance4', 'allowance5', 'allowance6', 'additionalAllowanceName', 'additionalAllowance', 'arrears', 'gross', 'epf', 'esiInsurance', 'tds', 'canteenDeductions', 'advance', 'loanEmi', 'otherDeductionName', 'otherDeduction', 'totalDeductions', 'netSalary', 'employerEpfShare', 'employerEsiShare', 'employerInsurance', 'transportAllowance', 'canteenAllowance', 'bonus', 'otherContributionName', 'otherContribution', 'totalCtc', 'healthInsurance', 'healthInsuranceDate', 'workEmail'] },
    { id: 'travelling-advance', title: 'Travelling Advance', headers: ['employee_code', 'employee_name', 'designation', 'department', 'from_date', 'to_date', 'place_to_be_visited', 'purpose_of_visit', 'budget_items', 'other_expense_type', 'other_expense_amount'] }
  ],
 gl: [
  { id: 'tax-type', title: 'Tax Type', headers: ['taxTypeName', 'taxRate', 'effectiveDate', 'glAccount'] },
  { id: 'group', title: 'Group', headers: ['groupName', 'parentGroup', 'groupCode'] },
  { id: 'gl-account', title: 'GL Account', headers: ['glAccountName', 'costApplicable', 'group', 'taxApplicable', 'taxType', 'costingApplicable', 'depreciationApplicable', 'loanDate', 'rateOfInterest', 'effectiveDate', 'maintainBillWise', 'defaultCreditDays', 'checkCreditDays'] },
  { id: 'cost-element', title: 'Cost Element', headers: ['name'] },
  { id: 'hsn', title: 'Create HSN', headers: ['chapter', 'heading', 'subHeading', 'hsnCode', 'hsnDescription', 'cgstRate', 'sgstRate', 'igstRate', 'compensationCess', 'effectiveDate'] },
  { id: 'sac', title: 'Create SAC', headers: ['chapter', 'heading', 'sacCode', 'sacDescription', 'cgstRate', 'sgstRate', 'igstRate', 'compensationCess', 'effectiveDate'] },
  { id: 'tax-applicability', title: 'Tax Applicability', headers: ['accountId', 'taxType', 'hsnSacApplicable', 'taxTypeSelection', 'hsnSacType', 'hsnCode', 'sacCode', 'igstRate', 'cgstRate', 'sgstRate'] },
  { id: 'bank-account', title: 'Bank Accounts', headers: ['accountHolderName', 'accountNumber', 'bankName', 'branch', 'ifscCode', 'swiftCode', 'enableChequeIssue', 'reconciliationStartDate', 'enableEpayments'] },
  { id: 'bank-occ-account', title: 'Bank OCC Account / OD Account / CC Account', headers: ['odLimitEnabled', 'accountHolderName', 'accountNumber', 'bankName', 'branch', 'ifscCode', 'swiftCode', 'enableChequeIssue', 'reconciliationStartDate', 'enableEpayments'] },
  { id: 'cheque-range', title: 'Cheque Range', headers: ['chequeImage', 'accountNumber', 'fromNumber', 'toNumber'] },
  { id: 'od-limit', title: 'OD Limit', headers: ['accountNumber', 'odLimit', 'rateOfInterest', 'effectiveDate'] },
  { id: 'fixed-assets', title: 'Fixed Assets', headers: ['accountId', 'depreciationApplicable'] },
  { id: 'secured-loans', title: 'Secured Loans', headers: ['accountId', 'loanDate', 'rateOfInterest', 'effectiveDate'] },
  { id: 'unsecured-loans', title: 'Unsecured Loans', headers: ['accountId', 'loanDate', 'rateOfInterest', 'effectiveDate'] },
  { id: 'sundry-creditors', title: 'Sundry Creditors', headers: ['accountId', 'maintainBillWise', 'defaultCreditDays', 'checkCreditDays'] },
  { id: 'sundry-debtors', title: 'Sundry Debtors', headers: ['accountId', 'maintainBillWise', 'defaultCreditDays', 'checkCreditDays'] },
  { id: 'contra-entry', title: 'Contra Entry', headers: ['bankCashAccount1', 'bankCashAccount2', 'debitAmount', 'creditAmount'] },
  { id: 'journal', title: 'Journal', headers: ['date', 'items'] },
  { id: 'credit-note', title: 'Credit Note', headers: ['creditNoteNumber', 'date', 'partyName', 'inventoryRelated', 'items', 'accounts'] },
  { id: 'debit-note', title: 'Debit Note', headers: ['debitNoteNumber', 'date', 'partyName', 'inventoryRelated', 'items', 'accounts'] }
],
  ar: [
    { id: 'customer', title: 'Customer Registration', headers: ['customerName', 'email', 'phone', 'billToAddress', 'billToStreetNumber', 'billToStreetName', 'billToCity', 'billToState', 'billToCountry', 'billToPin', 'region', 'billToPan', 'billToGstin', 'shipToStreetNumber', 'shipToStreetName', 'shipToCity', 'shipToState', 'shipToCountry', 'shipToPin', 'shipToRegion', 'contactPerson', 'contactPhone', 'contactEmail', 'shipToPan', 'shipToGstin', 'accountNumber', 'ifscCode', 'MSMEDetails', 'msmestatus', 'msmeNumber', 'Activity'] },
    { id: 'invoice', title: 'Invoice for Goods', headers: ['invoiceNumber', 'invoiceDate', 'dispatchType', 'goodsIssueSaleNumber', 'proformaInvoiceNumber', 'quotationNumber', 'orderby', 'ASM', 'orderApprovedBy', 'consignee', 'consigneeStreetNumber', 'consigneeStreetName', 'consigneeCity', 'consigneeState', 'consigneeCountry', 'consigneePin', 'consigneeRegion', 'consigneePan', 'consigneeGstin', 'buyer', 'buyerStreetNumber', 'buyerStreetName', 'buyerCity', 'buyerState', 'buyerCountry', 'buyerPin', 'buyerRegion', 'buyerPan', 'buyerGstin', 'items', 'total', 'gst', 'grandTotal', 'termsOfDelivery', 'paymentTerms', 'otherTermsAndConditions', 'generateEwayBill', 'generateEinvoice'] },
    { id: 'proforma-invoice', title: 'Proforma Invoice', headers: ['proformaNumber', 'issueDate', 'validUntil', 'invoiceType', 'ocNumber', 'quotationNumber', 'orderBy', 'asm', 'orderApprovedBy', 'dueDate', 'consignee', 'consigneeStreetNumber', 'consigneeStreetName', 'consigneeCity', 'consigneeState', 'consigneeCountry', 'consigneePin', 'consigneeRegion', 'consigneePan', 'consigneeGstin', 'buyer', 'buyerStreetNumber', 'buyerStreetName', 'buyerCity', 'buyerState', 'buyerCountry', 'buyerPin', 'buyerRegion', 'buyerPan', 'buyerGstin', 'termsOfDelivery', 'paymentTerms', 'otherTermsAndConditions', 'serialNumber', 'item', 'description', 'quantity', 'rate', 'gstrate', 'hsn', 'uom', 'amount'] },
    { id: 'quotation', title: 'Quotation', headers: ['quotationNumber', 'quotationDate', 'customer', 'streetNumber', 'streetName', 'city', 'state', 'country', 'pin', 'region', 'addressOfDelivery', 'itemcount', 'item', 'specification', 'quantity', 'rate', 'gstRate', 'amount', 'gst', 'totalAmount', 'termsOfDelivery', 'paymentTerms', 'otherTermsAndConditions', 'createdBy', 'checkedBy', 'approvedBy'] },
    { id: 'tax-invoice', title: 'Tax Invoice', headers: ['invoiceNumber', 'customer', 'invoiceDate', 'invoiceType', 'serialNumber', 'item', 'description', 'quantity', 'rate', 'amount', 'taxAmount', 'totalDue'] }
  ],
  inventory: [
    {
      id: 'unit-of-measurement',
      title: 'Unit of Measurement',
      headers: ['symbol', 'formalName', 'numberOfDecimals'],
      headerLabels: ['Symbol', 'Name', 'Number of Decimals']
    },
    {
      id: 'gate-entry',
      title: 'Gate Entry',
      headers: ['gateNumber', 'date', 'entryTime', 'vendorInvoiceNumber', 'vendorInvoiceDate', 'vendorName',  'streetNumber', 'streetName', 'city', 'state', 'country', 'zipCode', 'transporterName', 'vehicleNumber', 'items', 'total', 'scanCopy', 'createdBy', 'approvedBy'],
      headerLabels: ['Gate Entry No.', 'Date', 'Time', 'Vendor Invoice No.', 'Vendor Invoice Dt.', 'Vendor Name', 'Street Number', 'Street Name', 'City', 'State', 'Country', 'Zip Code', 'Transporter Name', 'Vehicle No.', 'Item Details (JSON)', 'Total', 'Add Scan Copy of Papers', 'Created By', 'Approved By']
    },
    {
      id: 'stock-group',
      title: 'Stock Group',
      headers: ['nameOfGroup', 'underGroup'],
      headerLabels: ['Name of Group', 'Under (Stock Group)']
    },
    {
      id: 'stock-item',
      title: 'Stock Item',
      headers: ['nameOfItem', 'unitOfMeasurement', 'underGroup', 'selectCosting', 'glAccount', 'hsnSacType', 'hsnSac', 'createHsnSac', 'description', 'createDescription', 'gstRate', 'createGstRate', 'bom'],
      headerLabels: ['Name of Item', 'Unit of Measure', 'Under (Stock Group)', 'Select Costing', 'Select GL Account', 'HSN/SAC Type', 'HSN/SAC', 'Create HSN/SAC', 'Description', 'Create Description', 'Rate of GST', 'Create Rate of GST', 'Create BoM']
    },
    {
      id: 'indent',
      title: 'Indent',
      headers: ['indentNumber', 'indentDate', 'indentTime', 'department', 'items', 'total', 'creation', 'approved'],
      headerLabels: ['Indent No.', 'Indent Dt.', 'Indent Time', 'Department', 'Item Details (JSON)', 'Total Quantity', 'Creation', 'Approved']
    },
    {
      id: 'material-receipt-note',
      title: 'Material Receipt Note',
      headers: ['gateEntryNumber', 'entryDate', 'entryTime', 'receiptNumber', 'receiptDate', 'receiptTime', 'purchaseOrderNumber', 'purchaseOrderDate', 'vendorInvoiceNumber', 'vendorInvoiceDate', 'vendorName', 'streetNumber', 'streetName', 'city', 'state', 'country', 'zipCode', 'ewayBillNumber', 'ewayBillDate', 'transporterName', 'vehicleNumber', 'items', 'total', 'gst', 'grandTotal', 'createdBy'],
      headerLabels: ['Gate Entry No.', 'Date', 'Time', 'Material Receipt Note No.', 'Material Receipt Note Dt.', 'Material Receipt Note Time', 'Purchase Order No.', 'Purchase Order Dt.', 'Vendor Invoice No.', 'Vendor Invoice Dt.', 'Vendor Name', 'Street Number', 'Street Name', 'City', 'State', 'Country', 'Zip Code', 'Eway Bill No.', 'Eway Bill Dt.', 'Transporter Name', 'Vehicle No.', 'Item Details (JSON)', 'Total', 'GST', 'Grand Total', 'Created By']
    },
    {
      id: 'delivery-challan-inward',
      title: 'Delivery Challan (Inward)',
      headers: ['challanNumber', 'challanDate', 'purpose', 'deliveryType', 'jobWorker', 'streetNumber', 'streetName', 'district', 'city', 'state', 'country', 'zipCode', 'items', 'total', 'gst', 'grandTotal', 'transporterName', 'vehicleNumber', 'ewayBill', 'ewayBillNumber', 'ewayBillDate', 'createdBy', 'approvedBy'],
      headerLabels: ['Delivery Challan No.', 'Delivery Challan Dt.', 'Purpose', 'Delivery Type: Work Order, Agreement, or Contract', 'Job Worker', 'Street Name / Area', 'Village / Town', 'District', 'City', 'State', 'Country', 'PIN Code', 'Item Details JSON: item, quantity, rate, gst, vendorInvoiceNumber, vendorInvoiceDate', 'Total', 'GST', 'Grand Total', 'Transporter Name', 'Vehicle No.', 'Eway Bill', 'Eway Bill No.', 'Eway Bill Dt.', 'Created By', 'Approved By']
    },
    {
      id: 'delivery-challan-outward',
      title: 'Delivery Challan (Outward)',
      headers: ['challanNumber', 'challanDate', 'purpose', 'items', 'total', 'gst', 'grandTotal', 'transporterName', 'vehicleNumber', 'ewayBill', 'ewayBillNumber', 'ewayBillDate', 'createdBy', 'approvedBy'],
      headerLabels: ['Delivery Challan No.', 'Delivery Challan Dt.', 'Purpose', 'Item Details JSON: item, quantity, rate, gst, vendorInvoiceNumber, vendorInvoiceDate', 'Total', 'GST (18%)', 'Grand Total', 'Transporter Name', 'Vehicle No.', 'Eway Bill', 'Eway Bill No.', 'Eway Bill Dt.', 'Created By', 'Approved By']
    },
    { id: 'goods-issue-for-consumption', title: 'Goods Issue (For Consumption)', headers: ['indentId', 'issueDate', 'department', 'items', 'totalQuantity', 'createdBy', 'approvedBy'] },
    {
      id: 'goods-issue-for-sale',
      title: 'Goods Issue (For Sale)',
      headers: ['goodsIssueNumber', 'goodsIssueDateTime', 'saleNumber', 'saleOrderDate', 'items', 'totalQuantity', 'createdBy', 'approvedBy'],
      headerLabels: ['Goods Issue Number', 'Goods Issue Date and Time', 'Proforma Invoice Number', 'Proforma Invoice Date', 'Item Details JSON', 'Total', 'Created By', 'Approved By']
    }
  ],
  purchase: [
    { id: 'vendor', title: 'Vendor Registration', headers: ['vendorName', 'email', 'phone', 'contactPersonName', 'streetNumber', 'streetName', 'city', 'state', 'country', 'zipcode', 'pan', 'gstin', 'bankDetails', 'bankName', 'accountNumber', 'ifscCode', 'msmeDetails', 'msmeStatus', 'msmeNumber', 'activity', 'addresses', 'bankAccounts'] },
    { id: 'advance-requisition', title: 'Advance Requisition', headers: ['vendorname', 'vendorId', 'streetNumber', 'streetName', 'city', 'state', 'country', 'zipcode', 'bankDetails', 'bankName', 'accountNumber', 'ifscCode', 'purchaseOrderNumber', 'purchaseOrderId', 'purchaseOrderDate', 'priority', 'payBy', 'PurchaseOrderValueBeforeGST', 'purchaseOrderValueAfterGST', 'advanceRequestedAmount', 'createdBy', 'createdByEmployeeId', 'createdByEmployeeName', 'createdByDesignation', 'createdBySignature', 'checkedBy', 'approvedBy'] },
    { id: 'quotation-comparison', title: 'Quotation Comparison', headers: ['vendorname', 'streetNumber', 'streetName', 'city', 'state', 'country', 'zipcode', 'validityTill', 'quotationNumber', 'quotationDate', 'quotationDocument', 'item', 'description', 'quantity', 'uom', 'rate', 'gstRate', 'amount', 'tax', 'totalAmount', 'deliveryterms', 'paymentterms', 'additionalTerms&Conditions', 'vendors', 'items'] },
    { id: 'purchase-order', title: 'Purchase Order', headers: ['orderNumber', 'orderDate', 'select gst purchased by', 'select gst delivery at', 'indentNumber', 'indentDate', 'quotationNumber', 'quotationDate', 'vendorname', 'vendorId', 'streetNumber', 'streetName', 'city', 'state', 'country', 'zipcode', 'bankDetails', 'bankName', 'accountNumber', 'ifscCode', 'item', 'description', 'quantity', 'uom', 'rate', 'gstRate', 'costElement', 'amount', 'tax', 'totalAmount', 'Deliveryterms', 'Paymentterms', 'defaultTerms&Conditions', 'additionalTerms&Conditions', 'createdBy', 'checkedBy', 'approvedBy', 'items'] }
  ],
  bank: [
    { id: 'bank-account', title: 'Bank Account', headers: ['accountHolderName', 'accountNumber', 'bankName', 'branch', 'ifscCode', 'swiftCode', 'enableChequeIssue', 'reconciliationStartDate', 'enableEpayments'], targetModule: 'gl', targetResource: 'bank-accounts' },
    { id: 'bank-occ-account', title: 'Bank OCC Account', headers: ['odLimitEnabled', 'accountHolderName', 'accountNumber', 'bankName', 'branch', 'ifscCode', 'swiftCode', 'enableChequeIssue', 'reconciliationStartDate', 'enableEpayments'], targetModule: 'gl', targetResource: 'bank-accounts' },
    { id: 'od-account', title: 'OD Account', headers: ['odLimitEnabled', 'accountHolderName', 'accountNumber', 'bankName', 'branch', 'ifscCode', 'swiftCode', 'enableChequeIssue', 'reconciliationStartDate', 'enableEpayments'], targetModule: 'gl', targetResource: 'bank-accounts' },
    { id: 'cc-account', title: 'CC Account', headers: ['odLimitEnabled', 'accountHolderName', 'accountNumber', 'bankName', 'branch', 'ifscCode', 'swiftCode', 'enableChequeIssue', 'reconciliationStartDate', 'enableEpayments'], targetModule: 'gl', targetResource: 'bank-accounts' },
    { id: 'cheque-range', title: 'Cheque Range', headers: ['chequeImage', 'accountNumber', 'fromNumber', 'toNumber'], targetModule: 'gl', targetResource: 'cheque-ranges' },
    { id: 'od-limit', title: 'OD Limit', headers: ['accountNumber', 'odLimit', 'rateOfInterest', 'effectiveDate'], targetModule: 'gl', targetResource: 'od-limits' },
    { id: 'bank-passbook', title: 'Bank Passbook / Statement', headers: ['bankPassbook', 'date', 'transactionDate', 'referenceNumber', 'description', 'debitAmount', 'creditAmount', 'balance', 'reconciled'] },
    { id: 'bank-receipt', title: 'Receipt', headers: ['bankPassbookId', 'receiptVoucherDate', 'bankDate', 'payerGLAccount', 'billReference', 'creditAmount', 'totalBankAmount', 'totalDebitAmount', 'description'] },
    { id: 'bank-payment', title: 'Payment', headers: ['bankPassbookId', 'paymentVoucherDate', 'bankDate', 'recipientGLAccount', 'billReference', 'debitAmount', 'totalBankAmount', 'totalCreditAmount', 'description'] },
    { id: 'bank-book', title: 'Bank Book', headers: ['bankPassbookId', 'voucherDate', 'voucherNumber', 'glAccount', 'description', 'debitAmount', 'creditAmount', 'balance', 'reconciled'] },
    { id: 'bank-reconciliation', title: 'Reconciliation', headers: ['bankPassbookId', 'closingBalanceBankBook', 'unreconciledFromBank', 'unreconciledFromBankBook', 'closingBalanceBank'] }
  ],
  production: [
    { id: 'production-output-product', title: 'Output Product', headers: ['outputProductName', 'uom', 'hsn', 'costElement', 'inputItem1', 'inputItem2', 'inputItem3'] },
    { id: 'production-entry', title: 'Production Entry', headers: ['productionProduct', 'productionDate', 'shiftA', 'shiftB', 'shiftC', 'totalQty', 'inputItem1QtyConsumed', 'inputItem2QtyConsumed', 'inputItem3QtyConsumed'] }
  ],
  'create organization': [
    { id: 'profile', title: 'Create Organization', headers: ['nameOfOrganization', 'cinFirmRegistration', 'pan', 'gstRegistrationCorporateOffice', 'doorHouseFlatSurveyFloorNo', 'buildingName', 'landmark', 'streetNameRoadNo', 'areaColony', 'city', 'state', 'pinCode', 'country', 'typeOfAccount', 'glAccount', 'primaryBankAccountNo', 'primaryIfsc', 'secondaryBankAccountNo', 'secondaryIfsc', 'primaryCurrency', 'typeOfBusiness'] }
  ]
}

export const templateFormCatalogDownload = templateForms
