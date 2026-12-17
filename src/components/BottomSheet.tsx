import { useEffect, type ReactNode } from 'react'

interface BottomSheetProps {
  title: string;
  header?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export default function BottomSheet({
  title,
  header,
  onClose,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="nb-sheet-backdrop" onClick={onClose}>
      <div
        className="nb-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nb-sheet-top">
          <div className="nb-sheet-handle" aria-hidden="true" />
          <h3 className="nb-sheet-title">{title}</h3>
          {header}
        </div>
        <div className="nb-sheet-body">{children}</div>
      </div>
    </div>
  )
}
