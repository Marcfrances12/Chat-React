import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, uploadImage } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Navbar from './Navbar';
import Users from './Users';
import MessageList from './MessageList';
import MessageInput from './MessageInput';

const initialState = {
  users: [],
  usersLoaded: false,
  messages: [],
  loadingMessages: true,
  error: '',
  generalUnread: 0,
  typing: {}, // { [userId]: { username, to } }
};

function chatReducer(state, action) {
  switch (action.type) {
    case 'SET_USERS':
      return { ...state, users: action.users, usersLoaded: true };
    case 'LOAD_START':
      return { ...state, messages: [], loadingMessages: true, error: '' };
    case 'LOAD_OK':
      return { ...state, messages: action.messages, loadingMessages: false };
    case 'LOAD_ERROR':
      return { ...state, loadingMessages: false, error: action.error };
    case 'ADD_MESSAGE':
      if (state.messages.some((m) => m.id === action.message.id)) return state;
      return { ...state, messages: [...state.messages, action.message] };
    case 'DELETE_MESSAGE':
      return {
        ...state,
        messages: state.messages
          .filter((m) => m.id !== action.id)
          // Las respuestas a un mensaje borrado muestran "Mensaje eliminado"
          .map((m) => (m.replyTo?.id === action.id ? { ...m, replyTo: { ...m.replyTo, deleted: true } } : m)),
      };
    case 'MARK_READ': {
      const ids = new Set(action.ids);
      return {
        ...state,
        messages: state.messages.map((m) => (ids.has(m.id) ? { ...m, read: true, readAt: action.readAt } : m)),
      };
    }
    case 'SET_UNREAD':
      return {
        ...state,
        users: state.users.map((u) => (u.id === action.userId ? { ...u, unread: action.value(u.unread) } : u)),
      };
    case 'GENERAL_UNREAD':
      return { ...state, generalUnread: action.reset ? 0 : state.generalUnread + 1 };
    case 'SET_ONLINE':
      return {
        ...state,
        users: state.users.map((u) =>
          action.ids.includes(u.id)
            ? { ...u, online: action.online, lastSeen: action.lastSeen ?? u.lastSeen }
            : u
        ),
      };
    case 'ALL_ONLINE': {
      const set = new Set(action.ids);
      return { ...state, users: state.users.map((u) => ({ ...u, online: set.has(u.id) })) };
    }
    case 'TYPING': {
      const typing = { ...state.typing };
      if (action.typing) typing[action.from] = { username: action.username, to: action.to };
      else delete typing[action.from];
      return { ...state, typing };
    }
    default:
      return state;
  }
}

