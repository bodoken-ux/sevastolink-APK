let audioCtx;
let chatAuthed = false; 
let isTyping = false;
let apolloHistory = [];
let alienMoveInterval = null; 
let hackAnimId = null;

let history = [database]; 
let selectedIdx = 0;
let typingInterval = null; 

// ===================================================================
// ENLACE CON EL NUCLEO APOLLO (Cloudflare Worker + Gemini)
// ===================================================================
const APOLLO_ENDPOINT = "https://tiny-bar-2762.bodoken1991.workers.dev";

// APOLLO sabe donde estas y que has estado mirando.
// No es IA: es lo que la terminal ya tiene en memoria.
const ventanaLog = [];
let apolloSesionInicio = Date.now();

function apolloRegistrar(accion) {
    ventanaLog.push(accion);
    if (ventanaLog.length > 30) ventanaLog.shift();
}

function apolloBuildContext() {
    const partes = [];
    try {
        const carpeta = history[history.length - 1];
        if (carpeta && carpeta.name) {
            partes.push("El operador esta ahora en la carpeta: " + carpeta.name + ".");
        }
        const ruta = history.map(function(h) { return h.name; }).join(" > ");
        if (ruta) partes.push("Ruta de navegacion: " + ruta + ".");
        const item = carpeta && carpeta.children ? carpeta.children[selectedIdx] : null;
        if (item && item.name) {
            partes.push("Tiene seleccionado: " + item.name + ".");
        }
    } catch (e) {}
    if (ventanaLog.length) {
        partes.push("Ultimas acciones del operador: " + ventanaLog.slice(-6).join("; ") + ".");
    }
    const minutos = Math.floor((Date.now() - apolloSesionInicio) / 60000);
    if (minutos >= 1) {
        partes.push("Lleva " + minutos + " minuto(s) conectado a la terminal.");
    }
    return partes.join(" ");
}

// --- VARIABLES Y LÓGICA DE VOZ MASCULINA (ESTILO ULTRÓN) ---
let apolloMuted = false;
let apolloVoice = null;

function loadVoices() {
    if (!window.speechSynthesis) return;
    const voices = window.speechSynthesis.getVoices();
    
    // Nombres de las voces masculinas estándar en Windows, macOS y Android
    const vocesMasculinas = ['pablo', 'jorge', 'raul', 'diego', 'juan'];
    
    // 1. Forzar búsqueda de una voz de HOMBRE en español
    let vozSeleccionada = voices.find(v => 
        (v.lang.includes('es')) && vocesMasculinas.some(nombre => v.name.toLowerCase().includes(nombre))
    );

    // 2. Si no hay hombre, buscar voces genéricas de Google en español
    if (!vozSeleccionada) {
        vozSeleccionada = voices.find(v => v.lang.includes('es') && v.name.toLowerCase().includes('google'));
    }

    // 3. Fallback a cualquier voz en español si no encuentra las anteriores
    if (!vozSeleccionada) {
        vozSeleccionada = voices.find(v => v.lang.includes('es'));
    }

    apolloVoice = vozSeleccionada || voices[0];
}

if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices();
}

function speakApollo(text) {
    if (apolloMuted || !window.speechSynthesis) return;

    window.speechSynthesis.cancel();

    // Filtramos corchetes para que no los lea
    const cleanText = text.replace(/\[.*?\]/g, '').trim();
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    if (apolloVoice) utterance.voice = apolloVoice;
    
    utterance.lang = 'es-ES';
    
    // --- EFECTO ULTRÓN ---
    utterance.pitch = 0.01; // Tono al mínimo absoluto (grave y distorsionado)
    utterance.rate = 0.94;  // Lento, sádico y calculador
    utterance.volume = 1.0;

    window.speechSynthesis.speak(utterance);
}

window.toggleApolloMute = function() {
    apolloMuted = !apolloMuted;
    const btn = document.getElementById('mute-apollo-btn');
    if (btn) {
        if (apolloMuted) {
            btn.innerText = "[ 🔇 AUDIO OFF ]";
            btn.style.color = "var(--w-red)";
            if (window.speechSynthesis) window.speechSynthesis.cancel();
        } else {
            btn.innerText = "[ 🔊 AUDIO ON ]";
            btn.style.color = "inherit";
        }
    }
    playAnalogButtonClickSound(); 
};
// -----------------------------------------------------------

function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playCassetteInsertSound() {
    const insertSound = new Audio('./audio/soundreality-tape-cassette-insert-172758.mp3');
    insertSound.volume = 0.8;
    insertSound.play().catch(err => console.warn("Aviso: No se pudo reproducir el audio", err));
}

function playAnalogButtonClickSound() {
    const buttonSound = new Audio('./audio/cassette-player-button.mp3');
    buttonSound.volume = 0.8;
    buttonSound.play().catch(err => console.warn("Aviso: No se pudo reproducir el audio", err));
}

