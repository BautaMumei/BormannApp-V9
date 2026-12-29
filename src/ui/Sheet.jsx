import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Sheet({ title, onClose, children, large, question }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className={`sheet ${large ? 'large' : ''} ${question ? 'question' : ''}`} aria-label={title} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }} onClose={(e) => { if (e.target === ref.current) { ref.current.showModal(); onClose(); } }} onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-in"><div className="sheet-h"><h2>{title}</h2><button className="x" onClick={onClose} aria-label="Fermer"><X size={22} aria-hidden="true" /></button></div>{children}</div>
    </dialog>
  );
}
