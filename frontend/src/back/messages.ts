import { appelerJeu } from './client';
import type { Conversation, MessagePrive } from './types';

// L'envoi et la réception passent par le canal en direct (context/SocialContext).

export interface MessageRecu {
  id: number;
  auteurId: string;
  auteur: string;
  texte: string;
  date: string;
}

export const versMessage = ({ date, ...message }: MessageRecu): MessagePrive => ({ ...message, envoyeLe: date });

export const cheminConversation = (c: Conversation) =>
  c.type === 'groupe' ? `/messages/groupe/${c.id}` : `/messages/${c.nom}`;

// Le serveur envoie l'historique par pages de 40, la plus récente d'abord.
const PAGE = 40;

/** Les derniers messages d'une conversation, ou ceux d'avant le message `avant`. */
export async function getMessages(conversationId: string, avant?: number) {
  const { messages } = await appelerJeu<{ messages: MessageRecu[] }>(
    `/conversations/${encodeURIComponent(conversationId)}/messages${avant ? `?before=${avant}` : ''}`,
  );
  return { messages: messages.map(versMessage), complet: messages.length < PAGE };
}

/** Renvoie l'identifiant du groupe. */
export async function creerGroupe(titre: string, membres: string[]): Promise<string> {
  const { conversation } = await appelerJeu<{ conversation: { id: string } }>('/conversations', { titre, membres });
  return conversation.id;
}

export async function quitterGroupe(id: string): Promise<void> {
  await appelerJeu(`/conversations/${encodeURIComponent(id)}/leave`, {});
}
