import React, { useState } from 'react'
import { apiCall, apiCallBlob } from '../api'

const styles = {
  container: { padding: '20px' },
  title: { marginBottom: '20px', fontSize: '24px', fontWeight: 'bold' },
  content: { maxWidth: '1200px', margin: '0 auto' },
  section: {
    backgroundColor: 'white',
    padding: '20px',
    borderRadius: '8px',
    marginBottom: '20px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  sectionTitle: { fontSize: '18px', fontWeight: 'bold', marginBottom: '15px', borderBottom: '2px solid #0066cc', paddingBottom: '10px' },
  uploadArea: {
    border: '2px dashed #0066cc',
    borderRadius: '8px',
    padding: '40px',
    textAlign: 'center',
    backgroundColor: '#f5f5f5',
    cursor: 'pointer',
    transition: 'background-color 0.3s',
    marginBottom: '15px',
  },
  uploadAreaActive: {
    backgroundColor: '#e3f2fd',
  },
  fileInput: {
    display: 'none',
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
  buttonSecondary: {
    padding: '10px 20px',
    backgroundColor: '#666',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: '500',
    marginRight: '10px',
  },
  buttonDanger: {
    padding: '10px 20px',
    backgroundColor: '#d32f2f',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: '500',
  },
  summary: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr 1fr',
    gap: '15px',
    marginBottom: '20px',
  },
  summaryCard: {
    backgroundColor: '#f5f5f5',
    padding: '15px',
    borderRadius: '4px',
    textAlign: 'center',
  },
  summaryLabel: {
    fontSize: '12px',
    color: '#666',
    marginBottom: '5px',
  },
  summaryValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#0066cc',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '12px',
  },
  tableHeader: {
    backgroundColor: '#f0f0f0',
    fontWeight: 'bold',
    borderBottom: '2px solid #ddd',
    padding: '10px',
  },
  tableCell: { padding: '10px', borderBottom: '1px solid #eee', textAlign: 'left' },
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
    color: '#f57c00',
    marginBottom: '15px',
    padding: '10px',
    backgroundColor: '#fff3e0',
    borderRadius: '4px',
  },
  stage: {
    marginBottom: '20px',
    padding: '15px',
    borderLeft: '4px solid #0066cc',
    backgroundColor: '#f5f5f5',
    borderRadius: '4px',
  },
  stageActive: {
    borderLeftColor: '#0066cc',
    backgroundColor: '#e3f2fd',
  },
  stageCompleted: {
    borderLeftColor: '#4caf50',
    backgroundColor: '#e8f5e9',
  },
  info: {
    padding: '15px',
    backgroundColor: '#e3f2fd',
    borderLeft: '4px solid #0066cc',
    borderRadius: '4px',
    marginBottom: '20px',
    fontSize: '13px',
  },
}

