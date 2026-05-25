//<> ═══════════════════════════════════════════════════
//! CONSTANTS VARIABLES
//<> ═══════════════════════════════════════════════════
//const WORD_API = 'https://random-word-api.vercel.app/api?words=1';
const WORD_API = 'https://random-word-api.herokuapp.com/word?number=1';
const MAX_ERRORS = 6;
const PARTS = ['hHead', 'hBody', 'hArmL', 'hArmR', 'hLegL', 'hLegR'];
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

//<> ═══════════════════════════════════════════════════
//! FALLBACK WORD LIST (used if API is unreachable)
//<> ═══════════════════════════════════════════════════
const FALLBACK_WORDS = [
    'javascript', 'hangman', 'keyboard', 'gallows', 'mystery',
    'alphabet', 'browser', 'network', 'vintage', 'portfolio',
    'developer', 'function', 'variable', 'interface', 'responsive',
    'animation', 'component', 'frontend', 'creative', 'challenge',
    'elephant', 'umbrella', 'porcupine', 'xylophone', 'labyrinth',
    'spaghetti', 'abstract', 'bulldozer', 'cathedral', 'duplicate'
];

//<> ═══════════════════════════════════════════════════
//! STATE
//<> ═══════════════════════════════════════════════════
let gameState = {
    secretWord: '',
    guessedLetters: new Set(),
    wrongGuesses: 0,
    wins: 0,
    losses: 0,
    active: false,
};

//<> ═══════════════════════════════════════════════════
//! DOM REF
//<> ═══════════════════════════════════════════════════
const wordDisplay = document.getElementById('wordDisplay');
const keyboard = document.getElementById('keyboard');
const statusMsg = document.getElementById('statusMsg');
const errorMsg = document.getElementById('errorMsg');
const newGameBtn = document.getElementById('newGameBtn');
const overlayEl = document.getElementById('overlay');
const overlayEmoji = document.getElementById('overlayEmoji');
const overlayTitle = document.getElementById('overlayTitle');
const overlayWordText = document.getElementById('overlayWordText');
const overlayNewGameBtn = document.getElementById('overlayNewGameBtn');
const errCount = document.getElementById('errCount');
const winsCount = document.getElementById('winsCount');
const lossesCount = document.getElementById('lossesCount');
const hintStrip = document.getElementById('hintStrip');

//<> ═══════════════════════════════════════════════════
//! BUILD KEYBOARD
//<> ═══════════════════════════════════════════════════
function buildKeyboard() {
    keyboard.innerHTML = '';
    ALPHABET.forEach(letter => {
        const btn = document.createElement('button');
        btn.textContent = letter.toUpperCase();
        btn.className = 'keyBtn';
        btn.id = `key-${letter}`;
        btn.setAttribute('aria-label', `Guess letter ${letter.toUpperCase()}`);
        btn.addEventListener('click', () => handleGuess(letter));
        keyboard.appendChild(btn);
    });
}

//<> ═══════════════════════════════════════════════════
//! FETCH WORD API
//<> ═══════════════════════════════════════════════════
async function fetchWord() {
    setStatus('loading');

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const resp = await fetch(WORD_API, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!resp.ok) throw new Error(`API error ${resp.status}`);
        const data = await resp.json();

        // herokuapp returns ["word"], vercel returns ["word"] too — same shape ✓
        const word = Array.isArray(data) ? data[0].toLowerCase().replace(/[^a-z]/g, '') : '';
        if (!word) throw new Error('Empty word');
        return word;
    } catch (err) {
        console.warn('Word API failed, using fallback:', err.message);
        return FALLBACK_WORDS[Math.floor(Math.random() * FALLBACK_WORDS.length)];
    }
}

//<> ═══════════════════════════════════════════════════
//! GAME START
//<> ═══════════════════════════════════════════════════
async function startGame() {
    //! Reset UI state
    newGameBtn.disabled = true;
    overlayEl.classList.remove('visible');
    hideError();
    PARTS.forEach(id => document.getElementById(id).classList.add('hidden'));

    let word;
    try {
        word = await fetchWord();
    } catch {
        return;
    }

    //! Reset game state
    gameState.secretWord = word;
    gameState.guessedLetters = new Set();
    gameState.wrongGuesses = 0;
    gameState.active = true;

    errCount.textContent = '0';
    buildKeyboard();
    renderWord();
    hintStrip.textContent = `${word.length} letter${word.length !== 1 ? 's' : ''}`;
    setStatus('playing');
    newGameBtn.disabled = false;
}

