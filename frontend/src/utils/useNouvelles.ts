import { useEffect, useState } from 'react';
import { useSocial } from '../context/SocialContext';
import { usePageVisible } from './usePageVisible';

/**
 * Tant que la liste est affichée, ce qui y arrive est marqué comme lu.
 * Renvoie les notifications à mettre en avant : celles qui étaient nouvelles à l'ouverture, ou depuis.
 */
export function useNouvelles(ouverte: boolean): Set<string> {
  const { notifications, marquerNotificationsLues } = useSocial();
  const [nouvelles, setNouvelles] = useState<Set<string>>(new Set());
  const affichee = usePageVisible() && ouverte;
  const nonLues = notifications.filter((n) => !n.lue).map((n) => n.id).join(' ');

  useEffect(() => {
    if (!ouverte) setNouvelles(new Set());
  }, [ouverte]);

  useEffect(() => {
    if (!affichee || !nonLues) return;
    setNouvelles((actuelles) => new Set([...actuelles, ...nonLues.split(' ')]));
    marquerNotificationsLues().catch(() => undefined);
  }, [affichee, nonLues, marquerNotificationsLues]);

  return nouvelles;
}
