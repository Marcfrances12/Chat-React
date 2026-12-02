import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import EmojiPicker from './EmojiPicker';
import { quoteText } from './MessageList';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_MB = 5;
const formatSize = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

export default function MessageInput({ onSend, onTyping, placeholder, replyTo, onCancelReply }) {
  const [text, setText] = useState('');
  const [image, setImage] = useState(null); // { file, preview }
  const [showEmojis, setShowEmojis] = useState(false);
  const closeEmojis = useCallback(() => setShowEmojis(false), []);
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const typingRef = useRef(false);
  const typingTimeout = useRef(null);
  const cursorRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    return () => clearTimeout(typingTimeout.current);
  }, []);

  // Al elegir "Responder", el cursor va al cuadro de texto
  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  // Libera la URL temporal de la vista previa
  useEffect(() => () => image && URL.revokeObjectURL(image.preview), [image]);

  const stopTyping = () => {
    clearTimeout(typingTimeout.current);
    if (typingRef.current) {
      typingRef.current = false;
      onTyping(false);
    }
  };

  const updateText = (value) => {
    setText(value);
    setError('');
    if (!typingRef.current) {
      typingRef.current = true;
      onTyping(true);
    }
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(stopTyping, 2000);
  };

  // Inserta el emoji donde está el cursor (o reemplaza la selección)
  const insertEmoji = (emoji) => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    cursorRef.current = start + emoji.length;
    updateText(text.slice(0, start) + emoji + text.slice(end));
  };

  // Tras insertar un emoji, deja el cursor justo detrás de él
  useLayoutEffect(() => {
    if (cursorRef.current === null) return;
    inputRef.current?.focus();
    inputRef.current?.setSelectionRange(cursorRef.current, cursorRef.current);
    cursorRef.current = null;
  }, [text]);

  const pickImage = (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setError('Solo se permiten imágenes JPG, PNG, GIF o WEBP');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`La imagen no puede superar ${MAX_MB} MB`);
    setError('');
    setImage({ file, preview: URL.createObjectURL(file) });
    inputRef.current?.focus();
  };

  // Pegar una imagen (Ctrl+V) desde el portapapeles
  const onPaste = (e) => {
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    if (file) {
      e.preventDefault();
      pickImage(file);
    }
  };

  // Arrastrar y soltar una imagen sobre la zona de escritura
  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    pickImage(e.dataTransfer.files?.[0]);
  };

  const submit = async (e) => {
    e?.preventDefault();
    const content = text.trim();
    if ((!content && !image) || sending) return;
    setSending(true);
    setShowEmojis(false);
    stopTyping();
    try {
      await onSend({ content, file: image?.file });
      setText('');
      setImage(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  // Enter envía, Shift+Enter hace salto de línea, Escape cancela la respuesta
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) submit(e);
    if (e.key === 'Escape' && replyTo) onCancelReply();
  };

  return (
    <form
      className={`message-input ${dragging ? 'dragging' : ''}`}
      onSubmit={submit}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      {error && <div className="error small">{error}</div>}

      {replyTo && (
        <div className="compose-extra reply-preview">
          <div>
            <strong>Respondiendo a {replyTo.from.username}</strong>
            <span>{quoteText(replyTo)}</span>
          </div>
          <button type="button" className="btn ghost small" onClick={onCancelReply} aria-label="Cancelar respuesta">
            ✕
          </button>
        </div>
      )}

      {image && (
        <div className="compose-extra image-preview">
          <img src={image.preview} alt="Vista previa" />
          <span className="muted small">
            {image.file.name} · {formatSize(image.file.size)}
          </span>
          <button type="button" className="btn ghost small" onClick={() => setImage(null)} aria-label="Quitar imagen">
            ✕
          </button>
        </div>
      )}

      <div className="row">
        {showEmojis && <EmojiPicker onSelect={insertEmoji} onClose={closeEmojis} />}
        <button
          type="button"
          className={`btn emoji-toggle ${showEmojis ? 'active' : ''}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setShowEmojis((v) => !v)}
          title="Emojis"
          aria-label="Abrir selector de emojis"
        >
          😊
        </button>
        <button
          type="button"
          className="btn emoji-toggle"
          onClick={() => fileRef.current?.click()}
          title="Enviar imagen (también puedes pegarla o arrastrarla)"
          aria-label="Adjuntar imagen"
        >
          📎
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          hidden
          onChange={(e) => {
            pickImage(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          onChange={(e) => updateText(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          placeholder={image ? 'Añade un comentario (opcional)…' : placeholder}
          maxLength={2000}
        />
        <button className="btn primary" disabled={(!text.trim() && !image) || sending}>
          {sending ? 'Enviando…' : 'Enviar'}
        </button>
      </div>
    </form>
  );
}
