import { useEffect, useRef, useState } from 'react';
import type { LobbyMessage } from '../context/multi/lobbyContext';
import '../css/multi/Chatbox.css';

interface ChatBoxProps {
  messages: LobbyMessage[];
  onEnvoyer: (texte: string) => void;
  disabled?: boolean;
  placeholder?: string;
  longueurMax?: number;
  /** Idées cliquables, envoyées telles quelles. */
  suggestions?: string[];
}

export default function ChatBox({
  messages,
  onEnvoyer,
  disabled = false,
  placeholder = 'Écrire un message…',
  longueurMax = 300,
  suggestions = [],
}: ChatBoxProps) {
  const [brouillon, setBrouillon] = useState('');
  const listeRef = useRef<HTMLDivElement | null>(null);

  // Toujours montrer le dernier message.
  useEffect(() => {
    const liste = listeRef.current;
    if (liste) liste.scrollTop = liste.scrollHeight;
  }, [messages]);

  const envoyer = () => {
    if (disabled) return;
    const texte = brouillon.trim();
    if (!texte) return;
    onEnvoyer(texte);
    setBrouillon('');
  };

  return (
    <div className="chat-box">
      <div className="chat-box__messages" ref={listeRef} role="log">
        {messages.map((message) => (
          <p key={message.id} className="chat-box__message">
            <span className="chat-box__auteur">{message.auteur} :</span> {message.texte}
          </p>
        ))}
      </div>
      {suggestions.length > 0 && !disabled && (
        <div className="chat-box__idees" aria-label="Idées d’actions">
          {suggestions.map((idee) => (
            <button key={idee} type="button" onClick={() => onEnvoyer(idee)}>{idee}</button>
          ))}
        </div>
      )}
      <div className="chat-box__saisie">
        <input
          type="text"
          aria-label="Message"
          maxLength={longueurMax}
          value={brouillon}
          disabled={disabled}
          onChange={(event) => setBrouillon(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') envoyer();
          }}
          placeholder={placeholder}
        />
        <button type="button" onClick={envoyer} disabled={disabled}>
          Envoyer
        </button>
      </div>
    </div>
  );
}