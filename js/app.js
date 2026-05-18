let deck = [];
let currentZIndex = 10;
let focusedCard = null;

// Edge Dismiss State
let pendingDismissCard = null;
let dismissDwellTimer = null;
const EDGE_THRESHOLD = 80;

let lampTargetX = window.innerWidth / 2;
let lampCurrentX = window.innerWidth / 2;
let lampVelocityX = 0;
let lampTargetY = -20;
let lampCurrentY = -20;
let lampVelocityY = 0;
let lampCurrentAngle = 0;
let lampAngularVelocity = 0;

const HORIZON_Y = -150;

function getDepthScale(y) {
    // Horizon (HORIZON_Y) = 0.3 scale
    // Bottom of screen (innerHeight) = 1.0 scale
    const ratio = Math.max(0, Math.min(1, (y - HORIZON_Y) / (window.innerHeight - HORIZON_Y)));
    return 0.3 + (ratio * 0.7);
}

const CARD_WIDTH = 320;
const CARD_HEIGHT = 480;

document.addEventListener('DOMContentLoaded', async () => {
    const drawBtn = document.getElementById('draw-btn');
    const clearBtn = document.getElementById('clear-btn');
    const container = document.getElementById('card-container');
    const header = document.getElementById('app-header');

    // Fetch the beautiful questions
    try {
        const savedState = localStorage.getItem('wonderState');
        if (savedState) {
            const state = JSON.parse(savedState);
            deck = state.deck || [];
            currentZIndex = state.currentZIndex || 10;
            
            state.cards.forEach(cData => restoreCard(cData, container));
            
            drawBtn.textContent = "Draw a Question";
            drawBtn.disabled = deck.length === 0;
            updateDeckVisuals();
            
            if (state.cards.length > 0) {
                header.classList.add('fade-out');
            }
        } else {
            const response = await fetch('beautifulquestions.json');
            const questions = await response.json();
            deck = questions.sort(() => 0.5 - Math.random());
            drawBtn.textContent = "Draw a Question";
            drawBtn.disabled = false;
            updateDeckVisuals();
            saveState();
        }
    } catch (error) {
        console.error("Failed to load wonder cards:", error);
        drawBtn.textContent = "Deck Error";
    }

    drawBtn.addEventListener('click', () => {
        if (deck.length === 0 || drawBtn.disabled) return;

        drawBtn.disabled = true;
        header.classList.add('fade-out');

        const q = deck.pop();
        updateDeckVisuals(); // Update stack thickness dynamically
        spawnCard(q, container);
        
        // Wait for the full orchestration (entry + pause + flip) before re-enabling
        setTimeout(() => {
            if(deck.length > 0) drawBtn.disabled = false;
            saveState();
        }, 2200);
    });

    clearBtn.addEventListener('click', async () => {
        container.innerHTML = '';
        header.classList.remove('fade-out');
        focusedCard = null;
        currentZIndex = 10;
        updateWhisper("draw to spark.");
        const voidRes = document.getElementById('void-resonance');
        if (voidRes) voidRes.classList.remove('is-active');
        
        try {
            const response = await fetch('beautifulquestions.json');
            const questions = await response.json();
            deck = questions.sort(() => 0.5 - Math.random());
            drawBtn.disabled = false;
            drawBtn.textContent = "Draw a Question";
            updateDeckVisuals();
            saveState();
        } catch (e) {
            console.error("Failed to reset deck:", e);
        }
    });

    const exportBtn = document.getElementById('export-btn');
    const exportModal = document.getElementById('export-modal');
    const exportCsvBtn = document.getElementById('export-csv-btn');
    const exportMdBtn = document.getElementById('export-md-btn');
    const exportCancelBtn = document.getElementById('export-cancel-btn');

    if (exportBtn && exportModal) {
        exportBtn.addEventListener('click', () => {
            exportModal.showModal();
        });

        exportCancelBtn.addEventListener('click', () => {
            exportModal.close();
        });

        exportCsvBtn.addEventListener('click', () => {
            exportModal.close();
            generateExport('csv');
        });

        exportMdBtn.addEventListener('click', () => {
            exportModal.close();
            generateExport('md');
        });
    }

    const stage = document.getElementById('stage-canvas');

    const originDeck = document.getElementById('origin-deck');
    if (originDeck) {
        originDeck.style.left = `${window.innerWidth * 0.5 - CARD_WIDTH / 2}px`;
        originDeck.style.top = `${window.innerHeight * 0.65 - CARD_HEIGHT / 2}px`;
        originDeck.dataset.rotateX = 60;
        originDeck.dataset.baseRotation = -25;
        originDeck.dataset.scale = 0.55;
        // Initial scale based on its Y position
        const topY = window.innerHeight * 0.65 - CARD_HEIGHT / 2;
        const initialDepth = getDepthScale(topY);
        originDeck.style.transform = `perspective(1000px) rotateX(60deg) rotateZ(-25deg) scale(${0.55 * initialDepth})`;
        makeDraggable(originDeck);
        
        lampTargetX = window.innerWidth * 0.5;
        lampCurrentX = window.innerWidth * 0.5;
        lampTargetY = topY - 200;
        lampCurrentY = topY - 200;

        const savedState = localStorage.getItem('wonderState');
        if (savedState) {
            const state = JSON.parse(savedState);
            if (state.deckPosition) {
                originDeck.style.left = state.deckPosition.left;
                originDeck.style.top = state.deckPosition.top;
                originDeck.dataset.rotateX = state.deckPosition.rotateX;
                originDeck.dataset.baseRotation = state.deckPosition.baseRotation;
                originDeck.dataset.scale = state.deckPosition.scale;
                const dScale = getDepthScale(parseFloat(state.deckPosition.top));
                originDeck.style.transform = `perspective(1000px) rotateX(${state.deckPosition.rotateX}deg) rotateZ(${state.deckPosition.baseRotation}deg) scale(${state.deckPosition.scale * dScale})`;
            }
            if (state.lamp) {
                lampCurrentX = state.lamp.x;
                lampCurrentY = state.lamp.y;
                lampVelocityX = state.lamp.vx;
                lampVelocityY = state.lamp.vy;
                lampCurrentAngle = state.lamp.angle;
                lampAngularVelocity = state.lamp.vAngle;
            }
        }
    }
    stage.addEventListener('mousedown', (e) => {
        // Prevent background click from firing if we click the modal
        if (e.target.closest('dialog')) return;
        if (e.target.closest('.whisper-notepad')) return;

        if (e.target === stage && focusedCard) {
            tossCard(focusedCard, e);
            focusedCard = null;
            saveState();
        }
    });

    const voidRes = document.getElementById('void-resonance');
    document.addEventListener('mousemove', (e) => {
        if (focusedCard) {
            voidRes.style.setProperty('--mouse-x', `${e.clientX}px`);
            voidRes.style.setProperty('--mouse-y', `${e.clientY}px`);
        }
    });
});

