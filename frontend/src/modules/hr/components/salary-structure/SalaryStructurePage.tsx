import { useState } from 'react'
import ModulePageFrame from '../../../shared/ModulePageFrame'
import PayStructureForm from './hr/PayStructureForm'
import EmployeeStructureAssignment from './hr/EmployeeStructureAssignment'

const SalaryStructurePage = () => {
  const [activeTab, setActiveTab] = useState<'structure' | 'assignment'>('structure')

  return (
    <ModulePageFrame module="hr" page="Salary Structure">
      <ul className="nav nav-tabs mb-3" role="tablist">
        <li className="nav-item" role="presentation">
          <button
            className={`nav-link${activeTab === 'structure' ? ' active' : ''}`}
            type="button"
            role="tab"
            aria-selected={activeTab === 'structure'}
            onClick={() => setActiveTab('structure')}
          >
            Pay Structure
          </button>
        </li>
        <li className="nav-item" role="presentation">
          <button
            className={`nav-link${activeTab === 'assignment' ? ' active' : ''}`}
            type="button"
            role="tab"
            aria-selected={activeTab === 'assignment'}
            onClick={() => setActiveTab('assignment')}
          >
            Employee Assignment
          </button>
        </li>
      </ul>

      {activeTab === 'structure'
        ? <PayStructureForm />
        : <EmployeeStructureAssignment />}
    </ModulePageFrame>
  )
}

export default SalaryStructurePage