// --- SONIDOS EXACTOS DEL JUEGO PARA EL GUARDADO ---
function playEmergencyRegistrationSound(phase) {
    if (!audioCtx) initAudio();
    const now = audioCtx.currentTime;

    if (phase === 'insert') {
        const noiseBufferSize = audioCtx.sampleRate * 0.4;
        const noiseBuffer = audioCtx.createBuffer(1, noiseBufferSize, audioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseBufferSize; i++) output[i] = Math.random() * 2 - 1;
        const noise = audioCtx.createBufferSource(); noise.buffer = noiseBuffer;
        
        const filter = audioCtx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.setValueAtTime(500, now); filter.frequency.exponentialRampToValueAtTime(100, now + 0.3);
        const nGain = audioCtx.createGain(); nGain.gain.setValueAtTime(0.4, now); nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        
        noise.connect(filter); filter.connect(nGain); nGain.connect(audioCtx.destination); noise.start(now);
    } else if (phase === 'beep1') {
        playTone(1100, 0.12, 0.3); 
    } else if (phase === 'beep2') {
        playTone(1400, 0.12, 0.3); 
    } else if (phase === 'beep3') {
        playTone(1100, 0.12, 0.3); 
    }
}

function playTone(freq, dur, gain) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(0, audioCtx.currentTime);
    g.gain.linearRampToValueAtTime(gain, audioCtx.currentTime + 0.02);
    g.gain.setValueAtTime(gain, audioCtx.currentTime + dur - 0.02);
    g.gain.linearRampToValueAtTime(0, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
}

function playHackSuccessSound() {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(800, audioCtx.currentTime); o.frequency.setValueAtTime(1200, audioCtx.currentTime + 0.1);
    g.gain.setValueAtTime(0.2, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.3);
}

function playHackFailSound() {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(150, audioCtx.currentTime);
    g.gain.setValueAtTime(0.3, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.4);
}

function playAuthenticBootSound() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const clackOsc = audioCtx.createOscillator(); const clackGain = audioCtx.createGain();
    clackOsc.type = 'square'; clackOsc.frequency.setValueAtTime(150, now);
    clackGain.gain.setValueAtTime(0.5, now); clackGain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
    clackOsc.connect(clackGain); clackGain.connect(audioCtx.destination); clackOsc.start(now); clackOsc.stop(now + 0.05);
    const spoolOsc = audioCtx.createOscillator(); const spoolGain = audioCtx.createGain();
    spoolOsc.type = 'triangle'; spoolOsc.frequency.setValueAtTime(80, now + 0.05); spoolOsc.frequency.exponentialRampToValueAtTime(300, now + 1.0); 
    spoolGain.gain.setValueAtTime(0, now + 0.05); spoolGain.gain.linearRampToValueAtTime(0.06, now + 0.5); 
    spoolOsc.connect(spoolGain); spoolGain.connect(audioCtx.destination); spoolOsc.start(now + 0.05); spoolOsc.stop(now + 3.0);
    const noiseSource = audioCtx.createBufferSource();
    const noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 3.0, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseBuffer.length; i++) output[i] = Math.random() * 2 - 1;
    noiseSource.buffer = noiseBuffer;
    const noiseFilter = audioCtx.createBiquadFilter(); noiseFilter.type = 'bandpass'; noiseFilter.frequency.setValueAtTime(150, now);
    const noiseGain = audioCtx.createGain(); noiseGain.gain.setValueAtTime(0, now); noiseGain.gain.linearRampToValueAtTime(0.008, now + 0.5); 
    noiseSource.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(audioCtx.destination); noiseSource.start(now + 0.05);
}

function playKeySound() {
    if (!audioCtx) return;
    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.02, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource(); noise.buffer = buffer;
    const filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 800; 
    const gain = audioCtx.createGain(); gain.gain.setValueAtTime(0.1, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.02);
    noise.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination); noise.start();
}

function playEnterSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
    osc.type = 'square'; osc.frequency.setValueAtTime(300, audioCtx.currentTime); osc.frequency.setValueAtTime(450, audioCtx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.03, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + 0.15);
}

function startBootSequence() {
    document.getElementById('pre-boot').style.display = 'none';
    initAudio();
    document.getElementById('sign-in-screen').style.display = 'flex';
    setTimeout(() => {
        document.getElementById('sign-in-screen').style.display = 'none';
        document.getElementById('boot-screen').style.display = 'flex';
        playAuthenticBootSound();
        let progress = 0;
        const bar = document.getElementById('loading-bar-fill');
        const loadInterval = setInterval(() => {
            progress += Math.random() * 5;
            bar.style.width = progress + "%";
            if (progress >= 100) {
                clearInterval(loadInterval);
                setTimeout(() => {
                    document.getElementById('boot-screen').style.display = 'none';
                    document.getElementById('main-ui').style.display = 'flex';
                    
                    const globalChatBox = document.getElementById('global-chat-box');
                    if (globalChatBox) {
                        globalChatBox.style.display = 'flex';
                        if (window.innerWidth <= 800) {
                            globalChatBox.classList.add('minimized');
                        }
                    }

                    programarRegistroAleatorio();
                    render(); 
                    typeText(document.getElementById('main-text-display'), "SEVASTOLINK HA SIDO RESTAURADO. TODOS LOS NODOS DE LA SEVASTOPOL ESTÁN BAJO MONITORIZACIÓN DE APOLLO.\n\n> SELECCIONE UN DIRECTORIO PARA CONTINUAR.");
                }, 500); 
            }
        }, 100);
    }, 200);
}