export default function ImportJournalPage() {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [dryRunResults, setDryRunResults] = useState(null)
  const [stagingResults, setStagingResults] = useState(null)
  const [currentStage, setCurrentStage] = useState('upload')
  const [dragActive, setDragActive] = useState(false)

  const handleDrag = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    const newFile = e.dataTransfer.files[0]
    if (newFile && newFile.name.endsWith('.csv')) {
      setFile(newFile)
      setError(null)
    } else {
      setError('Please upload a CSV file')
    }
  }

  const handleFileSelect = (e) => {
    const newFile = e.target.files[0]
    if (newFile && newFile.name.endsWith('.csv')) {
      setFile(newFile)
      setError(null)
    } else {
      setError('Please select a CSV file')
    }
  }

  const runDryRun = async () => {
    if (!file) {
      setError('Please select a file')
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/import/journal-entries/dry-run', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || 'Dry run failed')
      }

      const results = await response.json()
      setDryRunResults(results)
      setCurrentStage('dryrun')
      setSuccess(`Dry run complete: ${results.valid_count} valid, ${results.invalid_count} invalid rows`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const proceedToStaging = async () => {
    if (!file) {
      setError('Please select a file')
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/import/journal-entries/validate-and-stage', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || 'Staging failed')
      }

      const results = await response.json()
      setStagingResults(results)
      setCurrentStage('stage')
      setSuccess(`Staging complete: ${results.valid_count} valid, ${results.invalid_count} invalid rows`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const commitImport = async () => {
    if (!stagingResults) {
      setError('No staging results available')
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await apiCall(
        'POST',
        `/import/journal-entries/commit?import_batch_id=${stagingResults.import_batch_id}`
      )
      setCurrentStage('commit')
      setSuccess(`Import complete! ${response.imported_count} journal entries imported`)
      setFile(null)
      setDryRunResults(null)
      setStagingResults(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const exportInvalidRows = async () => {
    if (!stagingResults) return

    try {
      await apiCallBlob(
        'POST',
        `/import/journal-entries/invalid-export/${stagingResults.import_batch_id}`
      )
    } catch (err) {
      setError(err.message)
    }
  }

  const resetImport = () => {
    setFile(null)
    setDryRunResults(null)
    setStagingResults(null)
    setCurrentStage('upload')
    setError(null)
    setSuccess(null)
  }

  return (
    <div style={styles.container}>
      <div style={styles.content}>
        <h1 style={styles.title}>Import Journal Entries</h1>

        <div style={styles.info}>
          <strong>CSV Format Required:</strong> Date (YYYY-MM-DD), Description, AccountCode, Debit, Credit
          <br />All entries must be balanced (total debits = total credits) and use existing account codes.
        </div>

        {error && <div style={styles.error}>{error}</div>}
        {success && <div style={styles.success}>{success}</div>}

        {/* Stage 1: Upload */}
        <div style={{ ...styles.stage, ...(currentStage === 'upload' ? styles.stageActive : {}) }}>
          <div style={styles.sectionTitle}>Step 1: Upload CSV File</div>
          
          <div
            style={{ ...styles.uploadArea, ...(dragActive ? styles.uploadAreaActive : {}) }}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => document.getElementById('fileInput').click()}
          >
            <input
              id="fileInput"
              type="file"
              accept=".csv"
              style={styles.fileInput}
              onChange={handleFileSelect}
            />
            <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '10px' }}>
              Drag and drop CSV file here or click to select
            </div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              {file ? `Selected: ${file.name}` : 'Only .csv files are accepted'}
            </div>
          </div>

          <div>
            <button style={styles.button} onClick={runDryRun} disabled={!file || loading}>
              {loading ? '...' : 'Validate (Dry Run)'}
            </button>
          </div>
        </div>

        {/* Stage 2: Dry Run Results */}
        {dryRunResults && (
          <div style={{ ...styles.stage, ...(currentStage === 'dryrun' ? styles.stageActive : {}) }}>
            <div style={styles.sectionTitle}>Step 2: Review Validation Results</div>
            
            <div style={styles.summary}>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Total Rows</div>
                <div style={styles.summaryValue}>{dryRunResults.total_rows}</div>
              </div>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Valid</div>
                <div style={{ ...styles.summaryValue, color: '#4caf50' }}>{dryRunResults.valid_count}</div>
              </div>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Invalid</div>
                <div style={{ ...styles.summaryValue, color: '#d32f2f' }}>{dryRunResults.invalid_count}</div>
              </div>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Success Rate</div>
                <div style={styles.summaryValue}>
                  {dryRunResults.total_rows > 0 ? Math.round((dryRunResults.valid_count / dryRunResults.total_rows) * 100) : 0}%
                </div>
              </div>
            </div>

            {dryRunResults.invalid_rows.length > 0 && (
              <div style={{ marginTop: '20px' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '10px' }}>Invalid Rows:</div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.tableHeader}>Row #</th>
                        <th style={styles.tableHeader}>Date</th>
                        <th style={styles.tableHeader}>Description</th>
                        <th style={styles.tableHeader}>Account</th>
                        <th style={styles.tableHeader}>Debit</th>
                        <th style={styles.tableHeader}>Credit</th>
                        <th style={styles.tableHeader}>Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dryRunResults.invalid_rows.map((row, idx) => (
                        <tr key={idx}>
                          <td style={styles.tableCell}>{row.row_number}</td>
                          <td style={styles.tableCell}>{row.date}</td>
                          <td style={styles.tableCell}>{row.description}</td>
                          <td style={styles.tableCell}>{row.account_code}</td>
                          <td style={styles.tableCell}>{row.debit}</td>
                          <td style={styles.tableCell}>{row.credit}</td>
                          <td style={{ ...styles.tableCell, color: '#d32f2f' }}>{row.error}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ marginTop: '20px' }}>
              <button style={styles.button} onClick={proceedToStaging} disabled={loading}>
                {loading ? '...' : 'Proceed to Staging'}
              </button>
              <button style={styles.buttonSecondary} onClick={resetImport}>Reset</button>
            </div>
          </div>
        )}

        {/* Stage 3: Staging */}
        {stagingResults && (
          <div style={{ ...styles.stage, ...(currentStage === 'stage' ? styles.stageActive : {}) }}>
            <div style={styles.sectionTitle}>Step 3: Confirm Import</div>
            
            <div style={styles.summary}>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Total Rows</div>
                <div style={styles.summaryValue}>{stagingResults.total_rows}</div>
              </div>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Ready to Import</div>
                <div style={{ ...styles.summaryValue, color: '#4caf50' }}>{stagingResults.valid_count}</div>
              </div>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Will Skip</div>
                <div style={{ ...styles.summaryValue, color: '#d32f2f' }}>{stagingResults.invalid_count}</div>
              </div>
              <div style={styles.summaryCard}>
                <div style={styles.summaryLabel}>Batch ID</div>
                <div style={{ fontSize: '12px', fontFamily: 'monospace', color: '#666', marginTop: '5px' }}>
                  {stagingResults.import_batch_id.substring(0, 8)}...
                </div>
              </div>
            </div>

            <div style={{ marginTop: '20px' }}>
              <button style={styles.button} onClick={commitImport} disabled={loading}>
                {loading ? '...' : 'Complete Import'}
              </button>
              {stagingResults.invalid_count > 0 && (
                <button style={styles.buttonSecondary} onClick={exportInvalidRows}>
                  Export Errors
                </button>
              )}
              <button style={styles.buttonSecondary} onClick={resetImport}>Cancel</button>
            </div>
          </div>
        )}

        {/* Stage 4: Complete */}
        {currentStage === 'commit' && (
          <div style={{ ...styles.stage, ...styles.stageCompleted }}>
            <div style={styles.sectionTitle}>✓ Import Complete</div>
            <p>Your journal entries have been successfully imported.</p>
            <button style={styles.button} onClick={resetImport}>Import Another File</button>
          </div>
        )}
      </div>
    </div>
  )
}
