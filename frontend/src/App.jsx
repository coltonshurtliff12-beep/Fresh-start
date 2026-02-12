import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { isLoggedIn, logout } from './api'
import LoginPage from './pages/LoginPage'
import AccountsPage from './pages/AccountsPage'
import JournalEntryPage from './pages/JournalEntryPage'
import LedgerPage from './pages/LedgerPage'
import TrialBalancePage from './pages/TrialBalancePage'
import ImportAccountsPage from './pages/ImportAccountsPage'
import ImportJournalPage from './pages/ImportJournalPage'

const styles = {
  layout: { display: 'flex', minHeight: '100vh' },
  sidebar: {
    width: '250px',
    backgroundColor: '#1e3a8a',
    color: 'white',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
  },
  sidebarTitle: { fontSize: '20px', fontWeight: 'bold', marginBottom: '30px' },
  nav: { flex: 1 },
  navItem: {
    padding: '12px 0',
    cursor: 'pointer',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
    fontSize: '14px',
    transition: 'all 0.2s',
  },
  navItemActive: { backgroundColor: 'rgba(255,255,255,0.1)', paddingLeft: '12px' },
  logoutBtn: {
    padding: '10px',
    backgroundColor: '#dc2626',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: '500',
    marginTop: 'auto',
  },
  content: { flex: 1, backgroundColor: '#f5f5f5' },
}

function Navigation({ currentPath }) {
  const navigate = useNavigate()

  const navItems = [
    { label: 'Accounts', path: '/accounts' },
    { label: 'Journal Entry', path: '/journal-entry' },
    { label: 'Ledger', path: '/ledger' },
    { label: 'Trial Balance', path: '/trial-balance' },
    { label: '--- Imports ---', path: null },
    { label: 'Import Accounts', path: '/import-accounts' },
    { label: 'Import Journal', path: '/import-journal' },
  ]

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div style={styles.sidebar}>
      <div style={styles.sidebarTitle}>QuickBooks</div>
      <nav style={styles.nav}>
        {navItems.map((item) => (
          <div
            key={item.path || item.label}
            style={{
              ...styles.navItem,
              ...(item.path === null ? { cursor: 'default', fontSize: '11px', color: '#888', paddingTop: '8px' } : {}),
              ...(currentPath === item.path ? styles.navItemActive : {}),
            }}
            onClick={() => item.path && navigate(item.path)}
          >
            {item.label}
          </div>
        ))}
      </nav>
      <button style={styles.logoutBtn} onClick={handleLogout}>
        Logout
      </button>
    </div>
  )
}

function ProtectedRoute({ children, currentPath }) {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />
  }
  return (
    <div style={styles.layout}>
      <Navigation currentPath={currentPath} />
      <div style={styles.content}>{children}</div>
    </div>
  )
}

export default function App() {
  const [currentPath, setCurrentPath] = useState('/')

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/accounts"
          element={
            <ProtectedRoute currentPath={currentPath}>
              <AccountsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/journal-entry"
          element={
            <ProtectedRoute currentPath={currentPath}>
              <JournalEntryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ledger"
          element={
            <ProtectedRoute currentPath={currentPath}>
              <LedgerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/trial-balance"
          element={
            <ProtectedRoute currentPath={currentPath}>
              <TrialBalancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/import-accounts"
          element={
            <ProtectedRoute currentPath={currentPath}>
              <ImportAccountsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/import-journal"
          element={
            <ProtectedRoute currentPath={currentPath}>
              <ImportJournalPage />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to={isLoggedIn() ? '/accounts' : '/login'} replace />} />
      </Routes>
    </Router>
  )
}
