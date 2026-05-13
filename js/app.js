let deck = [];
let currentZIndex = 10;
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
        currentZIndex = 10;
    });
});

function spawnCard(q, container) {
    // Determine theme based on tags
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
    cardEl.style.zIndex = currentZIndex++;
    
    // Spawn position (center with slight organic offset)
    const centerX = window.innerWidth / 2 - (CARD_WIDTH / 2);
    const centerY = window.innerHeight / 2 - (CARD_HEIGHT / 2) - 50; // slightly above center
    const randomOffsetX = (Math.random() - 0.5) * 60;
    const randomOffsetY = (Math.random() - 0.5) * 60;
    const randomRotation = (Math.random() - 0.5) * 15; // -7.5 to 7.5 deg
    
    cardEl.style.left = `${centerX + randomOffsetX}px`;
    cardEl.style.top = `${centerY + randomOffsetY}px`;
    cardEl.style.transform = `rotate(${randomRotation}deg)`; // Initial organic rotation
    // Store base rotation to maintain it during drags/tilts
    cardEl.dataset.baseRotation = randomRotation;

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
    
    // Attach Draggable & Physics
    makeDraggable(cardEl);
    attachPhysics(cardEl);
}

function makeDraggable(card) {
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;

    card.addEventListener('mousedown', (e) => {
        // Don't drag if clicking the flip button
        if(e.target.closest('.btn-flip')) return;

        isDragging = true;
        card.style.zIndex = currentZIndex++; // Bring to front
        card.style.transition = 'none'; // Remove physics transition during drag

        startX = e.clientX;
        startY = e.clientY;
        initialLeft = parseFloat(card.style.left || 0);
        initialTop = parseFloat(card.style.top || 0);

        // Add a slight lift effect
        const baseRot = parseFloat(card.dataset.baseRotation || 0);
        card.style.transform = `rotate(${baseRot}deg) scale(1.05)`;
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        card.style.left = `${initialLeft + dx}px`;
        card.style.top = `${initialTop + dy}px`;
    });

    window.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        
        // Restore transition and drop
        const baseRot = parseFloat(card.dataset.baseRotation || 0);
        card.style.transition = 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
        card.style.transform = `rotate(${baseRot}deg) scale(1)`;
    });
}

function attachPhysics(card) {
    // Flip Logic via explicit button
    const flipBtns = card.querySelectorAll('.btn-flip');
    flipBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            card.classList.toggle('is-flipped');
            const theme = card.getAttribute('data-theme');
            console.log(`[WIM Protocol] Card Flipped. Theme: ${theme}`);
        });
    });

    // Tactile Tilt (only when not dragging or flipped)
    card.addEventListener('mousemove', (e) => {
        if(card.classList.contains('is-flipped')) return; 
        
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
