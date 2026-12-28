import UserEnquiryForm from './CustomerRegistrationForm'
import ModuleDataPage from '../../shared/ModuleDataPage'
import PayStructureForm from '../components/salary-structure/hr/PayStructureForm'

export const CandidateEnquiryPage = () => <UserEnquiryForm />

export const AttendancePage = () => (
  <ModuleDataPage
    module="hr"
    title="Attendance"
    fields={[
      {
        name: "employeeCode",
        label: "Employee code",
        required: false,
        readOnly: true,
      },
      { name: "employeeName", label: "Employee name" },
      { name: "attendanceDate", label: "Attendance date", type: "date" },
      { name: "company holidays", label: "Company holidays", type: "select", required: false, lookup: "company-holidays" },
      { name: "casualLeave", label: "Casual leave", type: "number", required: false },
      { name: "earnedLeave", label: "Earned leave", type: "number", required: false },
      { name: "paidLeave", label: "Paid leave", type: "number", required: false },
      { name: 'lossOfPay', label: 'Loss of pay', type: 'number', required: false },
      { name: "nationalHoliday", label: "National holiday", type: "number", required: false },
      { name: "sunday", label: "Sunday", type: "number", required: false },
      { name: "otherPaidHolidays", label: "Other paid holidays", type: "number", required: false },
      { name: "net present days", label: "Net present days", type: "number" },
      {
        name: "checkIn",
        label: "Check-in time",
        type: "time",
        required: false,
      },
      {
        name: "checkOut",
        label: "Check-out time",
        type: "time",
        required: false,
      },
      {
        name: "status",
        label: "Attendance status",
        type: "select",
        options: ["Present", "Absent", "Half day", "Work from home", "On duty"],
      },
      { name: "remarks", label: "Remarks", type: "textarea", required: false },
    ]}
  />
);

export const CompanyHolidaysPage = () => (
  <ModuleDataPage
    module="hr"
    title="Company Holidays"
    fields={[
      { name: "holidayName", label: "Holiday name" },
      { name: "holidayDate", label: "Holiday date", type: "date" },
      { name: "location", label: "Location / office" },
      {
        name: "holidayType",
        label: "Holiday type",
        type: "select",
        options: ["Public holiday", "Company holiday", "Optional holiday"],
      },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        required: false,
      },
    ]}
  />
);

export const SalaryPage = () => <PayStructureForm />;

export const DesignationsPage = () => (
  <ModuleDataPage
    module="hr"
    title="Employee Hierarchy"
    fields={[
      { name: "designationCode", label: "Designation code" },
      { name: "designation", label: "Designation name" },
      { name: "department", label: "Department" },
      {
        name: "reportingHead",
        label: "Immediate reporting head",
        required: false,
      },
      {
        name: "responsibilities",
        label: "Role and responsibilities",
        type: "textarea",
      },
      {
        name: "description",
        label: "Description",
        type: "textarea",
        required: false,
      },
    ]}
  />
);

export const PayrollPage = () => (
  <ModuleDataPage
    module="hr"
    title="Payroll"
    fields={[

    ]}
  />
);

export const LeavePage = () => (
  <ModuleDataPage
    module="hr"
    title="Leave"
    fields={[
      { name: "employeeCode", label: "Employee code" },
      { name: "employeeName", label: "Employee name" },
      {
        name: "leaveType",
        label: "Leave type",
        type: "select",
        options: [
          "Annual leave",
          "Sick leave",
          "Casual leave",
          "Unpaid leave",
          "Other",
        ],
      },
      { name: "startDate", label: "Start date", type: "date" },
      { name: "endDate", label: "End date", type: "date" },
      {
        name: "status",
        label: "Approval status",
        type: "select",
        options: ["Pending", "Approved", "Rejected"],
      },
      { name: "reason", label: "Reason", type: "textarea" },
    ]}
  />
);

export const OnEmploymentPage = () => (
  <ModuleDataPage
    module="hr"
    title="On Employment"
    fields={[
      { name: "employeeCode", label: "Employee code" },
      {
        name: "designation",
        label: "Designation",
        type: "select",
        lookup: "designations",
      },
      { name: "department", label: "Department" },
      { name: "reportingHead", label: "Immediate reporting head" },
      { name: "departmentHead", label: "Department head" },
      { name: "epfUan", label: "EPF-UAN", required: false },
      { name: "esi", label: "ESI number", required: false },
      { name: "employeeSignature", label: "Employee signature", type: "file", required: false },
      {
        name: "accountName",
        label: "Name as per bank account",
        section: "Bank Account Details",
      },
      { name: "accountNumber", label: "Account number" },
      { name: "bank", label: "Bank" },
      { name: "branch", label: "Branch" },
      { name: "ifsc", label: "IFSC" },
      {
        name: "salaryOfferedCtc",
        label: "Salary offered CTC",
        type: "number",
        section: "Salary Offered CTC",
      },
      {
        name: "yearlyIncrement",
        label: "Yearly increment",
        type: "number",
        required: false,
      },
      { name: "incrementYear", label: "Year", type: "number", required: false },
      {
        name: "basic",
        label: "Basic",
        type: "number",
        section: "Break-up of Salary",
      },
      {
        name: "totalCtc",
        label: "Total CTC",
        type: "number",
        section: "Total CTC",
      },
      {
        name: "healthInsurance",
        label: "Health insurance details",
        required: false,
      },
      {
        name: "healthInsuranceDate",
        label: "Date",
        type: "date",
        required: false,
      },
      { name: "workEmail", label: "Work email allotted", type: "email" },
    ]}
  />
);

export const TravellingAdvancePage = () => (
  <ModuleDataPage
    module="hr"
    title="Travelling Advance"
    fields={[
      { name: "employeeCode", label: "Employee code" },
      { name: "employeeName", label: "Employee name" },
      { name: "requestDate", label: "Request date", type: "date" },
      { name: "travelDate", label: "Travel date", type: "date" },
      {
        name: "returnDate",
        label: "Return date",
        type: "date",
        required: false,
      },
      { name: "destination", label: "Destination" },
      { name: "purpose", label: "Purpose of travel", type: "textarea" },
      { name: "amount", label: "Advance amount", type: "number" },
      {
        name: "status",
        label: "Approval status",
        type: "select",
        options: ["Pending", "Approved", "Rejected", "Settled"],
      },
      { name: "remarks", label: "Remarks", type: "textarea", required: false },
    ]}
  />
);