// API utilities
const API_BASE = '/api'

export async function apiCall(method, endpoint, body = null) {
  const token = localStorage.getItem('token')
  const headers = {
    'Content-Type': 'application/json',
  }
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  
  const options = {
    method,
    headers,
  }
  
  if (body) {
    options.body = JSON.stringify(body)
  }
  
  const response = await fetch(`${API_BASE}${endpoint}`, options)
  
  if (!response.ok) {
    try {
      const error = await response.json()
      throw new Error(error.detail || `API error: ${response.status}`)
    } catch (e) {
      throw new Error(`API error: ${response.status} - ${response.statusText}`)
    }
  }
  
  return response.json()
}

export async function apiCallBlob(method, endpoint) {
  const token = localStorage.getItem('token')
  const headers = {}
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
  })
  
  if (!response.ok) {
    try {
      const error = await response.json()
      throw new Error(error.detail || `API error: ${response.status}`)
    } catch (e) {
      throw new Error(`API error: ${response.status} - ${response.statusText}`)
    }
  }
  
  return response.blob()
}

export async function apiCallFormData(method, endpoint, formData) {
  const token = localStorage.getItem('token')
  const headers = {}
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: formData
  })
  
  if (!response.ok) {
    try {
      const error = await response.json()
      throw new Error(error.detail || `API error: ${response.status}`)
    } catch (e) {
      throw new Error(`API error: ${response.status} - ${response.statusText}`)
    }
  }
  
  return response.json()
}

export async function login(email, password) {
  const data = await apiCall('POST', '/auth/login', { email, password })
  localStorage.setItem('token', data.access_token)
  return data
}

export function logout() {
  localStorage.removeItem('token')
}

export function isLoggedIn() {
  return !!localStorage.getItem('token')
}

// Accounts
export function getAccounts(search = null) {
  const url = search ? `/accounts?search=${encodeURIComponent(search)}` : '/accounts'
  return apiCall('GET', url)
}

export function createAccount(code, name, accountType) {
  return apiCall('POST', '/accounts', { code, name, account_type: accountType })
}

export function updateAccount(id, data) {
  return apiCall('PUT', `/accounts/${id}`, data)
}

export function exportAccounts() {
  return apiCallBlob('GET', '/export/accounts')
}

export function importAccounts(file) {
  const formData = new FormData()
  formData.append('file', file)
  return apiCallFormData('POST', '/import/accounts', formData)
}

// Journal Entries
export function createJournalEntry(entryDate, description, lines) {
  return apiCall('POST', '/journal-entries', { entry_date: entryDate, description, lines })
}

export function getJournalEntries(startDate = null, endDate = null) {
  let url = '/journal-entries'
  const params = []
  if (startDate) params.push(`start_date=${startDate}`)
  if (endDate) params.push(`end_date=${endDate}`)
  if (params.length > 0) url += '?' + params.join('&')
  return apiCall('GET', url)
}

export function exportJournalEntries() {
  return apiCallBlob('GET', '/export/journal-entries')
}

// Ledger
export function getLedger(accountId = null) {
  const url = accountId ? `/ledger?account_id=${accountId}` : '/ledger'
  return apiCall('GET', url)
}

// Trial Balance
export function getTrialBalance() {
  return apiCall('GET', '/trial-balance')
}