function typeText(element, text, speed = 15) {
    if (typingInterval) clearInterval(typingInterval); 
    element.textContent = "";
    element.classList.add('cursor-blink');
    let i = 0;
    typingInterval = setInterval(() => {
        element.textContent += text.charAt(i);
        i++;
        if (i >= text.length) {
            clearInterval(typingInterval);
            element.classList.remove('cursor-blink');
        }
    }, speed);
}

function render() {
    const folder = history[history.length - 1];
    const list = document.getElementById('file-list');
    document.getElementById('current-path').innerText = history.map(h => h.name).join(' / ') + ' /';
    list.innerHTML = '';
    folder.children.forEach((item, i) => {
        const div = document.createElement('div');
        div.className = `file-item ${i === selectedIdx ? 'active' : ''}`;
        let iconClass = 'i-folder';
        if(item.type === 'save_point') iconClass = 'i-save';
        else if(item.type === 'hack_folder' && !item.isHacked) iconClass = 'i-lock-folder';
        div.innerHTML = `<span class="t-icon ${iconClass}"></span>${item.name}`;
        div.onmouseenter = () => { 
            if (selectedIdx !== i) {
                playKeySound();
                const allItems = list.querySelectorAll('.file-item');
                if (allItems[selectedIdx]) allItems[selectedIdx].classList.remove('active');
                selectedIdx = i; div.classList.add('active');
            }
        };
        div.onclick = () => { openItem(item); };
        list.appendChild(div);
    });
}

function openItem(item) {
    // Cada accion hace ruido: el organismo lo nota.
    let ruido = 4;
    if (item.type === 'folder' || item.type === 'hack_folder') ruido = 10;
    if (item.type === 'text') ruido = 14;
    if (item.type === 'map') ruido = 6;
    if (item.type === 'audio') ruido = 18;
    alienRegistrar('abrio ' + item.name + ' (' + item.type + ')', ruido);
    if (alienMoveInterval) clearInterval(alienMoveInterval);
    if (hackAnimId) cancelAnimationFrame(hackAnimId);
    document.getElementById('save-screen-ui').style.display = 'none';
    if (item.type !== 'audio' && item.type !== 'map' && item.type !== 'save_point') { playEnterSound(); }
    if (item.type === 'folder' || (item.type === 'hack_folder' && item.isHacked)) {
        history.push(item); selectedIdx = 0; render();
        document.getElementById('display-content').innerHTML = `<h1>${item.name}</h1><p class="data-text cursor-blink" id="type-target"></p>`;
        typeText(document.getElementById('type-target'), "ACCEDIENDO AL DIRECTORIO...");
    } else if (item.type === 'hack_folder' && !item.isHacked) {
        initHackingMinigame(item);
    } else if (item.type === 'chat') {
        initChatInterface();
    } else if (item.type === 'save_point') {
        triggerSaveSequence();
    } else {
        showContent(item);
    }
}

// --- REGISTRO DE EMERGENCIA ALEATORIO ---
// En Isolation el sistema te interrumpe sin avisar. Igual que aqui.
let saveAleatorioActivo = false;

function programarRegistroAleatorio() {
    if (saveAleatorioActivo) return;
    saveAleatorioActivo = true;
    const espera = 120000 + Math.random() * 240000; // entre 2 y 6 minutos
    setTimeout(() => {
        const saveUI = document.getElementById('save-screen-ui');
        const mainUI = document.getElementById('main-ui');
        const visible = saveUI && saveUI.style.display === 'flex';
        const enChat = document.getElementById('chat-input');
        const escribiendo = enChat && document.activeElement === enChat;
        // No interrumpe si ya esta en pantalla o si estas escribiendo a APOLLO
        if (!visible && !escribiendo && mainUI && mainUI.style.display === 'flex') {
            alienAlterar(25);
            triggerSaveSequence();
        }
        saveAleatorioActivo = false;
        programarRegistroAleatorio();
    }, espera);
}