function updateDeckVisuals() {
    const originDeck = document.getElementById('origin-deck');
    if(!originDeck) return;
    
    if (deck.length === 0) {
        originDeck.style.opacity = 0;
        originDeck.style.pointerEvents = 'none';
        return;
    }
    
    let shadows = [];
    const count = Math.min(deck.length, 40); // cap visual thickness
    for(let i=1; i<=count; i++) {
        // Cast shadow down and left relative to the 3/4 rotated perspective
        shadows.push(`-${i}px ${i}px 0 rgba(40, 40, 45, 0.9)`);
    }
    
    // Add ambient magical glow under the physical stack
    shadows.push(`-${count + 5}px ${count + 5}px 30px rgba(var(--rgb-ember), 0.3)`);
    
    originDeck.style.boxShadow = shadows.join(', ');
}

function runLampPhysics() {
    const originDeck = document.getElementById('origin-deck');
    const lampRig = document.getElementById('lamp-rig');
    const floorSpotlight = document.getElementById('deck-spotlight');
    const beam = document.getElementById('deck-light-beam');
    
    if (originDeck && lampRig) {
        const deckLeft = parseFloat(originDeck.style.left) || originDeck.offsetLeft;
        const deckTop = parseFloat(originDeck.style.top) || originDeck.offsetTop;
        const deckCenterX = deckLeft + 160; // 320 / 2
        const deckCenterY = deckTop + 240;  // 480 / 2
        
        lampTargetX = deckCenterX;
        lampTargetY = deckCenterY - 250; // The lamp hangs strictly 250px above the deck in 2.5D space
        
        // 1. Sliding Physics
        const springTension = 0.03;
        const friction = 0.82;
        
        const forceX = (lampTargetX - lampCurrentX) * springTension;
        lampVelocityX += forceX;
        lampVelocityX *= friction;
        lampCurrentX += lampVelocityX;
        
        const forceY = (lampTargetY - lampCurrentY) * springTension;
        lampVelocityY += forceY;
        lampVelocityY *= friction;
        lampCurrentY += lampVelocityY;
        
        // 2. Swinging Physics (Momentum from sliding velocity)
        // If sliding right (positive velocity), it tilts left (negative angle)
        const targetAngle = -lampVelocityX * 0.6;
        
        const pendulumTension = 0.08;
        const pendulumFriction = 0.90;
        
        const forceAngle = (targetAngle - lampCurrentAngle) * pendulumTension;
        lampAngularVelocity += forceAngle;
        lampAngularVelocity *= pendulumFriction;
        lampCurrentAngle += lampAngularVelocity;
        
        // 3. Apply Depth Scaling
        const depthScale = getDepthScale(lampCurrentY);
        
        // Apply physics to the lamp rig
        lampRig.style.transform = `translate(calc(${lampCurrentX}px - 50%), ${lampCurrentY}px) rotate(${lampCurrentAngle}deg) scale(${depthScale})`;
        
        if (beam) {
            // The beam's gradient fading matches the distance to the deck surface
            const distanceToFloor = deckCenterY - lampCurrentY;
            beam.style.background = `linear-gradient(to bottom, rgba(255, 255, 255, 0.15) 0%, transparent ${distanceToFloor + 50}px)`;
        }
        
        if (floorSpotlight) {
            // The 3D floor spotlight must physically sweep across the table as the lamp swings
            // It also scales dynamically based on the deck's depth
            const deckDepthScale = getDepthScale(deckCenterY);
            const hitX = lampCurrentX + Math.tan(lampCurrentAngle * Math.PI / 180) * (deckCenterY - lampCurrentY);
            floorSpotlight.style.transform = `translate(-50%, -50%) rotateX(60deg) scale(${deckDepthScale})`;
            floorSpotlight.style.left = `${hitX}px`;
            floorSpotlight.style.top = `${deckCenterY}px`;
        }
    }
    
    requestAnimationFrame(runLampPhysics);
}

// Start physics loop
requestAnimationFrame(runLampPhysics);

