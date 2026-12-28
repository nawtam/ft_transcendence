/** Remplace la base et l'IA pour les tests : rien n'est enregistré, aucun appel réseau. */
const path = require('node:path');

const src = path.join(__dirname, '..', 'src');

function stub(relative, exports) {
  const file = require.resolve(path.join(src, relative));
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

const ia = {
  interpret: async () => ({ intention: null }),
  narrate: async () => ({ narrator_message: '' }),
};

function stubAll() {
  stub('db/sessionRepo.js', {
    saveWorld: async () => {}, savePlayer: async () => {}, deletePlayers: async () => {}, loadAll: async () => ({ worlds: [], players: [] }),
  });
  // Les fonctions restent modifiables par les tests : on passe par l'objet « ia ».
  stub('ia/client.js', { interpret: (p) => ia.interpret(p), narrate: (p) => ia.narrate(p) });
  return ia;
}

module.exports = { stub, stubAll, src };
