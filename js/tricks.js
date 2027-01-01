import { BUILDS } from './builds.js';

export const TOPICS = {
  start: { de: 'Steuerung und Start', en: 'Controls and start' }, belts: { de: 'Bänder', en: 'Belts' }, factory: { de: 'Fabrik', en: 'Factory' },
  power: { de: 'Strom und Öl', en: 'Power and oil' }, trains: { de: 'Züge', en: 'Trains' }, defence: { de: 'Verteidigung', en: 'Defence' },
};
export const TRICKS = (await (await fetch('data/tricks.json')).json()).map(t => ({ ...t, build: BUILDS[t.id] }));
