import { useEffect, useState } from 'react';

/** false quand l'onglet est caché : ce qui s'y affiche n'est pas encore vu. */
export function usePageVisible() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const surChangement = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', surChangement);
    return () => document.removeEventListener('visibilitychange', surChangement);
  }, []);
  return visible;
}