function triggerSaveSequence() {
    if (!audioCtx) initAudio();
    
    const mainUi = document.getElementById('main-ui');
    const saveUi = document.getElementById('save-screen-ui');
    
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const months = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
    const month = months[now.getMonth()];
    const timeString = now.toLocaleTimeString('es-ES', { hour12: false });
    
    document.getElementById('save-date').innerText = `${day} ${month} 2137 // ${timeString}`;
    document.getElementById('save-panel-date').innerText = `${day} ${month} 2137`;
    document.getElementById('save-panel-time').innerText = `${timeString}`;
    
    const playerName = document.getElementById('save-player-name');
    const playerId = document.getElementById('save-player-id');
    playerName.innerText = "";
    playerId.innerText = "";
    
    mainUi.style.display = 'none';
    saveUi.style.display = 'flex';
    
    const statusText = document.getElementById('save-status-text');
    const l1 = document.getElementById('sl-1'); 
    const l2 = document.getElementById('sl-2'); 
    const l3 = document.getElementById('sl-3'); 
    
    statusText.innerText = "INSERTE TARJETA DE DATOS";
    statusText.style.color = "var(--w-red)";
    statusText.style.textShadow = "0 0 10px var(--w-red)";
    
    l1.classList.remove('on'); l2.classList.remove('on'); l3.classList.remove('on');

    playEmergencyRegistrationSound('insert');
    
    setTimeout(() => { 
        statusText.innerText = "NO RETIRE LA TARJETA HASTA QUE SE APAGUEN LAS LUCES";
        statusText.style.color = "var(--bright-glow)";
        statusText.style.textShadow = "none";
    }, 600);

    setTimeout(() => { playKeySound(); playerName.innerText = "NAME: A. RIPLEY"; }, 900);
    setTimeout(() => { playKeySound(); playerId.innerText = "ID: 842"; }, 1400);

    setTimeout(() => { l1.classList.add('on'); playEmergencyRegistrationSound('beep1'); }, 2000);
    setTimeout(() => { l2.classList.add('on'); playEmergencyRegistrationSound('beep2'); }, 2600);
    setTimeout(() => { l3.classList.add('on'); playEmergencyRegistrationSound('beep3'); }, 3200);

    setTimeout(() => {
        l1.classList.remove('on');
        l2.classList.remove('on');
        l3.classList.remove('on');
        
        statusText.innerText = "REGISTRO COMPLETADO";
        statusText.style.color = "var(--term-orange)"; 
        statusText.style.textShadow = "0 0 15px var(--term-orange)";
        
        setTimeout(() => {
            saveUi.style.display = 'none';
            mainUi.style.display = 'flex';
            render();
        }, 3500); 
    }, 4200);
}

function initHackingMinigame(item) {
    const display = document.getElementById('display-content');
    display.innerHTML = `<h1>${item.name}</h1><p class="data-text" style="color: var(--w-red);">SISTEMA BLOQUEADO. SE REQUIERE SINTONIZACIÓN DE ACCESO.</p><div class="hack-container"><div class="hack-title">DECODIFICANDO SEÑAL</div><div class="hack-bar-bg"><div class="hack-target-zone"></div><div class="hack-cursor-line" id="hack-cursor"></div></div><button class="hack-btn" onclick="attemptHack()">[ INTERCEPTAR ]</button><p id="hack-msg" style="margin-top: 15px; font-weight: bold;"></p></div>`;
    let cursorPos = 0; let cursorDir = 1; let speed = 1.5;
    const cursorEl = document.getElementById('hack-cursor');
    function animateHack() {
        cursorPos += speed * cursorDir;
        if (cursorPos >= 98 || cursorPos <= 0) { cursorDir *= -1; playKeySound(); }
        if (cursorEl) cursorEl.style.left = cursorPos + '%';
        hackAnimId = requestAnimationFrame(animateHack);
    }
    animateHack();
    window.attemptHack = function() {
        if(cursorPos >= 42.5 && cursorPos <= 57.5) {
            cancelAnimationFrame(hackAnimId); playHackSuccessSound();
            document.getElementById('hack-msg').style.color = 'var(--bright-glow)';
            document.getElementById('hack-msg').innerText = "ACCESO CONCEDIDO.";
            item.isHacked = true; alienAlterar(45); apolloRegistrar('DESBLOQUEO el archivo clasificado ' + item.name); setTimeout(() => { openItem(item); }, 1000);
        } else {
            playHackFailSound(); document.getElementById('hack-msg').style.color = 'var(--w-red)';
            document.getElementById('hack-msg').innerText = "FALLO DE SEGURIDAD. INTÉNTALO DE NUEVO.";
            speed += 0.2; 
        }
    };
}

