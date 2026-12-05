// Interface text for phones and the TV. Question content comes from the server already translated.
export const GAME_NAME = 'Mundo Afora';
export const LANG_LABELS = { pt: 'Português', en: 'English', es: 'Español' };

const S = {
  en: {
    tagline: 'The geography party game',
    roomCode: 'Room code', yourName: 'Your name', pickAnimal: 'Pick your animal', language: 'Language', level: 'Level',
    lv1: 'Mirim', lv1d: '3 choices, big hints', lv2: 'Explorador', lv2d: '4 choices', lv3: 'Mestre', lv3d: 'Type answers, tight maps',
    play: 'Play!', watch: 'Join the audience instead', noRoom: 'We couldn’t find that room. Check the code on the TV.', needName: 'Type your name first!', roomFull: 'The game is full, so you’ll join the audience.',
    youreIn: 'You’re in!', waiting: 'Waiting for everyone…', startGame: 'Everyone in? Start!', players: 'players', vipHint: 'You’re the VIP: you start the game.', waitVip: '{name} will start the game.',
    getReady: 'Get ready!', spinning: 'Spinning the globe…', lookTv: 'Look at the TV!',
    lockIn: 'Lock in', locked: 'Locked in!', waitOthers: 'Waiting for the others…', timeUp: 'Time’s up!',
    typeSearch: 'Type to search…', noMatch: 'No match. Try another spelling!',
    orderHint: 'Tap them in order, biggest first', undo: 'Undo', send: 'Send',
    pinHint: 'Tap the map to drop your pin', pinMove: 'Drag the pin to adjust', reset: 'Reset',
    hopYouAre: 'You are in', hopGoal: 'Goal', hopPick: 'Hop to a neighbor:', hops: 'hops', back: 'Back', arrived: 'You made it!',
    turbulence: 'Turbulence! Hold on tight!', turbFor: 'Turbulence hits {name}!',
    correct: 'Correct!', wrong: 'Not this time', nearly: 'So close!', noAnswer: 'No answer', points: 'points', theAnswer: 'The answer', didYouKnow: 'Did you know?',
    yourAnswer: 'You said', nobody: 'Nobody got it this time!',
    kmAway: '{n} km away', onTarget: 'Right on target!', newStamp: 'New stamp!', passport: 'Your passport', youAre: 'You’re #{n}',
    finalFlight: 'Final Flight!', youFly: 'You’re flying! Land the pin to win!', cheer: 'Cheer them on!', finalWho: '{names} collected all 6 stamps!', finalWhoMany: '{names} collected all 6 stamps!',
    finalWon: '{name} landed it and wins!', finalMissed: 'Missed! The game goes on…',
    youFinished: 'You finished #{n}', winner: 'Winner!', playAgain: 'Play again', thanks: 'Thanks for playing!',
    audience: 'You’re in the audience!', audienceHint: 'Answer along and help choose categories.', voteNext: 'Vote for the next category!', voted: 'Vote counted!',
    reconnecting: 'Reconnecting…', slow: 'Slow connection…', gone: 'You were removed from the game.', rejoin: 'Join again',
    inApp: 'For the best experience, open this page in Safari or Chrome.', settings: 'Settings', close: 'Close', leave: 'Leave game',
    // TV
    createGame: 'Create game', joinOn: 'Join on your phone', goTo: 'Go to', code: 'Code', scan: 'or scan', waitingPlayers: 'Waiting for players…',
    start: 'Start', pack: 'Pack', packWorld: 'World', packBrazil: 'Brasil', length: 'Length', lenShort: 'Short', lenNormal: 'Normal', lenLong: 'Long', tvLanguage: 'TV language',
    audienceN: 'Audience: {n}', empty: 'Empty', round: 'Round {n} of {m}', answered: '{n} of {m} answered', bonus: 'Bonus round!',
    rulesHot: 'Everyone drops a pin. The closer you get, the more points: double points!', rulesHop: 'Hop through the neighbors! Fewer hops = more points.',
    rulesFinal: 'Land the pin on target to win the game!', audiencePick: 'The audience chose!', audienceVoting: 'The audience is voting…', crowd: 'Audience',
    stampsTitle: 'Passports', pause: 'Pause', resume: 'Resume', skip: 'Skip', end: 'End game', paused: 'Paused', fullscreen: 'Full screen', sound: 'Sound',
    learned: '{n} correct answers', newGame: 'New game', minutes: 'about {n} min',
    vipBadge: 'VIP', startHint: 'Press Start here, or the VIP can start from their phone.',
    outdatedPage: 'A new version is available. Tap here to update.', outdatedServer: 'The game server is out of date. Restart it (npm run dev) or deploy again, then reload this page.', creating: 'Creating your game…', serverNoAnswer: 'The server didn’t answer. Check your connection and try again.',
    diagStatic: 'This address ({host}) has the game’s pages, but the game server isn’t running behind it. On your computer: run “npm run dev” and open http://localhost:3000. On Render: create it as a Web Service (New → Blueprint), not a Static Site.', diagBlocked: 'The game server is running, but the live connection is being blocked ({err}). Try turning off VPNs or ad blockers, or use another network.', diagDown: 'Can’t reach the game server at {host}. Make sure it’s running, then reload.',
    or: 'or', playNoTv: 'Play without a TV', playNoTvHint: 'Alone or with friends, each on their own phone', inviteFriends: 'Want company? Friends join with this code', share: 'Share', copied: 'Link copied!', shareText: 'Play Mundo Afora with me! Room code: {code}', continue: 'Continue', scores: 'Scores', pauseGame: 'Pause game', resumeGame: 'Resume', soloStart: 'Start!',
  },
  pt: {
    tagline: 'O jogo de geografia para a galera',
    roomCode: 'Código da sala', yourName: 'Seu nome', pickAnimal: 'Escolha seu bicho', language: 'Idioma', level: 'Nível',
    lv1: 'Mirim', lv1d: '3 opções, dicas grandes', lv2: 'Explorador', lv2d: '4 opções', lv3: 'Mestre', lv3d: 'Digita as respostas, mapa difícil',
    play: 'Jogar!', watch: 'Entrar na plateia', noRoom: 'Não achamos essa sala. Confira o código na TV.', needName: 'Escreva seu nome primeiro!', roomFull: 'O jogo está cheio, então você vai para a plateia.',
    youreIn: 'Você entrou!', waiting: 'Esperando todo mundo…', startGame: 'Todos aqui? Começar!', players: 'jogadores', vipHint: 'Você é o VIP: você começa o jogo.', waitVip: '{name} vai começar o jogo.',
    getReady: 'Prepare-se!', spinning: 'Girando o globo…', lookTv: 'Olhe para a TV!',
    lockIn: 'Confirmar', locked: 'Resposta enviada!', waitOthers: 'Esperando os outros…', timeUp: 'Acabou o tempo!',
    typeSearch: 'Digite para buscar…', noMatch: 'Nada encontrado. Tente escrever de outro jeito!',
    orderHint: 'Toque na ordem, do maior para o menor', undo: 'Desfazer', send: 'Enviar',
    pinHint: 'Toque no mapa para cravar seu alfinete', pinMove: 'Arraste o alfinete para ajustar', reset: 'Voltar',
    hopYouAre: 'Você está em', hopGoal: 'Destino', hopPick: 'Pule para um vizinho:', hops: 'pulos', back: 'Voltar', arrived: 'Você chegou!',
    turbulence: 'Turbulência! Segura firme!', turbFor: 'Turbulência para {name}!',
    correct: 'Acertou!', wrong: 'Não foi dessa vez', nearly: 'Quase!', noAnswer: 'Sem resposta', points: 'pontos', theAnswer: 'A resposta', didYouKnow: 'Você sabia?',
    yourAnswer: 'Você respondeu', nobody: 'Ninguém acertou dessa vez!',
    kmAway: 'a {n} km', onTarget: 'Na mosca!', newStamp: 'Carimbo novo!', passport: 'Seu passaporte', youAre: 'Você está em {n}º',
    finalFlight: 'Voo Final!', youFly: 'Você está voando! Acerte o alfinete para vencer!', cheer: 'Torça por eles!', finalWho: '{names} juntou os 6 carimbos!', finalWhoMany: '{names} juntaram os 6 carimbos!',
    finalWon: '{name} acertou e venceu!', finalMissed: 'Errou! O jogo continua…',
    youFinished: 'Você ficou em {n}º', winner: 'Campeão!', playAgain: 'Jogar de novo', thanks: 'Obrigado por jogar!',
    audience: 'Você está na plateia!', audienceHint: 'Responda junto e ajude a escolher as categorias.', voteNext: 'Vote na próxima categoria!', voted: 'Voto registrado!',
    reconnecting: 'Reconectando…', slow: 'Conexão lenta…', gone: 'Você foi removido do jogo.', rejoin: 'Entrar de novo',
    inApp: 'Para funcionar melhor, abra esta página no Safari ou no Chrome.', settings: 'Ajustes', close: 'Fechar', leave: 'Sair do jogo',
    createGame: 'Criar jogo', joinOn: 'Entre pelo celular', goTo: 'Acesse', code: 'Código', scan: 'ou escaneie', waitingPlayers: 'Esperando jogadores…',
    start: 'Começar', pack: 'Pacote', packWorld: 'Mundo', packBrazil: 'Brasil', length: 'Duração', lenShort: 'Curto', lenNormal: 'Normal', lenLong: 'Longo', tvLanguage: 'Idioma da TV',
    audienceN: 'Plateia: {n}', empty: 'Vaga', round: 'Rodada {n} de {m}', answered: '{n} de {m} responderam', bonus: 'Rodada bônus!',
    rulesHot: 'Todo mundo crava um alfinete. Quanto mais perto, mais pontos: pontos em dobro!', rulesHop: 'Pule de vizinho em vizinho! Menos pulos = mais pontos.',
    rulesFinal: 'Acerte o alfinete no alvo para vencer o jogo!', audiencePick: 'A plateia escolheu!', audienceVoting: 'A plateia está votando…', crowd: 'Plateia',
    stampsTitle: 'Passaportes', pause: 'Pausar', resume: 'Continuar', skip: 'Pular', end: 'Encerrar', paused: 'Pausado', fullscreen: 'Tela cheia', sound: 'Som',
    learned: '{n} acertos', newGame: 'Novo jogo', minutes: 'cerca de {n} min',
    vipBadge: 'VIP', startHint: 'Aperte Começar aqui, ou o VIP começa pelo celular.',
    outdatedPage: 'Tem uma versão nova. Toque aqui para atualizar.', outdatedServer: 'O servidor do jogo está desatualizado. Reinicie (npm run dev) ou faça o deploy de novo e recarregue esta página.', creating: 'Criando seu jogo…', serverNoAnswer: 'O servidor não respondeu. Confira sua conexão e tente de novo.',
    diagStatic: 'Este endereço ({host}) tem as páginas do jogo, mas o servidor do jogo não está rodando por trás. No computador: rode “npm run dev” e abra http://localhost:3000. No Render: crie como Web Service (New → Blueprint), não como Static Site.', diagBlocked: 'O servidor do jogo está rodando, mas a conexão ao vivo está sendo bloqueada ({err}). Tente desligar VPN ou bloqueador de anúncios, ou use outra rede.', diagDown: 'Não foi possível falar com o servidor do jogo em {host}. Confira se ele está rodando e recarregue.',
    or: 'ou', playNoTv: 'Jogar sem TV', playNoTvHint: 'Sozinho ou com amigos, cada um no seu celular', inviteFriends: 'Quer companhia? Os amigos entram com este código', share: 'Compartilhar', copied: 'Link copiado!', shareText: 'Bora jogar Mundo Afora comigo! Código da sala: {code}', continue: 'Continuar', scores: 'Placar', pauseGame: 'Pausar o jogo', resumeGame: 'Continuar', soloStart: 'Começar!',
  },
  es: {
    tagline: 'El juego de geografía para fiestas',
    roomCode: 'Código de sala', yourName: 'Tu nombre', pickAnimal: 'Elige tu animal', language: 'Idioma', level: 'Nivel',
    lv1: 'Mirim', lv1d: '3 opciones, pistas grandes', lv2: 'Explorador', lv2d: '4 opciones', lv3: 'Mestre', lv3d: 'Escribe las respuestas, mapa difícil',
    play: '¡Jugar!', watch: 'Unirme al público', noRoom: 'No encontramos esa sala. Revisa el código en la TV.', needName: '¡Escribe tu nombre primero!', roomFull: 'El juego está lleno, así que entras al público.',
    youreIn: '¡Ya estás dentro!', waiting: 'Esperando a todos…', startGame: '¿Están todos? ¡Empezar!', players: 'jugadores', vipHint: 'Eres el VIP: tú empiezas el juego.', waitVip: '{name} empezará el juego.',
    getReady: '¡Prepárate!', spinning: 'Girando el globo…', lookTv: '¡Mira la TV!',
    lockIn: 'Confirmar', locked: '¡Respuesta enviada!', waitOthers: 'Esperando a los demás…', timeUp: '¡Se acabó el tiempo!',
    typeSearch: 'Escribe para buscar…', noMatch: 'Nada encontrado. ¡Prueba a escribirlo de otra forma!',
    orderHint: 'Tócalos en orden, del más grande al más pequeño', undo: 'Deshacer', send: 'Enviar',
    pinHint: 'Toca el mapa para poner tu chincheta', pinMove: 'Arrastra la chincheta para ajustar', reset: 'Volver',
    hopYouAre: 'Estás en', hopGoal: 'Destino', hopPick: 'Salta a un vecino:', hops: 'saltos', back: 'Atrás', arrived: '¡Llegaste!',
    turbulence: '¡Turbulencias! ¡Agárrate fuerte!', turbFor: '¡Turbulencias para {name}!',
    correct: '¡Correcto!', wrong: 'Esta vez no', nearly: '¡Casi!', noAnswer: 'Sin respuesta', points: 'puntos', theAnswer: 'La respuesta', didYouKnow: '¿Sabías que…?',
    yourAnswer: 'Respondiste', nobody: '¡Nadie acertó esta vez!',
    kmAway: 'a {n} km', onTarget: '¡Justo en el blanco!', newStamp: '¡Sello nuevo!', passport: 'Tu pasaporte', youAre: 'Vas {n}.º',
    finalFlight: '¡Vuelo Final!', youFly: '¡Estás volando! ¡Acierta la chincheta para ganar!', cheer: '¡Anímalos!', finalWho: '¡{names} juntó los 6 sellos!', finalWhoMany: '¡{names} juntaron los 6 sellos!',
    finalWon: '¡{name} acertó y gana!', finalMissed: '¡Falló! El juego sigue…',
    youFinished: 'Quedaste {n}.º', winner: '¡Campeón!', playAgain: 'Jugar otra vez', thanks: '¡Gracias por jugar!',
    audience: '¡Estás en el público!', audienceHint: 'Responde también y ayuda a elegir categorías.', voteNext: '¡Vota la próxima categoría!', voted: '¡Voto registrado!',
    reconnecting: 'Reconectando…', slow: 'Conexión lenta…', gone: 'Te quitaron del juego.', rejoin: 'Volver a entrar',
    inApp: 'Para que funcione mejor, abre esta página en Safari o Chrome.', settings: 'Ajustes', close: 'Cerrar', leave: 'Salir del juego',
    createGame: 'Crear juego', joinOn: 'Únete con tu celular', goTo: 'Entra en', code: 'Código', scan: 'o escanea', waitingPlayers: 'Esperando jugadores…',
    start: 'Empezar', pack: 'Paquete', packWorld: 'Mundo', packBrazil: 'Brasil', length: 'Duración', lenShort: 'Corto', lenNormal: 'Normal', lenLong: 'Largo', tvLanguage: 'Idioma de la TV',
    audienceN: 'Público: {n}', empty: 'Libre', round: 'Ronda {n} de {m}', answered: '{n} de {m} respondieron', bonus: '¡Ronda extra!',
    rulesHot: 'Todos ponen una chincheta. Cuanto más cerca, más puntos: ¡puntos dobles!', rulesHop: '¡Salta de vecino en vecino! Menos saltos = más puntos.',
    rulesFinal: '¡Acierta la chincheta en el blanco para ganar el juego!', audiencePick: '¡El público eligió!', audienceVoting: 'El público está votando…', crowd: 'Público',
    stampsTitle: 'Pasaportes', pause: 'Pausa', resume: 'Seguir', skip: 'Saltar', end: 'Terminar', paused: 'En pausa', fullscreen: 'Pantalla completa', sound: 'Sonido',
    learned: '{n} aciertos', newGame: 'Juego nuevo', minutes: 'unos {n} min',
    vipBadge: 'VIP', startHint: 'Pulsa Empezar aquí, o el VIP empieza desde su celular.',
    outdatedPage: 'Hay una versión nueva. Toca aquí para actualizar.', outdatedServer: 'El servidor del juego está desactualizado. Reinícialo (npm run dev) o vuelve a publicarlo y recarga esta página.', creating: 'Creando tu juego…', serverNoAnswer: 'El servidor no respondió. Revisa tu conexión e inténtalo de nuevo.',
    diagStatic: 'Esta dirección ({host}) tiene las páginas del juego, pero el servidor del juego no está funcionando detrás. En tu computadora: ejecuta “npm run dev” y abre http://localhost:3000. En Render: créalo como Web Service (New → Blueprint), no como Static Site.', diagBlocked: 'El servidor del juego funciona, pero la conexión en vivo está bloqueada ({err}). Prueba a desactivar la VPN o el bloqueador de anuncios, o usa otra red.', diagDown: 'No se puede contactar con el servidor del juego en {host}. Comprueba que esté funcionando y recarga.',
    or: 'o', playNoTv: 'Jugar sin TV', playNoTvHint: 'Solo o con amigos, cada uno en su celular', inviteFriends: '¿Quieres compañía? Tus amigos entran con este código', share: 'Compartir', copied: '¡Enlace copiado!', shareText: '¡Juega Mundo Afora conmigo! Código de sala: {code}', continue: 'Continuar', scores: 'Marcador', pauseGame: 'Pausar el juego', resumeGame: 'Seguir', soloStart: '¡Empezar!',
  },
};

export function makeT(getLang) {
  return function t(key, vars) {
    const lang = getLang();
    let s = (S[lang] && S[lang][key]) || S.en[key] || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    return s;
  };
}
export function guessLang() {
  const l = ((navigator.languages && navigator.languages[0]) || navigator.language || 'pt').toLowerCase();
  if (l.indexOf('pt') === 0) return 'pt';
  if (l.indexOf('es') === 0) return 'es';
  if (l.indexOf('en') === 0) return 'en';
  return 'pt';
}
export const AVATARS = ['🦜', '🐆', '🐒', '🐢', '🦥', '🐬', '🦩', '🐸', '🦁', '🐧', '🦊', '🐼', '🐨', '🦒', '🐙', '🦄'];
