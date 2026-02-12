import React, { useState, useEffect } from 'react'
import { getAccounts, createJournalEntry } from '../api'

const styles = {
  container: { padding: '20px' },
  title: { marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' },
  content: { maxWidth: '1000px', margin: '0 auto' },
  formSection: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '8px',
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
  button: {
    padding: '10px 20px',
    backgroundColor: '#0066cc',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: '500',
    marginRight: '10px',
  },
  buttonDisabled: {
    padding: '10px 20px',
    backgroundColor: '#ccc',
    color: '#666',
    border: 'none',
    borderRadius: '4px',
    cursor: 'not-allowed',
    fontWeight: '500',
    marginRight: '10px',
  },
  lineItem: {
    border: '1px solid #ddd',
    padding: '15px',
    borderRadius: '4px',
    marginBottom: '15px',
    backgroundColor: '#fafafa',
  },
  lineRow: { display: 'grid', gridTemplateColumns: '1fr 150px 150px 50px', gap: '15px', alignItems: 'flex-end' },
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
  summary: {
    marginTop: '30px',
    padding: '20px',
    borderRadius: '4px',
    border: '1px solid #91caf9',
  },
  summaryBalanced: {
    backgroundColor: '#e8f5e9',
    borderColor: '#388e3c',
  },
  summaryUnbalanced: {
    backgroundColor: '#ffebee',
    borderColor: '#d32f2f',
  },
  balanceGood: { color: '#388e3c', fontWeight: 'bold' },
  balanceBad: { color: '#d32f2f', fontWeight: 'bold' },
  removeBtn: {
    padding: '6px 12px',
    backgroundColor: '#ff5252',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px',
  },
  hint: {
    fontSize: '12px',
    color: '#666',
    marginTop: '5px',
  },
}

export default function JournalEntryPage() {
  const [accounts, setAccounts] = useState([])
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0])
  const [description, setDescription] = useState('')
  const [lines, setLines] = useState([
    { account_id: '', debit: 0, credit: 0 },
    { account_id: '', debit: 0, credit: 0 },
  ])
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadAccounts()
  }, [])

  const loadAccounts = async () => {
    try {
      const data = await getAccounts()
      setAccounts(data)
    } catch (err) {
      setError(err.message)
    }
  }

  const updateLine = (index, field, value) => {
    const newLines = [...lines]
    if (field === 'debit' || field === 'credit') {
      newLines[index] = { ...newLines[index], [field]: parseFloat(value) || 0 }
    } else {
      newLines[index] = { ...newLines[index], [field]: value }
    }
    setLines(newLines)
  }

  const addLine = () => {
    setLines([...lines, { account_id: '', debit: 0, credit: 0 }])
  }

  const removeLine = (index) => {
    if (lines.length > 2) {
      setLines(lines.filter((_, i) => i !== index))
    }
  }

  const totalDebit = lines.reduce((sum, line) => sum + (line.debit || 0), 0)
  const totalCredit = lines.reduce((sum, line) => sum + (line.credit || 0), 0)
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01
  const hasAllAccounts = lines.every(line => line.account_id)
  const canSubmit = isBalanced && hasAllAccounts && description.trim()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!description.trim()) {
      setError('Please enter a description')
      return
    }

    if (!hasAllAccounts) {
      setError('All lines must have an account selected')
      return
    }

    if (!isBalanced) {
      setError(`Journal entry not balanced. Debits: $${totalDebit.toFixed(2)}, Credits: $${totalCredit.toFixed(2)}`)
      return
    }

    setLoading(true)
    try {
      await createJournalEntry(entryDate + 'T00:00:00', description, lines)
      setSuccess('Journal entry created successfully')
      setDescription('')
      setEntryDate(new Date().toISOString().split('T')[0])
      setLines([
        { account_id: '', debit: 0, credit: 0 },
        { account_id: '', debit: 0, credit: 0 },
      ])
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Create Journal Entry</h1>
      <div style={styles.content}>
        {error && <div style={styles.error}>{error}</div>}
        {success && <div style={styles.success}>{success}</div>}

        <div style={styles.formSection}>
          <form onSubmit={handleSubmit}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Date</label>
              <input
                style={styles.input}
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Description *</label>
              <input
                style={styles.input}
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Monthly rent payment"
              />
              <div style={styles.hint}>Required for entry to be valid</div>
            </div>

            <h3 style={{ marginTop: '30px', marginBottom: '15px' }}>Entry Lines (Debits Must Equal Credits)</h3>

            {lines.map((line, index) => (
              <div key={index} style={styles.lineItem}>
                <div style={styles.lineRow}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Account *</label>
                    <select
                      style={styles.select}
                      value={line.account_id}
                      onChange={(e) => updateLine(index, 'account_id', parseInt(e.target.value))}
                    >
                      <option value="">Select Account</option>
                      {accounts.filter(a => a.is_active).map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.code} - {account.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Debit</label>
                    <input
                      style={styles.input}
                      type="number"
                      step="0.01"
                      value={line.debit || ''}
                      onChange={(e) => updateLine(index, 'debit', e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Credit</label>
                    <input
                      style={styles.input}
                      type="number"
                      step="0.01"
                      value={line.credit || ''}
                      onChange={(e) => updateLine(index, 'credit', e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  {lines.length > 2 && (
                    <button
                      type="button"
                      style={styles.removeBtn}
                      onClick={() => removeLine(index)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}

            <button type="button" style={styles.button} onClick={addLine}>
              + Add Line
            </button>

            <div style={{ ...styles.summary, ...(isBalanced ? styles.summaryBalanced : styles.summaryUnbalanced) }}>
              <p><strong>Total Debits:</strong> ${totalDebit.toFixed(2)}</p>
              <p><strong>Total Credits:</strong> ${totalCredit.toFixed(2)}</p>
              <p style={isBalanced ? styles.balanceGood : styles.balanceBad}>
                {isBalanced ? '✓ Balanced' : '✗ Not Balanced'}
              </p>
              {!hasAllAccounts && <p style={styles.balanceBad}>⚠️ All lines must have accounts selected</p>}
              {!description.trim() && <p style={styles.balanceBad}>⚠️ Description is required</p>}
            </div>

            <button 
              type="submit" 
              style={canSubmit ? styles.button : styles.buttonDisabled} 
              disabled={!canSubmit || loading}
            >
              {loading ? 'Creating...' : 'Create Journal Entry'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
