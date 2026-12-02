import { useEffect, useRef, useState } from 'react';

// Emojis agrupados por categoría (sin dependencias externas)
const CATEGORIES = [
  {
    name: 'Caras',
    icon: '😀',
    emojis: '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😴 🤤 😪 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 💀 💩 🤡 👻 👽 🤖',
  },
  {
    name: 'Gestos',
    icon: '👍',
    emojis: '👍 👎 👌 🤌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💪 🫡 🫶 👀 🧠 🙋 🙆 🙅 🤷 🤦 💁 🙇',
  },
  {
    name: 'Corazones',
    icon: '❤️',
    emojis: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💯 💢 💥 💫 💦 💨 🔥 ✨ ⭐ 🌟',
  },
  {
    name: 'Trabajo',
    icon: '💼',
    emojis: '💼 📁 📂 📅 📆 🗓️ 📊 📈 📉 📋 📌 📍 📎 🖇️ ✏️ 📝 🖊️ 📧 📨 📩 📤 📥 📦 💻 🖥️ ⌨️ 🖱️ 🖨️ 📱 ☎️ 📞 🔋 🔌 💡 🔍 🔒 🔑 🛠️ ⚙️ 🧾 💰 💶 💳 ⏰ ⏳ ⌛ 🚀 🎯 🏆 🥇 🎉 🎊 🎁',
  },
  {
    name: 'Comida',
    icon: '☕',
    emojis: '☕ 🍵 🥤 🧃 🍺 🍻 🥂 🍷 🍕 🍔 🍟 🌭 🥪 🌮 🥗 🍝 🍣 🍱 🥐 🥖 🧀 🥚 🍳 🥞 🍩 🍪 🎂 🍰 🍫 🍬 🍎 🍌 🍉 🍓 🍒 🥑',
  },
  {
    name: 'Símbolos',
    icon: '✅',
    emojis: '✅ ☑️ ✔️ ❌ ❎ ⚠️ 🚫 ⛔ ❓ ❗ ‼️ ⁉️ 💬 💭 🗨️ 🔔 🔕 📢 📣 ➕ ➖ ➗ ✖️ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🆗 🆕 🆙 🔝 🔜 ♻️ 🏁 🚩',
  },
].map((c) => ({ ...c, emojis: c.emojis.split(' ') }));

const RECENT_KEY = 'chat_emojis_recientes';
const loadRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
  } catch {
    return [];
  }
};

export default function EmojiPicker({ onSelect, onClose }) {
  const [recent, setRecent] = useState(loadRecent);
  const [tab, setTab] = useState(() => (loadRecent().length ? -1 : 0)); // -1 = recientes
  const panelRef = useRef(null);

  // Cerrar al hacer clic fuera o pulsar Escape
  useEffect(() => {
    const onDown = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target) && !e.target.closest('.emoji-toggle')) {
        onClose();
      }
    };
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const pick = (emoji) => {
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(0, 24);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    onSelect(emoji);
  };

  const list = tab === -1 ? recent : CATEGORIES[tab].emojis;

  return (
    <div
      className="emoji-picker"
      ref={panelRef}
      role="dialog"
      aria-label="Selector de emojis"
      // Evita que los botones roben el foco: el cursor se queda en el cuadro de texto
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="emoji-tabs">
        {recent.length > 0 && (
          <button type="button" className={tab === -1 ? 'active' : ''} onClick={() => setTab(-1)} title="Recientes">
            🕘
          </button>
        )}
        {CATEGORIES.map((c, i) => (
          <button type="button" key={c.name} className={tab === i ? 'active' : ''} onClick={() => setTab(i)} title={c.name}>
            {c.icon}
          </button>
        ))}
      </div>
      <div className="emoji-title">{tab === -1 ? 'Recientes' : CATEGORIES[tab].name}</div>
      <div className="emoji-grid">
        {list.map((e) => (
          <button type="button" key={e} onClick={() => pick(e)} title={e}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
