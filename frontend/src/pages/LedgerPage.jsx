import React, { useState, useEffect } from 'react'
import { getLedger, getAccounts } from '../api'

const styles = {
  container: { padding: '20px' },
  title: { marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' },
  content: { maxWidth: '1400px', margin: '0 auto' },
  filters: {
    display: 'flex',
    gap: '15px',
    marginBottom: '20px',
    flexWrap: 'wrap',
    backgroundColor: 'white',
    padding: '15px',
    borderRadius: '8px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  filterGroup: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: '200px',
  },
  label: {
    marginBottom: '5px',
    fontWeight: '500',
    fontSize: '14px',
  },
  input: {
    padding: '8px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontFamily: 'inherit',
    fontSize: '14px',
  },
  button: {
    padding: '8px 16px',
    backgroundColor: '#0066cc',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: '500',
    fontSize: '14px',
    alignSelf: 'flex-end',
    marginTop: 'auto',
  },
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
  numberCell: { textAlign: 'right', fontFamily: 'monospace' },
  error: {
    color: '#d32f2f',
    marginBottom: '15px',
    padding: '10px',
    backgroundColor: '#ffebee',
    borderRadius: '4px',
  },
}

export default function LedgerPage() {
  const [lines, setLines] = useState([])
  const [accounts, setAccounts] = useState([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [accountFilter, setAccountFilter] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const accountsData = await getAccounts()
      setAccounts(accountsData)
      await loadLedger()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const loadLedger = async () => {
    try {
      const data = await getLedger()
      setLines(data)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleFilter = async () => {
    setLoading(true)
    try {
      const allData = await getLedger()
      
      let filtered = allData
      
      if (startDate) {
        filtered = filtered.filter(line => new Date(line.entry_date) >= new Date(startDate))
      }
      
      if (endDate) {
        filtered = filtered.filter(line => new Date(line.entry_date) <= new Date(endDate))
      }
      
      if (accountFilter) {
        filtered = filtered.filter(line => 
          line.account_code.includes(accountFilter) || 
          line.account_name.toLowerCase().includes(accountFilter.toLowerCase())
        )
      }
      
      setLines(filtered)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleReset = async () => {
    setStartDate('')
    setEndDate('')
    setAccountFilter('')
    setLoading(true)
    try {
      const data = await getLedger()
      setLines(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (loading && lines.length === 0) return <div style={styles.container}><p>Loading ledger...</p></div>

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>General Ledger</h1>
      <div style={styles.content}>
        {error && <div style={styles.error}>{error}</div>}

        <div style={styles.filters}>
          <div style={styles.filterGroup}>
            <label style={styles.label}>Start Date</label>
            <input
              style={styles.input}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div style={styles.filterGroup}>
            <label style={styles.label}>End Date</label>
            <input
              style={styles.input}
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div style={styles.filterGroup}>
            <label style={styles.label}>Account (Code or Name)</label>
            <input
              style={styles.input}
              type="text"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              placeholder="e.g., Cash or 1000"
            />
          </div>

          <button style={styles.button} onClick={handleFilter}>
            🔍 Apply Filters
          </button>

          <button style={{ ...styles.button, backgroundColor: '#666' }} onClick={handleReset}>
            ↺ Reset
          </button>
        </div>

        {lines.length === 0 ? (
          <p>No ledger entries yet.</p>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.tableHeader}>Date</th>
                <th style={styles.tableHeader}>Account Code</th>
                <th style={styles.tableHeader}>Account Name</th>
                <th style={styles.tableHeader}>Description</th>
                <th style={styles.tableHeader}>Debit</th>
                <th style={styles.tableHeader}>Credit</th>
                <th style={styles.tableHeader}>Balance</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={index}>
                  <td style={styles.tableCell}>
                    {new Date(line.entry_date).toLocaleDateString()}
                  </td>
                  <td style={styles.tableCell}>{line.account_code}</td>
                  <td style={styles.tableCell}>{line.account_name}</td>
                  <td style={styles.tableCell}>{line.description}</td>
                  <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                    {line.debit > 0 ? `$${line.debit.toFixed(2)}` : '-'}
                  </td>
                  <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                    {line.credit > 0 ? `$${line.credit.toFixed(2)}` : '-'}
                  </td>
                  <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                    ${line.balance.toFixed(2)}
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