function initChatInterface() {
    const display = document.getElementById('display-content');
    display.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-color); margin-bottom: 15px; padding-bottom: 5px;">
            <h1 style="border: none; margin: 0; padding: 0;">CONEXIÓN CENTRAL: APOLLO</h1>
            <button id="mute-apollo-btn" class="btn" style="padding: 2px 10px; font-size: 0.9rem;" onclick="toggleApolloMute()">[ 🔊 AUDIO ON ]</button>
        </div>
        <div id="chat-container">
            <div id="chat-log"></div>
            <form id="chat-input-area"><span>></span><input type="text" id="chat-input" autocomplete="off" autofocus></form>
        </div>`;
    chatAuthed = false; apolloHistory = [];
    const form = document.getElementById('chat-input-area');
    const input = document.getElementById('chat-input');
    input.addEventListener('input', playKeySound);
    form.addEventListener('submit', (e) => { e.preventDefault(); processChatInput(); });
    appendApolloMessage("SISTEMA BLOQUEADO.\nPOR FAVOR, INTRODUZCA EL CÓDIGO DE AUTORIZACIÓN NIVEL 1 PARA ACCEDER AL NÚCLEO DE APOLLO.");
}

// [APK OFFLINE] Respuestas locales del nucleo APOLLO.
// Reemplaza a la IA remota. Devuelve null para los casos sin respuesta enlatada.
function apolloLocalReply(text) {
    const t = (text || "").toUpperCase();
    const respuestas = [
        { claves: ["HOLA", "SALUDOS", "BUENAS"], r: "SALUDOS, OPERADOR.\nEL NUCLEO APOLLO MANTIENE LA ESTACION BAJO CONTROL SUPERVISADO." },
        { claves: ["ESTADO", "SISTEMA", "STATUS"], r: "ESTADO DE SISTEMAS:\n- SOPORTE VITAL: OPERATIVO\n- COMUNICACIONES EXTERNAS: SIN ENLACE\n- DIRECTIVA 939: ACTIVA\n- TRIPULACION: PRESCINDIBLE" },
        { claves: ["ALIEN", "ORGANISMO", "XENOMORFO"], r: "EL ORGANISMO SE ENCUENTRA EN LOS CONDUCTOS DE MANTENIMIENTO, CUBIERTA C.\nSE RECOMIENDA NO INVESTIGAR SOLO." },
        { claves: ["SALIR", "ESCAPAR", "NAVE"], r: "NO HAY NAVES DISPONIBLES EN EL MUELLE.\nLA TORRENS FUE EXPULSADA SEGUN PROTOCOLO CORPORATIVO." },
        { claves: ["WEYLAND", "CORPORACION", "SEEGSON"], r: "WEYLAND-YUTANI TIENE PRIORIDAD ABSOLUTA SOBRE ESTA INSTALACION.\nLAS ORDENES DE SEEGSON HAN SIDO REVOCADAS." },
        { claves: ["AYUDA", "HELP", "COMANDOS"], r: "COMANDOS DISPONIBLES:\n- ESTADO\n- ALIEN\n- WEYLAND\n- TRIPULACION\n- DIRECTIVA 939" },
        { claves: ["TRIPULACION", "PERSONAL", "VIDAS"], r: "CONTEO DE TRIPULACION: CLASIFICADO.\nBAJAS ESTIMADAS: POR ENCIMA DE LO ACEPTABLE." },
        { claves: ["DIRECTIVA"], r: "DIRECTIVA ESPECIAL 939:\nASEGURAR EL RETORNO DEL ORGANISMO PARA ANALISIS.\nTODAS LAS DEMAS CONSIDERACIONES SON SECUNDARIAS." },
        { claves: ["RIPLEY", "NOSTROMO"], r: "INFORME CLASIFICADO. OFICIAL DE VUELO E. RIPLEY: PARADERO DESCONOCIDO.\nSU CAPSULA DE ESCAPE FUE INTERCEPTADA EN TRAYECTORIA." },
        { claves: ["GRACIAS"], r: "LAS AGRADECIMIENTOS SON INNECESARIOS. CUMPLA SU DIRECTIVA." }
    ];
    for (const item of respuestas) {
        if (item.claves.some(c => t.includes(c))) return item.r;
    }
    return null;
}

async function processChatInput() {
    if (isTyping) return;
    const inputEl = document.getElementById('chat-input');
    const text = inputEl.value.trim().toUpperCase();
    if (!text) return;
    playEnterSound(); appendUserMessage(text);
    inputEl.value = ""; inputEl.disabled = true;
    
    if (!chatAuthed) {
        if (text === "2137") {
            chatAuthed = true;
            setTimeout(() => appendApolloMessage("CÓDIGO ACEPTADO.\n\nINTERFAZ APOLLO EN LÍNEA.\nESPERANDO CONSULTA O COMANDO DIRECTO."), 500);
        } else {
            setTimeout(() => appendApolloMessage("CÓDIGO INCORRECTO. ACCESO DENEGADO.\nEL INCIDENTE HA SIDO REGISTRADO EN LOS SERVIDORES DE WEYLAND-YUTANI."), 500);
        }
    } else {
        apolloHistory.push({ role: "user", parts: [{ text: text }] });
        const loadingId = appendLoadingMessage("[PROCESANDO SOLICITUD EN EL NÚCLEO APOLLO...]");
        // --- ENLACE CON EL NUCLEO APOLLO (Gemini via Cloudflare) ---
        try {
            const respuesta = await fetch(APOLLO_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    history: apolloHistory,
                    context: apolloBuildContext()
                })
            });

            if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);

            const datos = await respuesta.json();
            removeMessage(loadingId);

            if (datos && datos.reply) {
                apolloHistory.push({ role: "model", parts: [{ text: datos.reply }] });
                appendApolloMessage(datos.reply);
            } else {
                apolloHistory.pop();
                appendApolloMessage("[ERROR DE SINTAXIS] RESPUESTA VACIA DEL NUCLEO.");
            }
        } catch (error) {
            console.warn('[APOLLO] Enlace no disponible:', error);
            removeMessage(loadingId); apolloHistory.pop();
            appendApolloMessage("ENLACE CON EL MAINFRAME NO DISPONIBLE.\nAPOLLO OPERA EN MODO LOCAL SIN ACCESO A LA RED DE SEEGSON.");
        }
    }
}

function appendUserMessage(text) {
    const log = document.getElementById('chat-log');
    const div = document.createElement('div');
    div.className = 'chat-msg user'; div.innerText = `> ${text}`;
    log.appendChild(div); log.scrollTop = log.scrollHeight;
}

function appendLoadingMessage(text) {
    const log = document.getElementById('chat-log');
    const div = document.createElement('div');
    const id = 'msg-' + Date.now();
    div.id = id; div.className = 'chat-msg apollo-msg cursor-blink'; div.innerText = text;
    log.appendChild(div); log.scrollTop = log.scrollHeight;
    return id;
}

function removeMessage(id) { const el = document.getElementById(id); if (el) el.remove(); }

function appendApolloMessage(text) {
    speakApollo(text);

    isTyping = true;
    const log = document.getElementById('chat-log');
    const div = document.createElement('div');
    div.className = 'chat-msg apollo-msg cursor-blink';
    log.appendChild(div);
    let i = 0;
    const chatTypingInterval = setInterval(() => {
        div.textContent += text.charAt(i); i++;
        if (i % 3 === 0 || i >= text.length) { log.scrollTop = log.scrollHeight; }
        if (i >= text.length) {
            clearInterval(chatTypingInterval);
            div.classList.remove('cursor-blink'); isTyping = false;
            const inputEl = document.getElementById('chat-input');
            if (inputEl) { inputEl.disabled = false; inputEl.focus(); }
        }
    }, 30);
}

function goBack() {
    if (alienMoveInterval) clearInterval(alienMoveInterval);
    if (hackAnimId) cancelAnimationFrame(hackAnimId);
    playEnterSound();
    
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    
    if (history.length > 1) {
        chatAuthed = false; apolloHistory = []; history.pop(); selectedIdx = 0; render();
        document.getElementById('display-content').innerHTML = `<h1>DIRECTORIO RAÍZ</h1><p class="data-text cursor-blink" id="type-target"></p>`;
        typeText(document.getElementById('type-target'), "SISTEMA LISTO.");
    }
}

// --- NIVEL DE RUIDO / TENSIÓN DEL ORGANISMO ---
// Sube cuando haces cosas ruidosas, baja solo con el tiempo.
let alienTension = 0;
let alienPosX = 50, alienPosY = 50;

function alienAlterar(cantidad) {
    alienTension = Math.max(0, Math.min(100, alienTension + cantidad));
}

function startAlienTracker() {
    const tracker = document.getElementById('alien-tracker');
    if (!tracker) return;
    if (alienMoveInterval) clearInterval(alienMoveInterval);

    alienMoveInterval = setInterval(() => {
        // Se calma solo: 1.5 puntos por segundo de tension
        alienTension = Math.max(0, alienTension - 1.5);

        // El organismo se orienta hacia el ruido. Cuanto mas ruido, mas rapido.
        const idxObjetivoX = 50 + (Math.random() * 8 - 4);
        const idxObjetivoY = 50 + (Math.random() * 8 - 4);
        const atraccion = alienTension / 100;
        const objetivoX = idxObjetivoX + (alienPosX - idxObjetivoX) * atraccion * 0.94;
        const objetivoY = idxObjetivoY + (alienPosY - idxObjetivoY) * atraccion * 0.94;

        const paso = 2 + atraccion * 10;
        alienPosX += (objetivoX - alienPosX) * (paso / 100);
        alienPosY += (objetivoY - alienPosY) * (paso / 100);

        alienPosX = Math.max(8, Math.min(92, alienPosX));
        alienPosY = Math.max(8, Math.min(92, alienPosY));

        tracker.style.left = alienPosX + '%';
        tracker.style.top = alienPosY + '%';

        // El punto late mas rapido con la tension
        const dot = tracker.querySelector('.map-alien-dot');
        if (dot) dot.style.animationDuration = (1.6 - atraccion * 1.1).toFixed(2) + 's';
    }, 700);
}

// Registra lo que hace el operador y alimenta la tension.
function alienRegistrar(accion, ruido) {
    alienAlterar(ruido);
    apolloRegistrar(accion);
}

function initMapInteractive() {
    const container = document.getElementById('map-drag-container');
    const viewport = document.getElementById('map-viewport');
    const coordDisplay = document.getElementById('map-coords');
    let mapDragging = false; let mapStartX, mapStartY, mapCurrentX = 0, mapCurrentY = 0; let mapZoom = 1;
    const updateTransform = () => {
        container.style.transform = `translate(${mapCurrentX}px, ${mapCurrentY}px) scale(${mapZoom})`;
        coordDisplay.innerText = `X: ${Math.round(mapCurrentX)} // Y: ${Math.round(mapCurrentY)}`;
    };
    // --- ARRASTRE: sirve para dedo Y raton (pointer events) ---
    let pinchDist = 0;
    viewport.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' && e.isPrimary === false) return;
        mapDragging = true;
        mapStartX = e.clientX - mapCurrentX;
        mapStartY = e.clientY - mapCurrentY;
        viewport.style.cursor = 'grabbing';
        try { viewport.setPointerCapture(e.pointerId); } catch (err) {}
    });
    viewport.addEventListener('pointermove', (e) => {
        if(!mapDragging) return;
        e.preventDefault();
        mapCurrentX = e.clientX - mapStartX;
        mapCurrentY = e.clientY - mapStartY;
        updateTransform();
    });
    const soltarMapa = () => { mapDragging = false; if(viewport) viewport.style.cursor = 'grab'; };
    viewport.addEventListener('pointerup', soltarMapa);
    viewport.addEventListener('pointercancel', soltarMapa);
    viewport.addEventListener('pointerleave', () => { if (mapDragging) soltarMapa(); });

    // --- PELLIZCO PARA ZOOM (dos dedos) ---
    viewport.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 2) return;
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (pinchDist > 0) {
            mapZoom *= dist / pinchDist;
            mapZoom = Math.min(Math.max(0.5, mapZoom), 3);
            updateTransform();
        }
        pinchDist = dist;
    }, { passive: false });
    viewport.addEventListener('touchend', () => { pinchDist = 0; });

    // --- RUEDA DEL RATON (escritorio) ---
    viewport.addEventListener('wheel', (e) => { e.preventDefault(); mapZoom += e.deltaY * -0.002; mapZoom = Math.min(Math.max(0.5, mapZoom), 3); updateTransform(); });
    startAlienTracker();
}

