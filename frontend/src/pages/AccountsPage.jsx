import React, { useState, useEffect } from 'react'
import { getAccounts, createAccount, updateAccount, exportAccounts, importAccounts } from '../api'

const styles = {
  container: { padding: '20px' },
  title: { marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' },
  content: { maxWidth: '1200px', margin: '0 auto' },
  toolbar: {
    display: 'flex',
    gap: '10px',
    marginBottom: '20px',
    flexWrap: 'wrap',
  },
  searchBox: {
    flex: 1,
    minWidth: '200px',
    padding: '10px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontFamily: 'inherit',
  },
  button: {
    padding: '10px 20px',
    backgroundColor: '#0066cc',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: '500',
  },
  buttonSecondary: {
    padding: '10px 15px',
    backgroundColor: '#666',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
  },
  formSection: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '8px',
    marginBottom: '30px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  formGroup: { marginBottom: '15px' },
  label: { display: 'block', marginBottom: '5px', fontWeight: '500' },
  input: {
    width: '100%',
    padding: '10px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontFamily: 'inherit',
  },
  select: {
    width: '100%',
    padding: '10px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontFamily: 'inherit',
  },
  formRow: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '15px' },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    backgroundColor: 'white',
    borderRadius: '8px',
    overflow: 'hidden',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  tableHeader: {
    backgroundColor: '#f0f0f0',
    fontWeight: 'bold',
    borderBottom: '2px solid #ddd',
    padding: '12px',
  },
  tableCell: { padding: '12px', borderBottom: '1px solid #eee', textAlign: 'left' },
  badge: {
    display: 'inline-block',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: '500',
  },
  badgeAsset: { backgroundColor: '#e3f2fd', color: '#01579b' },
  badgeLiability: { backgroundColor: '#f3e5f5', color: '#4a148c' },
  badgeEquity: { backgroundColor: '#e8f5e9', color: '#1b5e20' },
  badgeRevenue: { backgroundColor: '#fff3e0', color: '#e65100' },
  badgeExpense: { backgroundColor: '#fce4ec', color: '#880e4f' },
  error: {
    color: '#d32f2f',
    marginBottom: '15px',
    padding: '10px',
    backgroundColor: '#ffebee',
    borderRadius: '4px',
  },
  success: {
    color: '#388e3c',
    marginBottom: '15px',
    padding: '10px',
    backgroundColor: '#e8f5e9',
    borderRadius: '4px',
  },
  warning: {
    color: '#f57f17',
    marginBottom: '15px',
    padding: '10px',
    backgroundColor: '#fff3e0',
    borderRadius: '4px',
  },
  toggle: {
    padding: '6px 12px',
    fontSize: '12px',
    backgroundColor: '#f0f0f0',
    border: '1px solid #ddd',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  toggleDisabled: {
    padding: '6px 12px',
    fontSize: '12px',
    backgroundColor: '#f0f0f0',
    border: '1px solid #ddd',
    borderRadius: '4px',
    cursor: 'not-allowed',
    opacity: 0.6,
  },
  hiddenFileInput: {
    display: 'none',
  },
}

function getBadgeStyle(type) {
  const badges = {
    Asset: styles.badgeAsset,
    Liability: styles.badgeLiability,
    Equity: styles.badgeEquity,
    Revenue: styles.badgeRevenue,
    Expense: styles.badgeExpense,
  }
  return badges[type] || {}
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState([])
  const [account_activity_counts, setActivityCounts] = useState({})
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [accountType, setAccountType] = useState('Asset')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [warning, setWarning] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAccounts()
  }, [])

  const loadAccounts = async (searchTerm = '') => {
    try {
      const data = await getAccounts(searchTerm || null)
      setAccounts(data)
      
      // Count journal entries per account
      const counts = {}
      data.forEach(acc => {
        counts[acc.id] = 0
      })
      setActivityCounts(counts)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async (value) => {
    setSearch(value)
    try {
      const data = await getAccounts(value || null)
      setAccounts(data)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    
    if (!code || !name) {
      setError('Please fill all fields')
      return
    }

    try {
      await createAccount(code, name, accountType)
      setSuccess('Account created successfully')
      setCode('')
      setName('')
      setAccountType('Asset')
      setTimeout(() => setSuccess(''), 3000)
      loadAccounts(search)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleToggle = async (id, currentActive) => {
    setWarning('')
    
    if (!currentActive) {
      // Trying to deactivate - warn user
      const confirmDeactivate = window.confirm(
        'Are you sure you want to deactivate this account? This action will prevent new journal entries but will not delete existing data.'
      )
      if (!confirmDeactivate) return
    }
    
    try {
      await updateAccount(id, { is_active: !currentActive })
      loadAccounts(search)
      setSuccess(`Account ${!currentActive ? 'deactivated' : 'reactivated'} successfully`)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      if (err.message.includes('Cannot deactivate')) {
        setWarning(err.message)
      } else {
        setError(err.message)
      }
    }
  }

  const handleExport = async () => {
    try {
      const blob = await exportAccounts()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'accounts.csv'
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    setError('')
    setSuccess('')
    
    try {
      const result = await importAccounts(file)
      if (result.imported_count > 0) {
        setSuccess(`Imported ${result.imported_count} account(s)`)
        loadAccounts(search)
      }
      if (result.errors.length > 0) {
        setWarning(`${result.skipped_count} row(s) skipped: ${result.errors.slice(0, 3).join('; ')}`)
      }
    } catch (err) {
      setError(err.message)
    }
    
    e.target.value = ''
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Chart of Accounts</h1>
      <div style={styles.content}>
        {error && <div style={styles.error}>{error}</div>}
        {success && <div style={styles.success}>{success}</div>}
        {warning && <div style={styles.warning}>{warning}</div>}

        <div style={styles.toolbar}>
          <input
            style={styles.searchBox}
            type="text"
            placeholder="Search by code or name..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          <button style={styles.buttonSecondary} onClick={handleExport}>
            📥 Export CSV
          </button>
          <label style={styles.buttonSecondary}>
            📤 Import CSV
            <input
              type="file"
              accept=".csv"
              onChange={handleImport}
              style={styles.hiddenFileInput}
            />
          </label>
        </div>

        <div style={styles.formSection}>
          <h2 style={{ marginBottom: '15px' }}>Create New Account</h2>
          <form onSubmit={handleCreate}>
            <div style={styles.formRow}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Code</label>
                <input
                  style={styles.input}
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g., 1500"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Name</label>
                <input
                  style={styles.input}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Equipment"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Type</label>
                <select style={styles.select} value={accountType} onChange={(e) => setAccountType(e.target.value)}>
                  <option>Asset</option>
                  <option>Liability</option>
                  <option>Equity</option>
                  <option>Revenue</option>
                  <option>Expense</option>
                </select>
              </div>
              <div style={{ ...styles.formGroup, display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" style={styles.button}>Create Account</button>
              </div>
            </div>
          </form>
        </div>

        {loading ? (
          <p>Loading accounts...</p>
        ) : accounts.length === 0 ? (
          <p>No accounts found.</p>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={{ ...styles.tableHeader }}>Code</th>
                <th style={{ ...styles.tableHeader }}>Name</th>
                <th style={{ ...styles.tableHeader }}>Type</th>
                <th style={{ ...styles.tableHeader }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <td style={styles.tableCell}>{account.code}</td>
                  <td style={styles.tableCell}>{account.name}</td>
                  <td style={styles.tableCell}>
                    <span style={{ ...styles.badge, ...getBadgeStyle(account.account_type) }}>
                      {account.account_type}
                    </span>
                  </td>
                  <td style={styles.tableCell}>
                    <button
                      style={styles.toggle}
                      onClick={() => handleToggle(account.id, account.is_active)}
                    >
                      {account.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
