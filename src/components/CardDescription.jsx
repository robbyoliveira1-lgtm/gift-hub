import { useEffect, useId, useRef, useState } from 'react';

export default function CardDescription({ text }) {
  const descriptionId = useId();
  const paragraph = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    if (expanded || !paragraph.current) return;
    const el = paragraph.current;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const fonts = document.fonts;
    fonts?.addEventListener('loadingdone', measure);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener('loadingdone', measure);
    };
  }, [expanded, text]);

  return <div className="card-description">
    <p ref={paragraph} id={descriptionId} className={expanded ? undefined : 'description-clamped'}>{text}</p>
    {(overflows || expanded) && <button
      type="button"
      aria-controls={descriptionId}
      aria-expanded={expanded}
      onClick={() => setExpanded(open => !open)}
    >{expanded ? 'Read less' : 'Read more'}</button>}
  </div>;
}
