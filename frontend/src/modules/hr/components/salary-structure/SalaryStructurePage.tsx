import ModulePageFrame from '../../../shared/ModulePageFrame'
import PayStructureForm from './hr/PayStructureForm'

const SalaryStructurePage = () => {
  return (
    <ModulePageFrame module="hr" page="Salary Structure">
      <PayStructureForm />
    </ModulePageFrame>
  )
}

export default SalaryStructurePage