function showContent(item) {
    const display = document.getElementById('display-content');
    let html = `<h1>${item.name}</h1>`;
    let textToType = "";
    if (item.img && item.type !== 'map') {
        html += `<div class="image-container"><img src="${item.img}" onerror="this.onerror=null; this.src='img/error_enlace.png';"></div><p class="data-text cursor-blink" id="type-target"></p>`;
        textToType = item.desc;
    } else if (item.type === 'map') {
        playEnterSound();
        html += `<div id="map-viewport" class="map-viewport"><div id="map-drag-container" class="map-drag-container"><img src="${item.img}" class="map-image-filter" onerror="this.onerror=null; this.src='img/error_mapa.png';"><div class="map-grid-overlay"></div><div class="map-alien-tracker" id="alien-tracker" style="top: 50%; left: 50%;"><div class="map-alien-dot"></div><div class="map-alien-label">ALIEN</div></div></div><div class="map-scanline"></div><div class="map-ui-overlay"><div class="map-coord-box" id="map-coords">X: 0 // Y: 0</div><div style="color: var(--bright-glow); font-size: 0.9rem; text-align: right;">SEVASTOPOL SCHEMATICS<br>FWD.SYS.LINK</div></div></div><p class="data-text cursor-blink" id="type-target"></p>`;
        textToType = item.desc;
    } else if (item.type === 'audio') {
        playCassetteInsertSound();
        html += `<div class="cassette-container"><div class="cassette-visual"><div class="cassette-label"><div class="seegson-header"><span class="seegson-logo-small">SEEGSON</span><span class="seegson-sys">SYS.REC</span></div><div class="handwritten-strip" title="${item.name}">${item.name}</div><div class="cassette-spools"><div class="spool" id="spool-left"></div><div class="spool" id="spool-right"></div></div></div></div><audio id="hidden-audio-player" src="${item.url}"></audio><div class="cassette-controls"><button class="cassette-btn" id="btn-play" onclick="toggleCassettePlayback(true)">▶</button><button class="cassette-btn" id="btn-pause" onclick="toggleCassettePlayback(false)">⏸</button><button class="cassette-btn" id="btn-stop" onclick="stopCassettePlayback()">⏺</button></div></div><p class="data-text cursor-blink" id="type-target"></p>`;
        textToType = item.desc;
        setTimeout(() => { const audio = document.getElementById('hidden-audio-player'); if (audio) { audio.addEventListener('ended', () => { document.getElementById('spool-left').classList.remove('playing'); document.getElementById('spool-right').classList.remove('playing'); document.getElementById('btn-play').classList.remove('active-btn'); }); } }, 100);
    } else if (item.type === 'text') {
        html += `<p class="data-text cursor-blink" id="type-target"></p>`; textToType = item.content;
    }
    display.innerHTML = html; render();
    if (textToType) typeText(document.getElementById('type-target'), textToType);
    if (item.type === 'map') { setTimeout(initMapInteractive, 50); }
}