function updateWhisper(text) {
    const log = document.getElementById('whisper-log');
    if (!log) return;
    log.classList.add('fade');
    setTimeout(() => {
        log.textContent = text;
        log.classList.remove('fade');
    }, 400);
}

function spawnCard(q, container) {
    let theme = 'nature';
    const tags = q.tags.map(t => t.toLowerCase());

    if (tags.some(t => t.includes('cosmic') || t.includes('star') || t.includes('space') || t.includes('time') || t.includes('universe'))) {
        theme = 'cosmic';
    } else if (tags.some(t => t.includes('sound') || t.includes('sense') || t.includes('synesthesia') || t.includes('color') || t.includes('music'))) {
        theme = 'sensory';
    } else if (tags.some(t => t.includes('nature') || t.includes('tree') || t.includes('water') || t.includes('earth') || t.includes('animal'))) {
        theme = 'nature';
    }

    const displayTags = q.tags.slice(0, 3);
    const tagsHTML = displayTags.map(t => `<span class="system-tag">${t}</span>`).join('');

    const cardEl = document.createElement('article');
    cardEl.className = `wonder-card theme-${theme}`;
    cardEl.setAttribute('data-theme', theme);

    cardEl.qData = q; // Save data for edge dismiss re-insertion

    cardEl.style.left = `${window.innerWidth / 2 - CARD_WIDTH / 2}px`;
    cardEl.style.top = `${window.innerHeight + 100}px`;
    cardEl.style.transform = `rotate(0deg) scale(0.5)`;
    cardEl.dataset.baseRotation = 0;
    cardEl.dataset.scale = 1;

    cardEl.innerHTML = `
        <div class="card-inner">
            <div class="card-front ui-panel-surface">
                <div class="bleed-layer"></div>
                <div class="noise-overlay"></div>
                <svg class="deco-border" viewBox="0 0 320 480" xmlns="http://www.w3.org/2000/svg">
                    <!-- Delicate outer frame -->
                    <rect x="12" y="12" width="296" height="456" fill="none" stroke="currentColor" stroke-width="0.5" opacity="0.3"/>
                    
                    <!-- Inner structural frame -->
                    <path d="
                        M 40,20 L 280,20
                        M 40,460 L 280,460
                        M 20,40 L 20,440
                        M 300,40 L 300,440
                    " fill="none" stroke="currentColor" stroke-width="1" opacity="0.8"/>

                    <!-- Corner step-downs -->
                    <path d="
                        M 20,40 L 30,40 L 30,30 L 40,30 L 40,20
                        M 300,40 L 290,40 L 290,30 L 280,30 L 280,20
                        M 20,440 L 30,440 L 30,450 L 40,450 L 40,460
                        M 300,440 L 290,440 L 290,450 L 280,450 L 280,460
                    " fill="none" stroke="currentColor" stroke-width="1" opacity="0.8"/>

                    <!-- Corner geometric brackets -->
                    <path d="
                        M 50,30 L 50,50 L 30,50
                        M 270,30 L 270,50 L 290,50
                        M 50,450 L 50,430 L 30,430
                        M 270,450 L 270,430 L 290,430
                    " fill="none" stroke="currentColor" stroke-width="0.5" opacity="0.6"/>

                    <!-- Whimsical dot accents -->
                    <circle cx="40" cy="40" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="280" cy="40" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="40" cy="440" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="280" cy="440" r="1.5" fill="currentColor" opacity="0.8"/>

                    <!-- Subtle edge anchors -->
                    <circle cx="160" cy="12" r="2" fill="currentColor" opacity="0.5"/>
                    <circle cx="160" cy="468" r="2" fill="currentColor" opacity="0.5"/>
                    <circle cx="12" cy="240" r="2" fill="currentColor" opacity="0.5"/>
                    <circle cx="308" cy="240" r="2" fill="currentColor" opacity="0.5"/>
                </svg>
                <div class="card-content">
                    <p class="beautiful-question">${q.question}</p>
                </div>
                <div class="card-indexing">
                    ${tagsHTML}
                </div>
            </div>
            <div class="card-back ui-panel-surface">
                <div class="card-back-logo">
                    <img src="assets/logo-mark.png" alt="Wonder Cards Icon">
                </div>
            </div>
            <div class="whisper-notepad-container">
                <textarea class="whisper-notepad" placeholder="whisper a response..." spellcheck="false"></textarea>
            </div>
        </div>
    `;

    // Start with the logo facing us
    cardEl.classList.add('is-flipped');
    container.appendChild(cardEl);
    void cardEl.offsetWidth;

    // Trigger the underlying CSS engine to set final target positions
    focusCard(cardEl);
    cardEl.classList.add('is-hot');

    // Mathematically define the randomized WAAPI entry animation
    const animations = ['tornado', 'feather', 'overshoot'];
    const entryStyle = animations[Math.floor(Math.random() * animations.length)];
    
    const originDeck = document.getElementById('origin-deck');
    const startX = originDeck.offsetLeft;
    const startY = originDeck.offsetTop;
    const deckRotX = parseFloat(originDeck.dataset.rotateX || 60);
    const deckRotZ = parseFloat(originDeck.dataset.baseRotation || -25);
    const deckScale = parseFloat(originDeck.dataset.scale || 0.35);
    
    const targetX = parseFloat(cardEl.style.left);
    const targetY = parseFloat(cardEl.style.top);
    
    let keyframes = [];
    let options = { duration: 800, fill: 'forwards', easing: 'ease-out' };
    
    if (entryStyle === 'tornado') {
        keyframes = [
            { transform: `perspective(1000px) rotateX(${deckRotX}deg) rotateZ(${deckRotZ}deg) scale(${deckScale})`, left: `${startX}px`, top: `${startY}px` },
            { transform: `perspective(1000px) rotateX(0deg) rotateZ(-720deg) scale(1)`, left: `${targetX}px`, top: `${targetY}px` }
        ];
        options.easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
    } else if (entryStyle === 'feather') {
        keyframes = [
            { transform: `perspective(1000px) rotateX(${deckRotX}deg) rotateZ(${deckRotZ}deg) scale(${deckScale})`, left: `${startX}px`, top: `${startY}px`, offset: 0 },
            { transform: `perspective(1000px) rotateX(30deg) rotateZ(-10deg) scale(0.6)`, left: `${startX - 100}px`, top: `${startY + 150}px`, offset: 0.4 },
            { transform: `perspective(1000px) rotateX(15deg) rotateZ(5deg) scale(0.8)`, left: `${startX - 50}px`, top: `${startY + 300}px`, offset: 0.7 },
            { transform: `perspective(1000px) rotateX(0deg) rotateZ(0deg) scale(1)`, left: `${targetX}px`, top: `${targetY}px`, offset: 1 }
        ];
        options.duration = 1200;
        options.easing = 'ease-in-out';
    } else { // overshoot
        keyframes = [
            { transform: `perspective(1000px) rotateX(${deckRotX}deg) rotateZ(${deckRotZ}deg) scale(${deckScale})`, left: `${startX}px`, top: `${startY}px`, offset: 0 },
            { transform: `perspective(1000px) rotateX(0deg) rotateZ(0deg) scale(1.05)`, left: `${targetX}px`, top: `${targetY + 40}px`, offset: 0.7 },
            { transform: `perspective(1000px) rotateX(0deg) rotateZ(0deg) scale(1)`, left: `${targetX}px`, top: `${targetY}px`, offset: 1 }
        ];
        options.duration = 700;
        options.easing = 'cubic-bezier(0.34, 1.56, 0.64, 1)'; 
    }
    
    // Inject dynamic physics over the CSS transitions
    const entryAnim = cardEl.animate(keyframes, options);
    
    entryAnim.onfinish = () => {
        // Disable CSS transition for a clean handoff
        cardEl.style.transition = 'none';
        
        // Ensure final state is locked
        cardEl.style.left = `${targetX}px`;
        cardEl.style.top = `${targetY}px`;
        cardEl.style.transform = `rotate(0deg) scale(1)`;
        
        void cardEl.offsetWidth;
        
        // Restore transition
        cardEl.style.transition = 'left 0.8s cubic-bezier(0.16, 1, 0.3, 1), top 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
        
        entryAnim.cancel(); // Snap to the underlying CSS target state
        cardEl.classList.remove('is-hot');
        
        // Let the card dynamically recoil/sway from its arrival for 1200ms
        const recoilAnim = cardEl.animate([
            { transform: `rotate(0deg) scale(1)`, offset: 0 },
            { transform: `rotate(-4deg) scale(1.03)`, offset: 0.3 },
            { transform: `rotate(2deg) scale(0.98)`, offset: 0.7 },
            { transform: `rotate(0deg) scale(1)`, offset: 1 }
        ], { duration: 1200, easing: 'ease-in-out' });
        
        recoilAnim.onfinish = () => {
            performWhimsicalFlip(cardEl);
        };
    };

    // We enable physics now, but the WAAPI animation visually overrides until it finishes
    makeDraggable(cardEl);
    attachPhysics(cardEl);
    attachNoteListeners(cardEl);
}

