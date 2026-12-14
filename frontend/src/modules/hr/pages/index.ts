import type { ComponentType } from 'react'
import {
  AttendancePage,
  CandidateEnquiryPage,
  CompanyHolidaysPage,
  DesignationsPage,
  LeavePage,
  OnEmploymentPage,
  PayrollPage,
  SalaryPage,
  TravellingAdvancePage,
} from './HRPages'



export const hrPages: Record<string, ComponentType> = {
  'candidate-enquiry': CandidateEnquiryPage,
  attendance: AttendancePage,
  'company-holidays': CompanyHolidaysPage,
  salary: SalaryPage,
  designations: DesignationsPage,
  payroll: PayrollPage,
  leave: LeavePage,
  'on-employment': OnEmploymentPage,
  'travelling-advance': TravellingAdvancePage,
}