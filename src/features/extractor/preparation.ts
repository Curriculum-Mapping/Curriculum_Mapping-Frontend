export function preparationFailure(code: string | null) {
  switch (code) {
    case 'DOCX_PREPARATION_UNAVAILABLE': return 'DOCX preparation is temporarily unavailable. Try again later or upload a PDF.'
    case 'DOCUMENT_USER_STORAGE_LIMIT': return 'The DOCX preview exceeds your remaining storage. Contact your Program Coordinator for help.'
    case 'DOCUMENT_GLOBAL_STORAGE_LIMIT': return 'Document storage has reached capacity. Contact support before trying again.'
    case 'DOCX_PREPARATION_EXPIRED': return 'DOCX preparation expired. You can retry preparation or upload a PDF.'
    default: return 'The DOCX preview could not be prepared. Try a different file or upload a PDF.'
  }
}