function performWhimsicalFlip(card) {
    const inner = card.querySelector('.card-inner');
    const flips = ['heavy', 'magic', 'wobbly'];
    const flipStyle = flips[Math.floor(Math.random() * flips.length)];
    
    let keyframes = [];
    let options = { duration: 800, fill: 'forwards' };
    
    if (flipStyle === 'heavy') {
        keyframes = [
            { transform: 'rotateY(180deg)' },
            { transform: 'rotateY(0deg)' }
        ];
        options.duration = 400;
        options.easing = 'cubic-bezier(0.4, 0, 0.2, 1)';
    } else if (flipStyle === 'magic') {
        keyframes = [
            { transform: 'rotateY(180deg) scale(1)' },
            { transform: 'rotateY(90deg) scale(1.15)' },
            { transform: 'rotateY(0deg) scale(1)' }
        ];
        options.duration = 300;
        options.easing = 'ease-out';
    } else { // wobbly
        keyframes = [
            { transform: 'rotateY(180deg)' },
            { transform: 'rotateY(-20deg)', offset: 0.6 },
            { transform: 'rotateY(10deg)', offset: 0.8 },
            { transform: 'rotateY(0deg)', offset: 1 }
        ];
        options.duration = 450;
        options.easing = 'linear';
    }
    
    // Disable CSS transition temporarily so it doesn't fight WAAPI
    inner.style.transition = 'none';
    
    // Remove the class that has `!important` in CSS, which was blocking WAAPI
    card.classList.remove('is-flipped');
    
    // Force reflow
    void inner.offsetWidth;
    
    const flipAnim = inner.animate(keyframes, options);
    flipAnim.onfinish = () => {
        // Restore CSS engine
        inner.style.transition = '';
        flipAnim.cancel(); // Snap back to standard CSS engine
        saveState();
    };
}

