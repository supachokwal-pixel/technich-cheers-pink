import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import AuthGate from './components/AuthGate'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ProjectProvider } from './context/ProjectContext'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthGate>
        {({ user, signOut }) => (
          <ProjectProvider>
            <App user={user} signOut={signOut} />
          </ProjectProvider>
        )}
      </AuthGate>
    </ErrorBoundary>
  </StrictMode>,
)