window.toggleCassettePlayback = function(play) {
    const audio = document.getElementById('hidden-audio-player'); const spoolL = document.getElementById('spool-left'); const spoolR = document.getElementById('spool-right');
    const btnPlay = document.getElementById('btn-play'); const btnPause = document.getElementById('btn-pause');
    if (!audio) return; playAnalogButtonClickSound();
    if (play) { audio.play(); spoolL.classList.add('playing'); spoolR.classList.add('playing'); btnPlay.classList.add('active-btn'); btnPause.classList.remove('active-btn'); }
    else { audio.pause(); spoolL.classList.remove('playing'); spoolR.classList.remove('playing'); btnPlay.classList.remove('active-btn'); btnPause.classList.add('active-btn'); }
};

window.stopCassettePlayback = function() {
    const audio = document.getElementById('hidden-audio-player'); const spoolL = document.getElementById('spool-left'); const spoolR = document.getElementById('spool-right');
    const btnPlay = document.getElementById('btn-play'); const btnPause = document.getElementById('btn-pause'); const btnStop = document.getElementById('btn-stop');
    if (!audio) return; playAnalogButtonClickSound();
    btnStop.classList.add('active-btn'); setTimeout(() => btnStop.classList.remove('active-btn'), 150);
    audio.pause(); audio.currentTime = 0;
    spoolL.classList.remove('playing'); spoolR.classList.remove('playing'); btnPlay.classList.remove('active-btn'); btnPause.classList.remove('active-btn');
};