function tossCard(card, targetEvent = null) {
    if (!card) return;
    card.classList.remove('focused');
    card.classList.add('tossed');
    card.classList.remove('is-flipped');

    let targetX, targetY;
    if (targetEvent) {
        // Place near where they clicked
        targetX = targetEvent.clientX - (CARD_WIDTH / 2) + (Math.random() - 0.5) * 40;
        targetY = targetEvent.clientY - (CARD_HEIGHT / 2) + (Math.random() - 0.5) * 40;

        // Keep it roughly on screen, respecting the horizon
        targetX = Math.max(50, Math.min(window.innerWidth - CARD_WIDTH - 50, targetX));
        targetY = Math.max(HORIZON_Y, Math.min(window.innerHeight - CARD_HEIGHT - 50, targetY));
    } else {
        const maxOffsetX = window.innerWidth * 0.4;
        const maxOffsetY = (window.innerHeight - HORIZON_Y) * 0.35;

        let randomOffsetX = (Math.random() - 0.5) * maxOffsetX * 2;
        let randomOffsetY = (Math.random() - 0.5) * maxOffsetY * 2;

        if (Math.abs(randomOffsetX) < 150) randomOffsetX = randomOffsetX > 0 ? 150 : -150;

        const centerX = window.innerWidth / 2 - (CARD_WIDTH / 2);
        const centerY = HORIZON_Y + (window.innerHeight - HORIZON_Y) / 2 - (CARD_HEIGHT / 2) - 50;
        targetX = centerX + randomOffsetX;
        targetY = centerY + randomOffsetY;
        targetY = Math.max(HORIZON_Y, targetY);
    }

    const LOGO_EXCLUSION_MIN_Y = -30;
    const isCenterTarget = Math.abs(targetX + CARD_WIDTH / 2 - window.innerWidth / 2) < 250;
    if (isCenterTarget && targetY < LOGO_EXCLUSION_MIN_Y) {
        targetY = LOGO_EXCLUSION_MIN_Y + (Math.random() * 20);
    }

    const randomRotation = (Math.random() - 0.5) * 40;

    card.style.transition = 'left 0.8s cubic-bezier(0.16, 1, 0.3, 1), top 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
    card.style.left = `${targetX}px`;
    card.style.top = `${targetY}px`;

    const depthScale = getDepthScale(targetY);
    card.style.transform = `perspective(1000px) rotateX(60deg) rotateZ(${randomRotation}deg) scale(${0.55 * depthScale})`;
    card.dataset.rotateX = 60;
    card.dataset.baseRotation = randomRotation;
    card.dataset.scale = 0.55;
    card.style.zIndex = currentZIndex++;

    // Check if stage is empty of focused cards
    if (!focusedCard) {
        updateWhisper("thoughts accumulate.");
        const voidRes = document.getElementById('void-resonance');
        if (voidRes) voidRes.classList.remove('is-active');
    }
}

function focusCard(card) {
    if (focusedCard === card) return;

    if (focusedCard) {
        tossCard(focusedCard);
    }

    card.classList.remove('tossed');
    card.classList.add('focused');

    const centerX = window.innerWidth / 2 - (CARD_WIDTH / 2);
    const centerY = window.innerHeight / 2 - (CARD_HEIGHT / 2) - 50;

    card.style.transition = 'left 0.6s cubic-bezier(0.34, 1.56, 0.64, 1), top 0.6s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)';
    card.style.left = `${centerX}px`;
    card.style.top = `${centerY}px`;
    card.style.transform = `perspective(1000px) rotateX(0deg) rotateZ(0deg) scale(1)`;
    card.dataset.rotateX = 0;
    card.dataset.baseRotation = 0;
    card.dataset.scale = 1;
    card.style.zIndex = 10000;

    focusedCard = card;
    updateWhisper("the void rests the mind.");
    const voidRes = document.getElementById('void-resonance');
    if (voidRes) voidRes.classList.add('is-active');
}