export default function Xat() {
  const { userId: activeId = null } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [state, dispatch] = useReducer(chatReducer, initialState);
  const [replyTo, setReplyTo] = useState(null); // mensaje al que se está respondiendo

  // Refs para que los handlers del socket (registrados una sola vez) vean los valores actuales
  const activeRef = useRef(activeId);
  const typingTimers = useRef({});
  const usersRef = useRef([]);
  activeRef.current = activeId;
  usersRef.current = state.users;

  const activeUser = activeId ? state.users.find((u) => u.id === activeId) : null;

  const loadUsers = useCallback(async () => {
    try {
      const { users } = await api('/users');
      // La conversación abierta no tiene pendientes (evita contadores obsoletos)
      dispatch({
        type: 'SET_USERS',
        users: users.map((u) => (u.id === activeRef.current ? { ...u, unread: 0 } : u)),
      });
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Carga el historial de la conversación activa desde MongoDB
  useEffect(() => {
    let cancelled = false;
    dispatch({ type: 'LOAD_START' });
    setReplyTo(null);
    const path = activeId ? `/messages/private/${activeId}` : '/messages/general';

    api(path)
      .then(async ({ messages }) => {
        if (cancelled) return;
        dispatch({ type: 'LOAD_OK', messages });
        if (activeId) {
          // Al abrir el chat privado, marcamos los mensajes recibidos como vistos
          await api(`/messages/private/${activeId}/read`, { method: 'PATCH' });
          dispatch({ type: 'SET_UNREAD', userId: activeId, value: () => 0 });
        } else {
          dispatch({ type: 'GENERAL_UNREAD', reset: true });
        }
      })
      .catch((err) => !cancelled && dispatch({ type: 'LOAD_ERROR', error: err.message }));

    return () => {
      cancelled = true;
    };
  }, [activeId]);

  // Eventos en tiempo real
  useEffect(() => {
    if (!socket) return;
    const me = user.id;

    const onNew = (msg) => {
      const active = activeRef.current;
      const isGeneral = msg.to === null;
      const belongs = isGeneral
        ? active === null
        : (msg.from.id === active && msg.to === me) || (msg.from.id === me && msg.to === active);

      if (belongs) {
        dispatch({ type: 'ADD_MESSAGE', message: msg });
        if (!isGeneral && msg.from.id === active) {
          if (document.visibilityState === 'visible') socket.emit('messages:read', { from: active });
        }
      } else if (!isGeneral && msg.to === me) {
        dispatch({ type: 'SET_UNREAD', userId: msg.from.id, value: (n) => n + 1 });
      } else if (isGeneral && msg.from.id !== me) {
        dispatch({ type: 'GENERAL_UNREAD' });
      }

      // Cuando alguien envía un mensaje deja de escribir
      dispatch({ type: 'TYPING', from: msg.from.id, typing: false });
    };

    const onRead = ({ ids, readAt }) => dispatch({ type: 'MARK_READ', ids, readAt });
    const onDeleted = ({ id }) => {
      dispatch({ type: 'DELETE_MESSAGE', id });
      setReplyTo((r) => (r?.id === id ? null : r));
    };
    // Si se conecta alguien que aún no está en la lista (usuario nuevo), recargamos la lista
    const onOnline = ({ id }) => {
      if (usersRef.current.some((u) => u.id === id)) dispatch({ type: 'SET_ONLINE', ids: [id], online: true });
      else loadUsers();
    };
    const onOffline = ({ id, lastSeen }) => dispatch({ type: 'SET_ONLINE', ids: [id], online: false, lastSeen });
    const onAllOnline = (ids) => dispatch({ type: 'ALL_ONLINE', ids });
    // Al (re)conectar el socket, refrescamos la lista por si nos perdimos algún cambio
    const onConnect = () => loadUsers();

    const onTyping = ({ from, username, to, typing }) => {
      dispatch({ type: 'TYPING', from, username, to, typing });
      clearTimeout(typingTimers.current[from]);
      if (typing) {
        typingTimers.current[from] = setTimeout(
          () => dispatch({ type: 'TYPING', from, typing: false }),
          4000
        );
      }
    };

    socket.on('message:new', onNew);
    socket.on('messages:read', onRead);
    socket.on('message:deleted', onDeleted);
    socket.on('user:online', onOnline);
    socket.on('user:offline', onOffline);
    socket.on('users:online', onAllOnline);
    socket.on('users:changed', loadUsers);
    socket.on('typing', onTyping);
    socket.on('connect', onConnect);

    return () => {
      socket.off('message:new', onNew);
      socket.off('messages:read', onRead);
      socket.off('message:deleted', onDeleted);
      socket.off('user:online', onOnline);
      socket.off('user:offline', onOffline);
      socket.off('users:online', onAllOnline);
      socket.off('users:changed', loadUsers);
      socket.off('typing', onTyping);
      socket.off('connect', onConnect);
      Object.values(typingTimers.current).forEach(clearTimeout);
    };
  }, [socket, user.id, loadUsers]);

  // Cuando el usuario vuelve a la pestaña, marcamos como vistos los mensajes pendientes
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && activeRef.current && socket) {
        socket.emit('messages:read', { from: activeRef.current });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [socket]);

  // Título de la pestaña con el total de mensajes no leídos
  useEffect(() => {
    const total = state.users.reduce((acc, u) => acc + (u.unread || 0), 0) + state.generalUnread;
    document.title = total ? `(${total}) Chat Interno` : 'Chat Interno';
  }, [state.users, state.generalUnread]);

  // Envía texto y/o imagen. La imagen se sube primero por HTTP y luego se manda su URL por el socket.
  const sendMessage = useCallback(
    async ({ content, file }) => {
      if (!socket?.connected) throw new Error('Sin conexión con el servidor');
      const image = file ? await uploadImage(file) : null;
      const res = await socket
        .timeout(10000)
        .emitWithAck('message:send', { to: activeId, content, image, replyTo: replyTo?.id || null })
        .catch(() => ({ ok: false, error: 'El servidor no responde' }));
      if (!res?.ok) throw new Error(res?.error || 'Error al enviar');
      dispatch({ type: 'ADD_MESSAGE', message: res.message });
      setReplyTo(null);
    },
    [socket, activeId, replyTo]
  );

  const emitTyping = useCallback(
    (typing) => socket?.emit('typing', { to: activeId, typing }),
    [socket, activeId]
  );

  const typingNames = Object.entries(state.typing)
    .filter(([from, t]) => (activeId ? from === activeId && t.to === user.id : t.to === null))
    .map(([, t]) => t.username);

  const notFound = activeId && state.usersLoaded && !activeUser;

  return (
    <div className="app-shell">
      <Navbar />
      <div className="chat-layout">
        <Users users={state.users} activeId={activeId} generalUnread={state.generalUnread} />

        <section className="chat-panel">
          <div className="chat-header">
            {activeId ? (
              activeUser && (
                <>
                  <span className="avatar">{activeUser.username[0].toUpperCase()}</span>
                  <div>
                    <strong>{activeUser.username}</strong>
                    <div className="muted small">
                      {activeUser.online
                        ? 'En línea'
                        : `Última conexión: ${new Date(activeUser.lastSeen).toLocaleString('es-ES')}`}
                    </div>
                  </div>
                  <span className="pill">Chat privado</span>
                </>
              )
            ) : (
              <>
                <span className="avatar channel">#</span>
                <div>
                  <strong>General</strong>
                  <div className="muted small">Canal público para toda la empresa</div>
                </div>
              </>
            )}
          </div>

          {notFound ? (
            <div className="empty">Este usuario no existe o está desactivado.</div>
          ) : (
            <>
              <MessageList
                messages={state.messages}
                currentUserId={user.id}
                isPrivate={!!activeId}
                loading={state.loadingMessages}
                error={state.error}
                onReply={setReplyTo}
              />
              <div className="typing">
                {typingNames.length > 0 &&
                  `${typingNames.join(', ')} ${typingNames.length > 1 ? 'están' : 'está'} escribiendo…`}
              </div>
              <MessageInput
                key={activeId || 'general'}
                onSend={sendMessage}
                onTyping={emitTyping}
                replyTo={replyTo}
                onCancelReply={() => setReplyTo(null)}
                placeholder={activeUser ? `Escribe a ${activeUser.username}…` : 'Escribe en el canal general…'}
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
