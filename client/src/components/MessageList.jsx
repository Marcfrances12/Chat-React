import { useEffect, useRef, useState } from 'react';

const time = (d) => new Date(d).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
// Mensaje formado solo por 1-3 emojis: se muestra en grande
const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|‍|️)+$/u;
const segmenter = new Intl.Segmenter();
const onlyEmojis = (t) => {
  const s = (t || '').replace(/\s/g, '');
  if (!s || !EMOJI_ONLY.test(s)) return false;
  return [...segmenter.segment(s)].length <= 3;
};
const day = (d) =>
  new Date(d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

// Texto corto para citar un mensaje (respuestas)
export const quoteText = (m) => (m.content ? m.content : m.image ? '📷 Foto' : '');

export default function MessageList({ messages, currentUserId, isPrivate, loading, error, onReply }) {
  const listRef = useRef(null);
  const bottomRef = useRef(null);
  const [lightbox, setLightbox] = useState(null); // URL de la imagen ampliada
  const [highlight, setHighlight] = useState(null);

  const scrollToBottom = (behavior = 'smooth') => bottomRef.current?.scrollIntoView({ behavior, block: 'end' });

  // Desplazamiento automático al último mensaje
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Las imágenes cambian la altura al cargar: si estábamos abajo, seguimos abajo
  const onImageLoad = () => {
    const el = listRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 400) scrollToBottom('auto');
  };

  // Clic en una cita: salta al mensaje original y lo resalta un momento
  const goTo = (id) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlight(id);
    setTimeout(() => setHighlight((h) => (h === id ? null : h)), 1500);
  };

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e) => e.key === 'Escape' && setLightbox(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightbox]);

  if (loading) return <div className="messages empty">Cargando mensajes…</div>;
  if (error) return <div className="messages empty error-text">{error}</div>;
  if (!messages.length) {
    return <div className="messages empty">Todavía no hay mensajes. ¡Saluda! 👋</div>;
  }

  // Índice del último mensaje propio que ha sido visto (para mostrar "Visto a las hh:mm")
  let lastSeenIdx = -1;
  if (isPrivate) {
    messages.forEach((m, i) => {
      if (m.from.id === currentUserId && m.read) lastSeenIdx = i;
    });
  }

  let lastDay = null;

  return (
    <div className="messages" ref={listRef}>
      {messages.map((m, i) => {
        const mine = m.from.id === currentUserId;
        const d = new Date(m.createdAt).toDateString();
        const showDay = d !== lastDay;
        lastDay = d;
        const prev = messages[i - 1];
        const grouped = !showDay && prev && prev.from.id === m.from.id && !m.replyTo;
        const big = !m.image && !m.replyTo && onlyEmojis(m.content);

        return (
          <div key={m.id} id={`msg-${m.id}`}>
            {showDay && <div className="day-sep">{day(m.createdAt)}</div>}
            <div
              className={`msg ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''} ${highlight === m.id ? 'highlight' : ''}`}
            >
              {!mine && !isPrivate && !grouped && <div className="msg-author">{m.from.username}</div>}
              <div className="msg-row">
                <div className={`bubble ${big ? 'big-emoji' : ''} ${m.image ? 'has-image' : ''} ${m.replyTo ? 'has-quote' : ''}`}>
                  {m.replyTo && (
                    <button
                      type="button"
                      className="quote"
                      onClick={() => !m.replyTo.deleted && goTo(m.replyTo.id)}
                      title="Ir al mensaje original"
                    >
                      <strong>{m.replyTo.from.id === currentUserId ? 'Tú' : m.replyTo.from.username}</strong>
                      <span>{m.replyTo.deleted ? 'Mensaje eliminado' : quoteText(m.replyTo)}</span>
                    </button>
                  )}
                  {m.image && (
                    <img
                      className="msg-image"
                      src={m.image}
                      alt="Imagen enviada"
                      loading="lazy"
                      onLoad={onImageLoad}
                      onClick={() => setLightbox(m.image)}
                    />
                  )}
                  {m.content && <span className="msg-text">{m.content}</span>}
                  <span className="msg-meta">
                    {time(m.createdAt)}
                    {mine && isPrivate && (
                      <span className={`ticks ${m.read ? 'read' : ''}`} title={m.read ? 'Visto' : 'Enviado'}>
                        {m.read ? '✓✓' : '✓'}
                      </span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className="reply-btn"
                  onClick={() => onReply(m)}
                  title="Responder"
                  aria-label="Responder a este mensaje"
                >
                  ↩
                </button>
              </div>
              {i === lastSeenIdx && m.readAt && <div className="seen">Visto a las {time(m.readAt)}</div>}
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-label="Imagen ampliada">
          <img src={lightbox} alt="Imagen ampliada" />
          <a href={lightbox} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            Abrir original ↗
          </a>
        </div>
      )}
    </div>
  );
}