//<> ═══════════════════════════════════════════════════
//! RENDER WORD
//<> ═══════════════════════════════════════════════════
function renderWord() {
    wordDisplay.innerHTML = '';

    gameState.secretWord.split('').forEach(letter => {
        const slot = document.createElement('div');
        slot.className = 'letterSlot';

        const charEl = document.createElement('span');
        charEl.className = 'letterChar';
        charEl.setAttribute('aria-label', gameState.guessedLetters.has(letter) ? letter : 'blank');

        if (gameState.guessedLetters.has(letter)) {
            charEl.textContent = letter.toUpperCase();
            charEl.classList.add('revealed');
        } else if (!gameState.active) {
            charEl.textContent = letter.toUpperCase();
            charEl.classList.add('wrong');
        } else {
            charEl.textContent = '';
        }

        const line = document.createElement('div');
        line.className = 'letterLine';

        slot.appendChild(charEl);
        slot.appendChild(line);
        wordDisplay.appendChild(slot);
    });
}

//<> ═══════════════════════════════════════════════════
//! GUESS HANDLE
//<> ═══════════════════════════════════════════════════
function handleGuess(letter) {
    if (!gameState.active) return;
    if (gameState.guessedLetters.has(letter)) return;

    gameState.guessedLetters.add(letter);

    const btn = document.getElementById(`key-${letter}`);
    btn.disabled = true;

    const isHit = gameState.secretWord.includes(letter);
    btn.classList.add(isHit ? 'hitKey' : 'missedKey');
    btn.setAttribute('aria-pressed', 'true');

    if (!isHit) {
        gameState.wrongGuesses++;
        errCount.textContent = gameState.wrongGuesses;

        // Reveal next gallows part
        const partId = PARTS[gameState.wrongGuesses - 1];
        if (partId) document.getElementById(partId).classList.remove('hidden');
    }

    renderWord();
    checkEndCondition();
}

//<> ═══════════════════════════════════════════════════
//! CHECK END CONDITION
//<> ═══════════════════════════════════════════════════
function checkEndCondition() {
    const word = gameState.secretWord;
    const allRevealed = word.split('').every(l => gameState.guessedLetters.has(l));

    if (allRevealed) {
        gameState.active = false;
        gameState.wins++;
        winsCount.textContent = gameState.wins;
        setStatus('win');
        showOverlay('win');
    } else if (gameState.wrongGuesses >= MAX_ERRORS) {
        gameState.active = false;
        gameState.losses++;
        lossesCount.textContent = gameState.losses;
        renderWord(); // reveal the full word on loss
        setStatus('lose');
        showOverlay('lose');
    }
}

//<> ═══════════════════════════════════════════════════
//! MODAL
//<> ═══════════════════════════════════════════════════
function showOverlay(result) {
    overlayWordText.textContent = gameState.secretWord.toUpperCase();

    if (result === 'win') {
        overlayEmoji.textContent = '🎉';
        overlayTitle.textContent = 'You Saved Them!';
        overlayTitle.className = 'overlayTitle win';
    } else {
        overlayEmoji.textContent = '💀';
        overlayTitle.textContent = 'Game Over';
        overlayTitle.className = 'overlayTitle lose';
    }

    overlayEl.classList.add('visible');
}

//<> ═══════════════════════════════════════════════════
//! STATUS HELPER
//<> ═══════════════════════════════════════════════════
function setStatus(state) {
    statusMsg.className = 'statusMsg';

    if (state === 'loading') {
        statusMsg.innerHTML = `<span class="loadingSpinner"></span> Fetching word…`;
        statusMsg.classList.add('idle');
    } else if (state === 'playing') {
        statusMsg.textContent = 'Guess the word — one letter at a time!';
        statusMsg.classList.add('idle');
    } else if (state === 'win') {
        statusMsg.textContent = '✔ Brilliant! You got it!';
        statusMsg.classList.add('win');
    } else if (state === 'lose') {
        statusMsg.textContent = '✘ Better luck next time…';
        statusMsg.classList.add('lose');
    }
}

//<> ═══════════════════════════════════════════════════
//! ERROR HELPER
//<> ═══════════════════════════════════════════════════
function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.style.display = 'block';
    newGameBtn.disabled = false;
    statusMsg.className = 'statusMsg idle';
    statusMsg.textContent = 'Something went wrong.';
}

function hideError() {
    errorMsg.textContent = '';
    errorMsg.style.display = 'none';
}

//<> ═══════════════════════════════════════════════════
//! PHYSICAL KEYBOARD SUPPORT
//<> ═══════════════════════════════════════════════════
document.addEventListener('keydown', e => {
    const letter = e.key.toLowerCase();
    if (/^[a-z]$/.test(letter) && gameState.active) {
        handleGuess(letter);
    }
    if (e.key === 'Enter' && !gameState.active && !newGameBtn.disabled) {
        startGame();
    }
});

//<> ═══════════════════════════════════════════════════
//! BTNS EVENT
//<> ═══════════════════════════════════════════════════
newGameBtn.addEventListener('click', startGame);
overlayNewGameBtn.addEventListener('click', startGame);

//<> ═══════════════════════════════════════════════════
//! INITIATION
//<> ═══════════════════════════════════════════════════
buildKeyboard();
startGame();
