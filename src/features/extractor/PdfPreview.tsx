import { ChevronLeft, ChevronRight, FileWarning, LoaderCircle, Maximize2, Minus, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

type DocumentState = { document: PDFDocumentProxy } | { error: string }
const FIT = 100
const MAX_ZOOM = 200

export default function PdfPreview({ url, requestedPage, onPage, onExpired }: {
  url: string
  requestedPage: number | null
  onPage: (page: number) => void
  onExpired: () => void
}) {
  const scrollArea = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<DocumentState | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [width, setWidth] = useState(0)
  const [zoom, setZoom] = useState(FIT)
  const [pageError, setPageError] = useState(false)
  const pdf = state && 'document' in state ? state.document : null
  const page = Math.max(1, Math.min(requestedPage ?? 1, pdf?.numPages ?? 1))

  useEffect(() => {
    const controller = new AbortController()
    let task: PDFDocumentLoadingTask | undefined
    async function load() {
      try {
        const response = await fetch(url, { credentials: 'same-origin', signal: controller.signal })
        if (response.status === 401) {
          if (!controller.signal.aborted) onExpired()
          return
        }
        if (!response.ok) {
          throw new Error(response.status === 404 ? 'The preview file is unavailable.' : 'Unable to open this preview.')
        }

        const [bytes, pdfjs] = await Promise.all([response.arrayBuffer(), import('pdfjs-dist')])
        if (controller.signal.aborted) return
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
        task = pdfjs.getDocument({ data: bytes, enableXfa: false })
        const document = await task.promise
        if (!controller.signal.aborted) setState({ document })
      } catch (error) {
        if (!controller.signal.aborted) setState({ error: error instanceof Error && error.message === 'The preview file is unavailable.'
          ? error.message : 'The syllabus preview could not be displayed.' })
      }
    }

    void load()
    return () => {
      controller.abort()
      void task?.destroy().catch(() => undefined)
    }
  }, [url, onExpired, loadAttempt])

  useEffect(() => {
    const element = scrollArea.current
    if (!element || !pdf) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [pdf])

  useEffect(() => {
    const element = canvas.current
    if (!pdf || !element || !width) return
    let canceled = false
    let render: RenderTask | undefined

    async function draw(document: PDFDocumentProxy, target: HTMLCanvasElement) {
      try {
        const source = await document.getPage(page)
        if (canceled) return
        const natural = source.getViewport({ scale: 1 })
        const scale = Math.min(width / natural.width, 1.65) * zoom / FIT
        const viewport = source.getViewport({ scale })
        const density = Math.min(window.devicePixelRatio || 1, 2,
          Math.sqrt(12_000_000 / (viewport.width * viewport.height)))
        target.width = Math.max(1, Math.floor(viewport.width * density))
        target.height = Math.max(1, Math.floor(viewport.height * density))
        target.style.width = `${viewport.width}px`
        target.style.height = `${viewport.height}px`
        render = source.render({ canvas: target, viewport, transform: [density, 0, 0, density, 0, 0] })
        await render.promise
        if (!canceled) setPageError(false)
      } catch {
        if (!canceled) setPageError(true)
      }
    }

    void draw(pdf, element)
    return () => {
      canceled = true
      render?.cancel()
    }
  }, [pdf, page, width, zoom])

  useEffect(() => {
    scrollArea.current?.scrollTo(0, 0)
  }, [page])

  if (state && 'error' in state) {
    return (
      <div className="extractor-panel-empty extractor-preview-message" role="alert">
        <span className="extractor-empty-icon"><FileWarning size={23} aria-hidden="true" /></span>
        <strong>{state.error}</strong>
        <p>Open the PDF in a new tab or download the original from the panel header.</p>
        <button type="button" className="extractor-button" onClick={() => {
          setState(null)
          setLoadAttempt((attempt) => attempt + 1)
        }}>Retry preview</button>
      </div>
    )
  }

  return (
    <div className="extractor-pdf">
      <div className="extractor-pdf-toolbar" role="group" aria-label="PDF preview controls">
        <div className="extractor-pdf-controls">
          <button className="extractor-icon-button" type="button" aria-label="Previous PDF page" title="Previous page"
            disabled={!pdf || page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={17} /></button>
          <span className="extractor-pdf-page" aria-live="polite">{pdf ? `Page ${page} of ${pdf.numPages}` : 'Loading PDF'}</span>
          <button className="extractor-icon-button" type="button" aria-label="Next PDF page" title="Next page"
            disabled={!pdf || page >= pdf.numPages} onClick={() => onPage(page + 1)}><ChevronRight size={17} /></button>
        </div>
        <div className="extractor-pdf-controls extractor-pdf-zoom">
          <button className="extractor-icon-button" type="button" aria-label="Zoom out" title="Zoom out"
            disabled={!pdf || zoom === FIT} onClick={() => setZoom((value) => value - 25)}><Minus size={16} /></button>
          <span>{zoom}%</span>
          <button className="extractor-icon-button" type="button" aria-label="Zoom in" title="Zoom in"
            disabled={!pdf || zoom === MAX_ZOOM} onClick={() => setZoom((value) => value + 25)}><Plus size={16} /></button>
          <button className="extractor-icon-button" type="button" aria-label="Fit PDF to width" title="Fit to width"
            disabled={!pdf || zoom === FIT} onClick={() => setZoom(FIT)}><Maximize2 size={15} /></button>
        </div>
      </div>
      {pdf ? (
        <div className="extractor-pdf-scroll" ref={scrollArea} role="region" aria-label="Syllabus PDF preview" tabIndex={0}>
          <div className="extractor-pdf-sheet">
            <canvas ref={canvas} hidden={pageError} role="img" aria-label={`Syllabus PDF, page ${page} of ${pdf.numPages}`} />
            {pageError && <p role="alert">This page could not be displayed. Open the PDF in a new tab to review it.</p>}
          </div>
        </div>
      ) : (
        <div className="extractor-panel-empty extractor-preview-message" role="status">
          <LoaderCircle size={24} className="extractor-spinner" aria-hidden="true" />
          <strong>Opening the syllabus preview…</strong>
        </div>
      )}
    </div>
  )
}
