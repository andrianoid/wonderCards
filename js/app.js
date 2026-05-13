let deck = [];
let currentZIndex = 10;
let focusedCard = null;

// Edge Dismiss State
let pendingDismissCard = null;
let dismissDwellTimer = null;
const EDGE_THRESHOLD = 80;

const CARD_WIDTH = 320;
const CARD_HEIGHT = 480;

document.addEventListener('DOMContentLoaded', async () => {
    const drawBtn = document.getElementById('draw-btn');
    const clearBtn = document.getElementById('clear-btn');
    const container = document.getElementById('card-container');
    const header = document.getElementById('app-header');
    
    // Fetch the beautiful questions
    try {
        const response = await fetch('beautifulquestions.json');
        const questions = await response.json();
        
        // Shuffle and store in memory
        deck = questions.sort(() => 0.5 - Math.random());
        
        drawBtn.textContent = "Draw a Question";
        drawBtn.disabled = false;
        
    } catch (error) {
        console.error("Failed to load wonder cards:", error);
        drawBtn.textContent = "Deck Error";
    }

    drawBtn.addEventListener('click', () => {
        if (deck.length === 0) {
            drawBtn.textContent = "Deck Empty";
            drawBtn.disabled = true;
            return;
        }

        header.classList.add('fade-out');

        const q = deck.pop(); 
        spawnCard(q, container);
    });

    clearBtn.addEventListener('click', () => {
        container.innerHTML = '';
        header.classList.remove('fade-out');
        focusedCard = null;
        currentZIndex = 10;
        updateWhisper("draw to spark.");
        const voidRes = document.getElementById('void-resonance');
        if(voidRes) voidRes.classList.remove('is-active');
    });

    const stage = document.getElementById('stage-canvas');
    stage.addEventListener('mousedown', (e) => {
        // Prevent background click from firing if we click the modal
        if (e.target.closest('dialog')) return;

        if (e.target === stage && focusedCard) {
            tossCard(focusedCard, e);
            focusedCard = null;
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
                <div class="card-content">
                    <h2 class="beautiful-question">${q.question}</h2>
                </div>
                <div class="flip-btn-container">
                    <button class="btn-flip">Flip</button>
                </div>
                <div class="card-footer">
                    ${displayTags.map(tag => `<span class="system-tag">${tag}</span>`).join('')}
                </div>
            </div>
            <div class="card-back ui-panel-surface">
                <div class="card-back-logo">
                    <img src="assets/logo-mark.png" alt="Wonder Cards Icon">
                </div>
                <div class="card-content">
                    <h3>The Flip</h3>
                    <p>How does this question disrupt your current perspective?</p>
                </div>
                <div class="flip-btn-container">
                    <button class="btn-flip">Unflip</button>
                </div>
            </div>
        </div>
    `;
    
    container.appendChild(cardEl);
    
    void cardEl.offsetWidth;

    cardEl.classList.add('is-hot');
    setTimeout(() => cardEl.classList.remove('is-hot'), 100);

    makeDraggable(cardEl);
    attachPhysics(cardEl);
    
    focusCard(cardEl);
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
        
        // Keep it roughly on screen
        targetX = Math.max(50, Math.min(window.innerWidth - CARD_WIDTH - 50, targetX));
        targetY = Math.max(50, Math.min(window.innerHeight - CARD_HEIGHT - 50, targetY));
    } else {
        const maxOffsetX = window.innerWidth * 0.4;
        const maxOffsetY = window.innerHeight * 0.35;
        
        let randomOffsetX = (Math.random() - 0.5) * maxOffsetX * 2;
        let randomOffsetY = (Math.random() - 0.5) * maxOffsetY * 2;
        
        if (Math.abs(randomOffsetX) < 150) randomOffsetX = randomOffsetX > 0 ? 150 : -150;
        
        const centerX = window.innerWidth / 2 - (CARD_WIDTH / 2);
        const centerY = window.innerHeight / 2 - (CARD_HEIGHT / 2) - 50;
        targetX = centerX + randomOffsetX;
        targetY = centerY + randomOffsetY;
    }

    const randomRotation = (Math.random() - 0.5) * 40; 
    
    card.style.transition = 'left 0.8s cubic-bezier(0.16, 1, 0.3, 1), top 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
    card.style.left = `${targetX}px`;
    card.style.top = `${targetY}px`;
    
    card.style.transform = `rotate(${randomRotation}deg) scale(0.4)`;
    card.dataset.baseRotation = randomRotation;
    card.dataset.scale = 0.4;
    card.style.zIndex = currentZIndex++;
    
    // Check if stage is empty of focused cards
    if (!focusedCard) {
        updateWhisper("thoughts accumulate.");
        const voidRes = document.getElementById('void-resonance');
        if(voidRes) voidRes.classList.remove('is-active');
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
    card.style.transform = `rotate(0deg) scale(1)`;
    card.dataset.baseRotation = 0;
    card.dataset.scale = 1;
    card.style.zIndex = 10000; 
    
    focusedCard = card;
    updateWhisper("the void rests the mind.");
    const voidRes = document.getElementById('void-resonance');
    if(voidRes) voidRes.classList.add('is-active');
}

function makeDraggable(card) {
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;
    let hasMoved = false;
    const edgeOverlay = document.getElementById('edge-glow-overlay');

    card.addEventListener('mousedown', (e) => {
        if(e.target.closest('.btn-flip')) return;
        
        isDragging = true;
        hasMoved = false;

        card.classList.add('is-hot');

        if(card.classList.contains('focused')) {
            return; 
        }

        card.style.zIndex = currentZIndex++; 
        card.style.transition = 'none'; 

        startX = e.clientX;
        startY = e.clientY;
        initialLeft = parseFloat(card.style.left || 0);
        initialTop = parseFloat(card.style.top || 0);

        const baseRot = parseFloat(card.dataset.baseRotation || 0);
        const scale = parseFloat(card.dataset.scale || 0.4);
        card.style.transform = `rotate(${baseRot}deg) scale(${scale + 0.05})`; 
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        hasMoved = true;
        
        if(card.classList.contains('focused')) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        card.style.left = `${initialLeft + dx}px`;
        card.style.top = `${initialTop + dy}px`;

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
        
        if(card.classList.contains('focused')) {
            if (!hasMoved) {
                tossCard(card);
                focusedCard = null;
            }
            return;
        }
        
        // Intercept Drop for Edge Dismiss
        if (pendingDismissCard === card) {
            edgeOverlay.classList.remove('is-active');
            showDismissModal(card);
            return;
        }

        card.style.transition = 'left 0.4s cubic-bezier(0.16, 1, 0.3, 1), top 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
        
        if (!hasMoved) {
            focusCard(card);
        } else {
            const baseRot = parseFloat(card.dataset.baseRotation || 0);
            const scale = parseFloat(card.dataset.scale || 0.4);
            card.style.transform = `rotate(${baseRot}deg) scale(${scale})`;
            createPoof(card);
        }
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
        if(card.qData) {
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
        });
    });

    card.addEventListener('mousemove', (e) => {
        if(card.classList.contains('is-flipped') || !card.classList.contains('focused')) return; 
        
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
        if(!card.classList.contains('is-flipped')) {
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
