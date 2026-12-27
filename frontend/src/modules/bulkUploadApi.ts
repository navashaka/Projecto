import axios from 'axios'

const configuredApiUrl = import.meta.env.VITE_API_URL
  ?? import.meta.env.VITE_API_BASE_URL
  ?? 'http://localhost:8000'
const baseURL =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    configuredApiUrl.startsWith('http:'))
    ? ''
    : configuredApiUrl

const bulkUploadApi = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' }
})

export type BulkUploadRow = {
  operation:
    | 'candidate-enquiry'
    | 'attendance'
    | 'hr-form'
    | 'company-holiday'
    | 'designation'
    | 'salary-details'
    | 'purchase-form'
    | 'module-form'
    | 'bank-record'
    | 'bank-transaction'
    | 'gl-transaction'
    | 'gl-cost-element'
    | 'production-product'
    | 'production-entry'
    | 'create-organization'
  resource?: string
  module?: string
  payload: Record<string, unknown>
  line_payload?: Record<string, unknown>
}

export type BulkUploadResult = {
  count: number
}

export const submitBulkUpload = async (rows: BulkUploadRow[]) => {
  try {
    const response = await bulkUploadApi.post<BulkUploadResult>(
      '/api/v1/bulk-upload/',
      { rows }
    )
    return response.data
  } catch (error) {
    if (axios.isAxiosError<{ detail?: string | Array<{ msg?: string }> }>(error)) {
      const detail = error.response?.data?.detail
      const message = Array.isArray(detail)
        ? detail.map((issue) => issue.msg).filter(Boolean).join('; ')
        : detail
      throw new Error(
        typeof message === 'string' && message
          ? message
          : error.message || 'Bulk upload request failed.'
      )
    }
    throw error instanceof Error ? error : new Error('Bulk upload request failed.')
  }
}
