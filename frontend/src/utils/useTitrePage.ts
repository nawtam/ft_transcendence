import { useEffect } from 'react';

// Titre de l'onglet du navigateur
export function useTitrePage(titre?: string) {
  useEffect(() => {
    document.title = titre ? `${titre} · Transcendence` : 'Transcendence';
  }, [titre]);
}