function makeDraggable(card) {
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;
    let hasMoved = false;
    const edgeOverlay = document.getElementById('edge-glow-overlay');

    card.addEventListener('mousedown', (e) => {
        if (e.target.closest('.btn-flip')) return;

        isDragging = true;
        hasMoved = false;

        card.classList.add('is-hot');

        if (card.classList.contains('focused')) {
            return;
        }

        card.style.zIndex = currentZIndex++;
        card.style.transition = 'none';

        startX = e.clientX;
        startY = e.clientY;
        initialLeft = parseFloat(card.style.left || 0);
        initialTop = parseFloat(card.style.top || 0);

        const rotX = parseFloat(card.dataset.rotateX || 0);
        const baseRot = parseFloat(card.dataset.baseRotation || 0);
        const scale = parseFloat(card.dataset.scale || 0.4);
        const currentDepthScale = getDepthScale(initialTop);
        card.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateZ(${baseRot}deg) scale(${(scale * currentDepthScale) + 0.05})`;
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        hasMoved = true;

        if (card.classList.contains('focused')) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        let newX = initialLeft + dx;
        let newY = Math.max(HORIZON_Y, initialTop + dy); // Constrain depth to horizon

        const LOGO_EXCLUSION_MIN_Y = -30;
        const screenCenterX = window.innerWidth / 2;
        const isCenter = Math.abs(newX + CARD_WIDTH / 2 - screenCenterX) < 250;

        if (isCenter && newY < LOGO_EXCLUSION_MIN_Y) {
            const wasBelow = (initialTop >= LOGO_EXCLUSION_MIN_Y);
            if (wasBelow) {
                newY = LOGO_EXCLUSION_MIN_Y;
            } else {
                if (initialLeft + CARD_WIDTH / 2 <= screenCenterX - 250) {
                    newX = screenCenterX - 250 - CARD_WIDTH / 2;
                } else if (initialLeft + CARD_WIDTH / 2 >= screenCenterX + 250) {
                    newX = screenCenterX + 250 - CARD_WIDTH / 2;
                } else {
                    newY = LOGO_EXCLUSION_MIN_Y;
                }
            }
        }
        
        card.style.left = `${newX}px`;
        card.style.top = `${newY}px`;
        
        // Apply 2.5D Depth Scaling dynamically while dragging
        const baseScale = parseFloat(card.dataset.scale) || 1;
        const depthScale = getDepthScale(newY);
        
        let rotX = card.dataset.rotateX || 0;
        let rotZ = card.dataset.baseRotation || 0;
        card.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateZ(${rotZ}deg) scale(${baseScale * depthScale})`;

        // Edge Proximity Detection
        const isNearEdge =
            e.clientX < EDGE_THRESHOLD ||
            e.clientX > window.innerWidth - EDGE_THRESHOLD ||
            e.clientY < EDGE_THRESHOLD ||
            e.clientY > window.innerHeight - EDGE_THRESHOLD;

        // Magnetic Pull Visuals
        const dist = Math.min(e.clientX, window.innerWidth - e.clientX, e.clientY, window.innerHeight - e.clientY);
        let pull = 0;
        if (dist < 250) pull = 1 - (dist / 250);

        const r = Math.round(216 + (255 - 216) * pull);
        const g = Math.round(216 + (92 - 216) * pull);
        const b = Math.round(221 + (31 - 221) * pull);
        const blur = Math.round(20 + 60 * pull);
        const opacity = Math.min(0.6, 0.15 + pull);

        edgeOverlay.style.setProperty('--edge-r', r);
        edgeOverlay.style.setProperty('--edge-g', g);
        edgeOverlay.style.setProperty('--edge-b', b);
        edgeOverlay.style.setProperty('--edge-blur', `${blur}px`);
        edgeOverlay.style.setProperty('--edge-opacity', opacity);

        if (isNearEdge) {
            if (!dismissDwellTimer && pendingDismissCard !== card) {
                updateWhisper("the edges consume.");
                dismissDwellTimer = setTimeout(() => {
                    pendingDismissCard = card;
                    edgeOverlay.classList.add('is-active');
                }, 500);
            }
        } else {
            if (dismissDwellTimer) {
                clearTimeout(dismissDwellTimer);
                dismissDwellTimer = null;
                updateWhisper(focusedCard ? "the void rests the mind." : "thoughts accumulate.");
            }
            if (pendingDismissCard === card) {
                pendingDismissCard = null;
                edgeOverlay.classList.remove('is-active');
                updateWhisper(focusedCard ? "the void rests the mind." : "thoughts accumulate.");
            }
        }
    });

    window.addEventListener('mouseup', (e) => {
        if (!isDragging) return;
        isDragging = false;

        card.classList.remove('is-hot');
        edgeOverlay.style.setProperty('--edge-opacity', 0);

        if (dismissDwellTimer) {
            clearTimeout(dismissDwellTimer);
            dismissDwellTimer = null;
        }

        if (card.classList.contains('focused')) {
            if (!hasMoved) {
                tossCard(card);
                focusedCard = null;
            } else {
                card.style.transition = 'left 0.4s cubic-bezier(0.16, 1, 0.3, 1), top 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
                card.style.transform = `perspective(1000px) rotateX(0deg) rotateZ(0deg) scale(1)`;
            }
            return;
        }

        // Intercept Drop for Edge Dismiss
        if (card.id !== 'origin-deck' && pendingDismissCard === card) {
            edgeOverlay.classList.remove('is-active');
            showDismissModal(card);
            return;
        }

        card.style.transition = 'left 0.4s cubic-bezier(0.16, 1, 0.3, 1), top 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';

        if (!hasMoved && card.id !== 'origin-deck') {
            focusCard(card);
        } else {
            const rotX = parseFloat(card.dataset.rotateX || 0);
            const baseRot = parseFloat(card.dataset.baseRotation || 0);
            const scale = parseFloat(card.dataset.scale || 0.4);
            const currentTop = parseFloat(card.style.top || 0);
            const currentDepthScale = getDepthScale(currentTop);
            card.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateZ(${baseRot}deg) scale(${scale * currentDepthScale})`;
            if(card.id !== 'origin-deck') createPoof(card);
        }
        if (card.id !== 'origin-deck') saveState();
    });
}

function showDismissModal(card) {
    const modal = document.getElementById('dismiss-modal');
    const btnYes = document.getElementById('modal-yes');
    const btnNo = document.getElementById('modal-no');

    modal.showModal();

    // Clear previous event listeners
    const cloneYes = btnYes.cloneNode(true);
    const cloneNo = btnNo.cloneNode(true);
    btnYes.parentNode.replaceChild(cloneYes, btnYes);
    btnNo.parentNode.replaceChild(cloneNo, btnNo);

    cloneYes.addEventListener('click', () => {
        modal.close();
        if (card.qData) {
            // Shuffle back into deck organically (e.g. at a random index)
            const insertIdx = Math.floor(Math.random() * deck.length);
            deck.splice(insertIdx, 0, card.qData);
        }

        card.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        card.style.opacity = '0';
        card.style.transform += ' scale(0.5)';
        setTimeout(() => {
            if (focusedCard === card) focusedCard = null;
            card.remove();
            saveState();
        }, 400);
        pendingDismissCard = null;
    });

    cloneNo.addEventListener('click', () => {
        modal.close();
        // Drop normally
        const baseRot = parseFloat(card.dataset.baseRotation || 0);
        const scale = parseFloat(card.dataset.scale || 0.4);
        card.style.transition = 'left 0.4s cubic-bezier(0.16, 1, 0.3, 1), top 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
        card.style.transform = `rotate(${baseRot}deg) scale(${scale})`;
        pendingDismissCard = null;
    });
}

function attachPhysics(card) {
    const flipBtns = card.querySelectorAll('.btn-flip');
    flipBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            card.classList.toggle('is-flipped');
            saveState();
        });
    });

    card.addEventListener('mousemove', (e) => {
        if (card.classList.contains('is-flipped') || !card.classList.contains('focused')) return;

        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = ((y - centerY) / centerY) * -10;
        const rotateY = ((x - centerX) / centerX) * 10;

        card.querySelector('.card-inner').style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    });

    card.addEventListener('mouseleave', () => {
        if (!card.classList.contains('is-flipped')) {
            card.querySelector('.card-inner').style.transform = `rotateX(0deg) rotateY(0deg)`;
        }
    });
}

function createPoof(card) {
    const rect = card.getBoundingClientRect();
    const colors = {
        'nature': '46, 139, 87',
        'cosmic': '0, 119, 255',
        'sensory': '138, 43, 226'
    };
    const rgb = colors[card.dataset.theme] || '255, 242, 0';

    const numParticles = 6;
    for (let i = 0; i < numParticles; i++) {
        const particle = document.createElement('div');
        particle.className = 'fairy-dust';
        document.body.appendChild(particle);

        // Roughly distribute around the 360 degrees, with random perturbation
        const angle = (Math.PI * 2 * (i / numParticles)) + (Math.random() - 0.5) * 0.8;

        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        // Approximate the edge of the card
        const radiusX = rect.width / 2;
        const radiusY = rect.height / 2;

        // Start just at the edge
        const startX = centerX + Math.cos(angle) * (radiusX * 0.95);
        const startY = centerY + Math.sin(angle) * (radiusY * 0.95);

        const travel = 15 + Math.random() * 25;
        const tx = Math.cos(angle) * travel;
        const ty = Math.sin(angle) * travel;

        particle.style.left = `${startX}px`;
        particle.style.top = `${startY}px`;
        particle.style.background = `rgb(${rgb})`;
        particle.style.boxShadow = `0 0 10px rgba(${rgb}, 0.8)`;

        void particle.offsetWidth;

        particle.style.transform = `translate(${tx}px, ${ty}px) scale(0)`;
        particle.style.opacity = '0';

        setTimeout(() => particle.remove(), 600);
    }
}

function attachNoteListeners(card) {
    const input = card.querySelector('.whisper-notepad');
    if (!input) return;

    input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
        saveState();
    });

    // Set initial height if there's content
    setTimeout(() => {
        if(input.value) {
            input.style.height = 'auto';
            input.style.height = input.scrollHeight + 'px';
        }
    }, 0);

    input.addEventListener('blur', () => {
        saveState();
    });
    
    // Prevent dragging when interacting with text
    input.addEventListener('mousedown', (e) => {
        e.stopPropagation();
    });
}

function saveState() {
    const container = document.getElementById('card-container');
    const cardEls = container.querySelectorAll('.wonder-card');
    const cardsState = [];

    cardEls.forEach(card => {
        const whisperInput = card.querySelector('.whisper-notepad');
        cardsState.push({
            qData: card.qData,
            theme: card.dataset.theme,
            left: card.style.left,
            top: card.style.top,
            rotateX: card.dataset.rotateX,
            baseRotation: card.dataset.baseRotation,
            scale: card.dataset.scale,
            zIndex: card.style.zIndex,
            isFlipped: card.classList.contains('is-flipped'),
            isTossed: card.classList.contains('tossed'),
            isFocused: card.classList.contains('focused'),
            note: whisperInput ? whisperInput.value : ''
        });
    });

    const originDeck = document.getElementById('origin-deck');
    let deckState = null;
    if (originDeck) {
        deckState = {
            left: originDeck.style.left,
            top: originDeck.style.top,
            rotateX: originDeck.dataset.rotateX,
            baseRotation: originDeck.dataset.baseRotation,
            scale: originDeck.dataset.scale
        };
    }

    const state = {
        deck: deck,
        cards: cardsState,
        currentZIndex: currentZIndex,
        deckPosition: deckState,
        lamp: {
            x: lampCurrentX,
            y: lampCurrentY,
            vx: lampVelocityX,
            vy: lampVelocityY,
            angle: lampCurrentAngle,
            vAngle: lampAngularVelocity
        }
    };

    localStorage.setItem('wonderState', JSON.stringify(state));
}

function restoreCard(cData, container) {
    const displayTags = cData.qData.tags.slice(0, 3);
    const tagsHTML = displayTags.map(t => `<span class="system-tag">${t}</span>`).join('');

    const cardEl = document.createElement('article');
    cardEl.className = `wonder-card theme-${cData.theme}`;
    cardEl.setAttribute('data-theme', cData.theme);
    cardEl.qData = cData.qData;

    if (cData.isFlipped) cardEl.classList.add('is-flipped');
    if (cData.isTossed) cardEl.classList.add('tossed');
    if (cData.isFocused) {
        cardEl.classList.add('focused');
        focusedCard = cardEl;
        const voidRes = document.getElementById('void-resonance');
        if (voidRes) voidRes.classList.add('is-active');
    }

    cardEl.style.left = cData.left;
    cardEl.style.top = cData.top;
    cardEl.dataset.rotateX = cData.rotateX || 0;
    cardEl.dataset.baseRotation = cData.baseRotation || 0;
    cardEl.dataset.scale = cData.scale || 1;
    cardEl.style.zIndex = cData.zIndex || 10;
    
    // Apply depth scaling based on loaded position
    const currentTop = parseFloat(cData.top || 0);
    const depthScale = getDepthScale(currentTop);
    cardEl.style.transform = `perspective(1000px) rotateX(${cData.rotateX}deg) rotateZ(${cData.baseRotation}deg) scale(${cData.scale * depthScale})`;

    cardEl.innerHTML = `
        <div class="card-inner">
            <div class="card-front ui-panel-surface">
                <div class="bleed-layer"></div>
                <div class="noise-overlay"></div>
                <svg class="deco-border" viewBox="0 0 320 480" xmlns="http://www.w3.org/2000/svg">
                    <rect x="12" y="12" width="296" height="456" fill="none" stroke="currentColor" stroke-width="0.5" opacity="0.3"/>
                    <path d="M 40,20 L 280,20 M 40,460 L 280,460 M 20,40 L 20,440 M 300,40 L 300,440" fill="none" stroke="currentColor" stroke-width="1" opacity="0.8"/>
                    <path d="M 20,40 L 30,40 L 30,30 L 40,30 L 40,20 M 300,40 L 290,40 L 290,30 L 280,30 L 280,20 M 20,440 L 30,440 L 30,450 L 40,450 L 40,460 M 300,440 L 290,440 L 290,450 L 280,450 L 280,460" fill="none" stroke="currentColor" stroke-width="1" opacity="0.8"/>
                    <path d="M 50,30 L 50,50 L 30,50 M 270,30 L 270,50 L 290,50 M 50,450 L 50,430 L 30,430 M 270,450 L 270,430 L 290,430" fill="none" stroke="currentColor" stroke-width="0.5" opacity="0.6"/>
                    <circle cx="40" cy="40" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="280" cy="40" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="40" cy="440" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="280" cy="440" r="1.5" fill="currentColor" opacity="0.8"/>
                    <circle cx="160" cy="12" r="2" fill="currentColor" opacity="0.5"/>
                    <circle cx="160" cy="468" r="2" fill="currentColor" opacity="0.5"/>
                    <circle cx="12" cy="240" r="2" fill="currentColor" opacity="0.5"/>
                    <circle cx="308" cy="240" r="2" fill="currentColor" opacity="0.5"/>
                </svg>
                <div class="card-content">
                    <p class="beautiful-question">${cData.qData.question}</p>
                </div>
                <div class="card-indexing">
                    ${tagsHTML}
                </div>
            </div>
            <div class="card-back ui-panel-surface">
                <div class="card-back-logo">
                    <img src="assets/logo-mark.png" alt="Wonder Cards Icon">
                </div>
            </div>
            <div class="whisper-notepad-container">
                <textarea class="whisper-notepad" placeholder="whisper a response..." spellcheck="false">${cData.note || ''}</textarea>
            </div>
        </div>
    `;

    container.appendChild(cardEl);
    makeDraggable(cardEl);
    attachPhysics(cardEl);
    attachNoteListeners(cardEl);
}

function generateExport(format) {
    const savedState = localStorage.getItem('wonderState');
    if (!savedState) {
        alert("No saved state found.");
        return;
    }
    
    const state = JSON.parse(savedState);
    const whisperedCards = state.cards.filter(c => c.note && c.note.trim() !== '');
    
    if (whisperedCards.length === 0) {
        alert("You haven't whispered any thoughts yet.");
        return;
    }
    
    let content = '';
    let mimeType = '';
    let filename = '';
    
    const dateStr = new Date().toISOString().split('T')[0];

    if (format === 'csv') {
        mimeType = 'text/csv;charset=utf-8;';
        filename = `wonder_whispers_${dateStr}.csv`;
        // CSV Header
        content += 'Theme,Question,Tags,Whisper\n';
        
        whisperedCards.forEach(c => {
            const theme = `"${c.theme}"`;
            const question = `"${c.qData.question.replace(/"/g, '""')}"`;
            const tags = `"${c.qData.tags.join(', ')}"`;
            const whisper = `"${c.note.replace(/"/g, '""')}"`;
            content += `${theme},${question},${tags},${whisper}\n`;
        });
    } else if (format === 'md') {
        mimeType = 'text/markdown;charset=utf-8;';
        filename = `wonder_whispers_${dateStr}.md`;
        
        content += `# Wonder Cards: Whispers\n*Exported on ${dateStr}*\n\n---\n\n`;
        
        whisperedCards.forEach(c => {
            content += `## ${c.qData.question}\n\n`;
            content += `**Tags:** ${c.qData.tags.map(t => `#${t.replace(/\s+/g, '-')}`).join(' ')}  \n`;
            content += `**Theme:** ${c.theme}\n\n`;
            content += `> ${c.note.replace(/\n/g, '\n> ')}\n\n---\n\n`;
        });
    }
    
    const blob = new Blob([content], { type: mimeType });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}
