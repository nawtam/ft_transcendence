import { useState } from 'react';
import type { HerosSauve } from '../../connexion/sauvegardes';

export interface LobbyPlayer {
  id: string;
  pseudo: string;
  classe: string;
  personnageId: string | null;
  // Dans un lobby de reprise : le héros sauvegardé que ce joueur incarne
  place: string | null;
  pret: boolean;
}

// Sauvegarde reprise dans ce lobby, avec ses héros.
export interface Reprise {
  nom: string;
  tour: number;
  places: HerosSauve[];
}

// Ce qui décrit la table elle-même
export interface EtatLobby {
  hote: string;
  joueursMax: number;
  reprise: Reprise | null;
}

export interface LobbyMessage {
  id: string;
  auteur: string;
  texte: string;
}

export interface LobbyStatePlayer {
  id: string;
  username: string;
  ready: boolean;
  personnageId: string | null;
  place?: string | null;
  classe: string;
}

export interface LobbyChatMessage {
  id: string;
  userId: string;
  username: string;
  text: string;
}

export interface LobbyStatePayload {
  type: 'lobby_state';
  gameId: string;
  hostUserId: string;
  maxPlayers: number;
  reprise: Reprise | null;
  started: boolean;
  players: LobbyStatePlayer[];
  messages?: LobbyChatMessage[];
}

export function useLobby() {
  const [joueurs, setJoueurs] = useState<LobbyPlayer[]>([]);
  const [messages, setMessages] = useState<LobbyMessage[]>([]);
  const [etat, setEtat] = useState<EtatLobby | null>(null);

  function appliquerLobbyState(state: LobbyStatePayload, monId: string) {
    setEtat({ hote: String(state.hostUserId), joueursMax: state.maxPlayers, reprise: state.reprise });
    setJoueurs(
      state.players.map((p) => ({
        id: String(p.id),
        pseudo: String(p.id) === monId ? 'Vous' : p.username || String(p.id),
        classe: p.classe || '',
        personnageId: p.personnageId,
        place: p.place ?? null,
        pret: Boolean(p.ready),
      })),
    );

    if (Array.isArray(state.messages)) {
      setMessages(
        state.messages.map((msg) => ({
          id: msg.id,
          auteur: String(msg.userId) === monId ? 'Vous' : msg.username || msg.userId,
          texte: msg.text,
        })),
      );
    }
  }

  function ajouterLobbyChat(msg: LobbyChatMessage, monId: string) {
    setMessages((prev) => [
      ...prev,
      {
        id: msg.id,
        auteur: String(msg.userId) === monId ? 'Vous' : msg.username || msg.userId,
        texte: msg.text,
      },
    ]);
  }

  return {
    etat,
    joueurs,
    messages,
    appliquerLobbyState,
    ajouterLobbyChat,
  };
}