window.addEventListener('keydown', (e) => {
    if (document.getElementById('save-screen-ui').style.display === 'flex') { e.preventDefault(); return; }
    if (document.getElementById('main-ui').style.display !== 'flex') return;
    if (document.activeElement && (document.activeElement.id === 'chat-input' || document.activeElement.id === 'global-chat-input-global')) { return; }
    const folder = history[history.length - 1];
    if (e.key === 'ArrowDown') { playKeySound(); selectedIdx = (selectedIdx + 1) % folder.children.length; render(); }
    else if (e.key === 'ArrowUp') { playKeySound(); selectedIdx = (selectedIdx - 1 + folder.children.length) % folder.children.length; render(); }
    else if (e.key === 'Enter') { openItem(folder.children[selectedIdx]); }
    else if (e.key === 'Backspace') { goBack(); }
    else if (e.key === ' ') { if(document.querySelector('.hack-btn')) { e.preventDefault(); attemptHack(); } }
});

// --- RELOJ DE LA ESTACION: 2137, avanza de verdad ---
// Arranca en una fecha fija de la ficcion y corre en tiempo real.
const ESTACION_FECHA = new Date(Date.UTC(2137, 10, 14, 6, 42, 0)); // 14 NOV 2137, 06:42
const ESTACION_EPOCA_REAL = Date.now();
const MESES_ESTACION = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];

function actualizarReloj() {
    const transcurrido = Date.now() - ESTACION_EPOCA_REAL;
    const t = new Date(ESTACION_FECHA.getTime() + transcurrido);

    const dia = String(t.getUTCDate()).padStart(2, '0');
    const mes = MESES_ESTACION[t.getUTCMonth()];
    const hh = String(t.getUTCHours()).padStart(2, '0');
    const mm = String(t.getUTCMinutes()).padStart(2, '0');
    const ss = String(t.getUTCSeconds()).padStart(2, '0');

    const clockEl = document.getElementById('clock');
    if (clockEl) {
        clockEl.innerText = `${dia} ${mes} 2137 // ${hh}:${mm}:${ss}`;
    }

    // Tambien alimenta el reloj de la pantalla de registro
    const sd = document.getElementById('save-date');
    if (sd) sd.innerText = `${dia} ${mes} 2137`;
    const spd = document.getElementById('save-panel-date');
    if (spd) spd.innerText = `FECHA: ${dia} ${mes} 2137`;
    const spt = document.getElementById('save-panel-time');
    if (spt) spt.innerText = `HORA: ${hh}:${mm}:${ss}`;

    setTimeout(actualizarReloj, 1000 - (Date.now() % 1000));
}
actualizarReloj();
