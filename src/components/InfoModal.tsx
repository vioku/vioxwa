import { useEffect, type ReactNode } from 'react'

interface InfoModalProps {
  title: string;
  body: string;
  examples?: ReactNode;
  onClose: () => void;
}

function renderRich(text: string) {
  return text.split('`').map((part, i) =>
    i % 2 === 1 ? (
      <code key={i}>{part}</code>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

export default function InfoModal({ title, body, examples, onClose }: InfoModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="nb-modal-backdrop nb-modal-top" onClick={onClose}>
      <div
        className="nb-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{title}</h3>
        <p className="nb-modal-body">{renderRich(body)}</p>
        {examples && (
          <>
            <p className="nb-modal-sub">Examples:</p>
            <ul className="nb-examples">{examples}</ul>
          </>
        )}
        <div className="nb-duo">
          <button type="button" className="nb-btn sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
