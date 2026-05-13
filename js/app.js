let deck = [];
let currentZIndex = 10;
let focusedCard = null;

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

        header.classList.add('fade-out'); // Fade header so it doesn't distract

        const q = deck.pop(); // Draw from top
        spawnCard(q, container);
    });

    clearBtn.addEventListener('click', () => {
        container.innerHTML = ''; // Nuke the stage
        header.classList.remove('fade-out');
        focusedCard = null;
        currentZIndex = 10;
    });

    const stage = document.getElementById('stage-canvas');
    stage.addEventListener('mousedown', (e) => {
        if (e.target === stage && focusedCard) {
            tossCard(focusedCard);
            focusedCard = null;
        }
    });
});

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
    
    // Spawn off-screen bottom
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
                    <button class="btn-dismiss">Dismiss</button>
                </div>
                <div class="card-footer">
                    ${displayTags.map(tag => `<span class="system-tag">${tag}</span>`).join('')}
                </div>
            </div>
            <div class="card-back ui-panel-surface">
                <div class="card-content">
                    <h3>The Flip</h3>
                    <p>How does this question disrupt your current perspective?</p>
                </div>
                <div class="flip-btn-container">
                    <button class="btn-flip">Unflip</button>
                    <button class="btn-dismiss">Dismiss</button>
                </div>
            </div>
        </div>
    `;
    
    container.appendChild(cardEl);
    
    // Trigger reflow to ensure the transition from bottom works
    void cardEl.offsetWidth;

    // Attach Physics & focus
    makeDraggable(cardEl);
    attachPhysics(cardEl);
    
    focusCard(cardEl);
}

function tossCard(card) {
    if (!card) return;
    card.classList.remove('focused');
    card.classList.add('tossed');
    card.classList.remove('is-flipped'); // Unflip when tossed
    
    // Assign random position & tilt
    const maxOffsetX = window.innerWidth * 0.4;
    const maxOffsetY = window.innerHeight * 0.35;
    
    // Random position avoiding the exact center
    let randomOffsetX = (Math.random() - 0.5) * maxOffsetX * 2;
    let randomOffsetY = (Math.random() - 0.5) * maxOffsetY * 2;
    
    // Push away from center if too close
    if (Math.abs(randomOffsetX) < 150) randomOffsetX = randomOffsetX > 0 ? 150 : -150;

    const randomRotation = (Math.random() - 0.5) * 40; // -20 to 20 deg
    
    const centerX = window.innerWidth / 2 - (CARD_WIDTH / 2);
    const centerY = window.innerHeight / 2 - (CARD_HEIGHT / 2) - 50;

    card.style.transition = 'left 0.8s cubic-bezier(0.16, 1, 0.3, 1), top 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
    card.style.left = `${centerX + randomOffsetX}px`;
    card.style.top = `${centerY + randomOffsetY}px`;
    
    // Scale down tossed cards to 0.4
    card.style.transform = `rotate(${randomRotation}deg) scale(0.4)`;
    card.dataset.baseRotation = randomRotation;
    card.dataset.scale = 0.4;
    card.style.zIndex = currentZIndex++;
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
    card.style.zIndex = 10000; // Always top
    
    focusedCard = card;
}

function makeDraggable(card) {
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;
    let hasMoved = false;

    card.addEventListener('mousedown', (e) => {
        if(e.target.closest('.btn-flip') || e.target.closest('.btn-dismiss')) return;
        
        isDragging = true;
        hasMoved = false;

        if(card.classList.contains('focused')) {
            return; // Just track the click, don't physically drag
        }

        card.style.zIndex = currentZIndex++; 
        card.style.transition = 'none'; // Disable transition for instant 1:1 drag tracking

        startX = e.clientX;
        startY = e.clientY;
        initialLeft = parseFloat(card.style.left || 0);
        initialTop = parseFloat(card.style.top || 0);

        const baseRot = parseFloat(card.dataset.baseRotation || 0);
        const scale = parseFloat(card.dataset.scale || 0.4);
        card.style.transform = `rotate(${baseRot}deg) scale(${scale + 0.05})`; // Slight lift
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        hasMoved = true;
        
        if(card.classList.contains('focused')) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        card.style.left = `${initialLeft + dx}px`;
        card.style.top = `${initialTop + dy}px`;
    });

    window.addEventListener('mouseup', (e) => {
        if (!isDragging) return;
        isDragging = false;
        
        if(card.classList.contains('focused')) {
            if (!hasMoved) {
                tossCard(card);
                focusedCard = null;
            }
            return;
        }
        
        card.style.transition = 'left 0.4s cubic-bezier(0.16, 1, 0.3, 1), top 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
        
        if (!hasMoved) {
            // It was a click on a tossed card!
            focusCard(card);
        } else {
            // It was a drag, drop it back down
            const baseRot = parseFloat(card.dataset.baseRotation || 0);
            const scale = parseFloat(card.dataset.scale || 0.4);
            card.style.transform = `rotate(${baseRot}deg) scale(${scale})`;
        }
    });
}

function attachPhysics(card) {
    const flipBtns = card.querySelectorAll('.btn-flip');
    flipBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent triggering focus if they click flip
            card.classList.toggle('is-flipped');
        });
    });

    const dismissBtns = card.querySelectorAll('.btn-dismiss');
    dismissBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            
            // Animation for dismissal
            card.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
            card.style.opacity = '0';
            card.style.transform += ' scale(0.5)';
            
            setTimeout(() => {
                if (focusedCard === card) {
                    focusedCard = null;
                }
                card.remove();
            }, 400);
        });
    });

    // Tactile Tilt only applies to the focused card to keep the mess clean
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
