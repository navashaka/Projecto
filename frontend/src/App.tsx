import { useEffect, useState } from 'react'
import './App.css'
import Header from './components/layout/Header'
import LeftSidebar from './components/layout/LeftSidebar'
import MainContent from './components/layout/MainContent'
import RightSidebar from './components/layout/RightSidebar'
import Footer from './components/layout/Footer'
import type { ModuleId, ModulePageSelection } from './modules/types'
import LoginPage from './components/auth/LoginPage'
import BasicRegistration from './components/auth/BasicRegistration'
import { useAppStore } from './store'

function App() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated)
  const login = useAppStore((state) => state.login)
  const [showRegistration, setShowRegistration] = useState(false)
  const [selectedPage, setSelectedPage] =
    useState<ModulePageSelection | null>(null)

  useEffect(() => {
    if (window.location.hash === '#candidate-enquiry') {
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${window.location.search}`
      )
    }
  }, [])

  if (!isAuthenticated) {
    if (showRegistration) {
      return (
        <BasicRegistration
          onBack={() => setShowRegistration(false)}
        />
      )
    }

    return (
      <LoginPage
        onLogin={login}
        onRegister={() => setShowRegistration(true)}
      />
    )
  }

  const openTemplateTools = (module: ModuleId) => {
    setSelectedPage({ module, page: 'template-upload-download' })
  }

  return (
    <div className="app-shell">
      <Header onSelectTemplateModule={openTemplateTools} />

      <div className="app-body">
        <LeftSidebar
          selection={selectedPage}
          onSelectPage={setSelectedPage}
        />
        <MainContent
          selection={selectedPage}
          onSelectPage={setSelectedPage}
        />
        <RightSidebar />
      </div>

      <Footer />
    </div>
  );
}

export default App
