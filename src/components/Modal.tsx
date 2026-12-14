import { FormEvent, ReactNode } from 'react'
import { X } from 'lucide-react'

type Props = { title: string; children: ReactNode; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; submitLabel?: string }

export function Modal({ title, children, onClose, onSubmit, submitLabel = 'Guardar' }: Props) {
  return <div className="modal-backdrop" onMouseDown={onClose} role="presentation">
    <form className="modal" onSubmit={onSubmit} onMouseDown={e => e.stopPropagation()}>
      <div className="modal-title"><h2>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar"><X /></button></div>
      {children}
      <div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Cancelar</button><button className="button primary">{submitLabel}</button></div>
    </form>
  </div>
}
