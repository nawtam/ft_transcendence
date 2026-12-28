import type { Conversation } from './types';
import { conversations, joueurPublic, trouverJoueur } from './donneesFictives';



// GET /api/social/conversations — la plus récente en premier
export async function getConversations(): Promise<Conversation[]> {
  return Object.entries(conversations)
    .map(([pseudo, { messages, nonLus }]) => ({
      joueur: joueurPublic(pseudo),
      messages: [...messages],
      nonLus,
    }))
    .sort((a, b) => dernierEnvoi(b).localeCompare(dernierEnvoi(a)));
}

// POST /api/social/conversations/:pseudo/messages  { text }
export async function envoyerMessagePrive(pseudo: string, texte: string): Promise<void> {
  const joueur = trouverJoueur(pseudo);
  if (!joueur) throw new Error('Joueur introuvable.');
  conversations[joueur.pseudo] ??= { messages: [], nonLus: 0 };
  conversations[joueur.pseudo].messages.push({
    id: `m-${Date.now()}`,
    deMoi: true,
    texte,
    envoyeLe: new Date().toISOString(),
  });
}

// POST /api/social/conversations/:pseudo/read
export async function marquerConversationLue(pseudo: string): Promise<void> {
  if (conversations[pseudo]) conversations[pseudo].nonLus = 0;
}

function dernierEnvoi(conversation: Conversation): string {
  return conversation.messages.at(-1)?.envoyeLe ?? '';
}
