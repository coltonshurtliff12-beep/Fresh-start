import React, { useState, useEffect } from 'react'
import { getTrialBalance, exportJournalEntries } from '../api'

const styles = {
  container: { padding: '20px' },
  title: { marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' },
  content: { maxWidth: '1000px', margin: '0 auto' },
  toolbar: {
    display: 'flex',
    gap: '10px',
    marginBottom: '20px',
  },
  button: {
    padding: '10px 15px',
    backgroundColor: '#666',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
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
  totalRow: {
    backgroundColor: '#f0f0f0',
    fontWeight: 'bold',
    borderTop: '2px solid #333',
    borderBottom: '2px solid #333',
  },
  error: {
    color: '#d32f2f',
    marginBottom: '15px',
    padding: '10px',
    backgroundColor: '#ffebee',
    borderRadius: '4px',
  },
  summary: {
    marginTop: '20px',
    padding: '15px',
    backgroundColor: '#e8f5e9',
    borderRadius: '4px',
    fontSize: '14px',
  },
}

export default function TrialBalancePage() {
  const [lines, setLines] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadTrialBalance()
  }, [])

  const loadTrialBalance = async () => {
    try {
      const data = await getTrialBalance()
      setLines(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleExportEntries = async () => {
    try {
      const blob = await exportJournalEntries()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'journal_entries.csv'
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message)
    }
  }

  const totalDebits = lines.reduce((sum, line) => sum + (line.debit || 0), 0)
  const totalCredits = lines.reduce((sum, line) => sum + (line.credit || 0), 0)
  const isBalanced = Math.abs(totalDebits - totalCredits) < 0.01

  if (loading) return <div style={styles.container}><p>Loading trial balance...</p></div>

  return (
    <div style={styles.container}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={styles.title}>Trial Balance</h1>
        <button style={styles.button} onClick={handleExportEntries}>
          📥 Export Entries
        </button>
      </div>
      <div style={styles.content}>
        {error && <div style={styles.error}>{error}</div>}

        {lines.length === 0 ? (
          <p>No accounts with balances.</p>
        ) : (
          <>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.tableHeader}>Account Code</th>
                  <th style={styles.tableHeader}>Account Name</th>
                  <th style={styles.tableHeader}>Debit</th>
                  <th style={styles.tableHeader}>Credit</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index}>
                    <td style={styles.tableCell}>{line.account_code}</td>
                    <td style={styles.tableCell}>{line.account_name}</td>
                    <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                      {line.debit > 0 ? `$${line.debit.toFixed(2)}` : '-'}
                    </td>
                    <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                      {line.credit > 0 ? `$${line.credit.toFixed(2)}` : '-'}
                    </td>
                  </tr>
                ))}
                <tr style={styles.totalRow}>
                  <td colSpan="2" style={styles.tableCell}>TOTAL</td>
                  <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                    ${totalDebits.toFixed(2)}
                  </td>
                  <td style={{ ...styles.tableCell, ...styles.numberCell }}>
                    ${totalCredits.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={styles.summary}>
              <strong>{isBalanced ? '✓ Trial Balance is Balanced' : '✗ Trial Balance is NOT Balanced'}</strong>
              <p>Total Debits: ${totalDebits.toFixed(2)}</p>
              <p>Total Credits: ${totalCredits.toFixed(2)}</p>
              {!isBalanced && (
                <p style={{ color: '#d32f2f', fontWeight: 'bold' }}>
                  Difference: ${Math.abs(totalDebits - totalCredits).toFixed(2)}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
