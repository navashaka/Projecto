import { useState } from 'react'
import { PanelRightClose, PanelRightOpen } from 'lucide-react'

const RightSidebar = () => {
  const [isExpanded, setIsExpanded] = useState(true)

  return (
    <aside
      className={`right-sidebar h-100${isExpanded ? ' is-expanded' : ''}`}
      aria-label="Right sidebar"
    >
      <div className="right-sidebar-toggle-row">
        {isExpanded && (
          <h2 className="sidebar-title sidebar-title-tools">Right Sidebar</h2>
        )}
        <button
          type="button"
          className="right-sidebar-toggle"
          aria-label={isExpanded ? 'Hide right sidebar' : 'Show right sidebar'}
          aria-expanded={isExpanded}
          title={isExpanded ? 'Hide right sidebar' : 'Show right sidebar'}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded
            ? <PanelRightClose size={20} aria-hidden="true" />
            : <PanelRightOpen size={20} aria-hidden="true" />}
        </button>
      </div>
    </aside>
  )
}

export default RightSidebar
