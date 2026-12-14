from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.bulk_upload import router as bulk_upload_router
from app.api.v1.purchases import router as purchases_router
from app.modules.bank.router import router as bank_router
from app.modules.gl.router import router as gl_transactions_router
from app.modules.module_forms.router import router as module_forms_router

try:
    from app.hr.employees.router import router as employees_router
except ImportError:  # pragma: no cover - optional module during migration
    employees_router = None

from app.hr.recruitment.router import router as recruitment_router
from app.hr.forms.router import router as hr_forms_router
from app.hr.designations.router import router as designations_router
from app.hr.attendance.router import router as attendance_router
from app.hr.company_holidays.router import router as company_holidays_router
from app.hr.salary_details.router import router as salary_details_router

router = APIRouter()

router.include_router(auth_router)
router.include_router(bulk_upload_router)
router.include_router(purchases_router)
router.include_router(bank_router)
router.include_router(gl_transactions_router)
router.include_router(module_forms_router)
if employees_router is not None:
    router.include_router(employees_router)
router.include_router(recruitment_router)
router.include_router(hr_forms_router)
router.include_router(designations_router)
router.include_router(company_holidays_router)
router.include_router(attendance_router)
router.include_router(salary_details_router)
