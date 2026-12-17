import { useState } from 'react'
import toast from 'react-hot-toast'
import { FaFileExcel, FaFileCsv } from 'react-icons/fa'
import { adminDownload } from '../services/adminApi'

export default function AdminExportButtons({
  modulo,
  params = {},
  showCsv = true,
  excelLabel = 'Excel (.xlsx)',
  csvLabel = 'CSV',
  compact = true,
}) {
  const [downloading, setDownloading] = useState('')

  const handleExport = async (formato) => {
    setDownloading(formato)
    try {
      const now = new Date()
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      const fallback = `guinacar-${modulo}-${today}.${formato}`
      await adminDownload(`/api/admin/exportar/${modulo}`, {
        params: { ...params, formato },
        fallbackFilename: fallback,
      })
      toast.success(`Planilha ${formato.toUpperCase()} exportada!`)
    } catch (err) {
      toast.error(err.message || 'Não foi possível exportar a planilha')
    } finally {
      setDownloading('')
    }
  }

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <button
        type="button"
        className={compact ? 'admin-icon-btn' : 'btn btn-outline'}
        disabled={Boolean(downloading)}
        onClick={() => handleExport('xlsx')}
        title="Exportar para Excel (.xlsx) / Google Sheets"
        style={compact ? { borderColor: 'rgba(34, 197, 94, 0.45)', color: '#4ade80' } : undefined}
      >
        <FaFileExcel /> {downloading === 'xlsx' ? 'Gerando...' : excelLabel}
      </button>
      {showCsv && (
        <button
          type="button"
          className={compact ? 'admin-icon-btn' : 'btn btn-outline'}
          disabled={Boolean(downloading)}
          onClick={() => handleExport('csv')}
          title="Exportar em CSV (UTF-8)"
        >
          <FaFileCsv /> {downloading === 'csv' ? 'Gerando...' : csvLabel}
        </button>
      )}
    </div>
  )
}
