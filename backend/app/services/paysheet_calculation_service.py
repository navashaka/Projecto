from calendar import monthrange
from datetime import date
from decimal import Decimal

from sqlalchemy.orm import Session

from app.hr.attendance.models import Attendance
from app.hr.forms.models import HRFormRecord
from app.hr.salary_details.models import SalaryDetails as Salary


def generate_paysheet_data(
    db: Session,
    employee_code: int,
    salary_month: date,
):
    employment = (
        db.query(HRFormRecord)
        .filter(
            HRFormRecord.form_type == "on-employment",
            HRFormRecord.payload["employeeCode"].as_string()
            == str(employee_code),
        )
        .order_by(HRFormRecord.id.desc())
        .first()
    )

    salary = (
        db.query(Salary)
        .filter(Salary.employee_code == employee_code)
        .order_by(Salary.id.desc())
        .first()
    )

    attendance = (
        db.query(Attendance)
        .filter(Attendance.employee_code == employee_code)
        .order_by(Attendance.id.desc())
        .first()
    )

    if not employment:
        raise ValueError(
            "Employment details not found"
        )

    if not salary:
        raise ValueError(
            "Salary details not found"
        )

    if not attendance:
        raise ValueError(
            "Attendance details not found"
        )

    total_days = monthrange(
        salary_month.year,
        salary_month.month,
    )[1]

    basic = Decimal(salary.basic or 0)

    hra = Decimal(salary.allowance1 or 0)

    allowances = sum(
        Decimal(value or 0)
        for value in [
            salary.allowance2,
            salary.allowance3,
            salary.allowance4,
            salary.allowance5,
            salary.allowance6,
            salary.other_allowance,
        ]
    )

    other_earnings = Decimal(
        salary.arrears or 0
    )

    gross_earnings = (
        basic
        + hra
        + allowances
        + other_earnings
    )

    epf = Decimal(
        salary.epf_deduction or 0
    )

    esi = Decimal(
        salary.esi_insurance_deduction or 0
    )

    tds = Decimal(
        salary.tds or 0
    )

    advance = Decimal(
        salary.advance_deduction or 0
    )

    other_deductions = (
        Decimal(
            salary.canteen_deduction or 0
        )
        + Decimal(
            salary.loan_emi or 0
        )
        + Decimal(
            salary.other_deduction or 0
        )
    )

    total_deductions = (
        epf
        + esi
        + tds
        + advance
        + other_deductions
    )

    net_salary = (
        gross_earnings
        - total_deductions
    )

    employment_payload = employment.payload

    return {
        "salary_month": salary_month,
        "employee_code": str(employment_payload.get("employeeCode", employee_code)),
        "employee_name": employment_payload.get("accountName"),
        "designation": employment_payload.get("designation"),
        "department": employment_payload.get("department"),
        "date_of_joining": None,
        "total_days": total_days,
        "present_days": attendance.net_present_days,
        "paid_days": attendance.net_present_days,
        "lop_days": attendance.lop,
        "basic": basic,
        "hra": hra,
        "allowances": allowances,
        "other_earnings": other_earnings,
        "gross_earnings": gross_earnings,
        "professional_tax": Decimal(0),
        "epf": epf,
        "esi": esi,
        "tds": tds,
        "advance_deduction": advance,
        "other_deductions": other_deductions,
        "total_deductions": total_deductions,
        "net_salary": net_salary,
    }