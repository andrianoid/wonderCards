document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('card-container');
    
    // Fetch the beautiful questions
    try {
        const response = await fetch('beautifulquestions.json');
        const questions = await response.json();
        
        // Pick 6 random questions
        const shuffled = questions.sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, 6);
        
        selected.forEach(q => {
            // Determine theme based on tags
            let theme = 'nature'; // default fallback
            const tags = q.tags.map(t => t.toLowerCase());
            
            if (tags.some(t => t.includes('cosmic') || t.includes('star') || t.includes('space') || t.includes('time') || t.includes('universe'))) {
                theme = 'cosmic';
            } else if (tags.some(t => t.includes('sound') || t.includes('sense') || t.includes('synesthesia') || t.includes('color') || t.includes('music'))) {
                theme = 'sensory';
            } else if (tags.some(t => t.includes('nature') || t.includes('tree') || t.includes('water') || t.includes('earth') || t.includes('animal'))) {
                theme = 'nature';
            }
            
            // Limit to 3 tags max to keep the footer clean
            const displayTags = q.tags.slice(0, 3);
            
            const cardHTML = `
                <article class="wonder-card theme-${theme}" data-theme="${theme}">
                    <div class="card-inner">
                        <div class="card-front ui-panel-surface">
                            <div class="card-content">
                                <h2 class="beautiful-question">${q.question}</h2>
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
                        </div>
                    </div>
                </article>
            `;
            
            container.insertAdjacentHTML('beforeend', cardHTML);
        });
        
        // Attach physics to the newly created cards
        attachPhysics();
        
    } catch (error) {
        console.error("Failed to load wonder cards. Ensure you are running a local server to fetch JSON.", error);
        container.innerHTML = `<p style="text-align: center; color: var(--color-ember);">Failed to load questions. (Are you running via a local web server? CORS might block local fetch requests.)</p>`;
    }
});

function attachPhysics() {
    const cards = document.querySelectorAll('.wonder-card');

    cards.forEach(card => {
        // Toggle the 'is-flipped' class on click to execute the "Flip" physics
        card.addEventListener('click', () => {
            card.classList.toggle('is-flipped');
            
            const theme = card.getAttribute('data-theme');
            console.log(`[WIM Protocol] Card Flipped. Theme: ${theme}`);
        });

        // Add subtle mousemove tilt effect (tactile physics)
        card.addEventListener('mousemove', (e) => {
            if(card.classList.contains('is-flipped')) return; // Disable tilt while flipped for stability
            
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left; // x position within the element.
            const y = e.clientY - rect.top;  // y position within the element.
            
            // Calculate rotation (max 10 degrees)
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            const rotateX = ((y - centerY) / centerY) * -10;
            const rotateY = ((x - centerX) / centerX) * 10;

            card.querySelector('.card-inner').style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        });

        // Reset transform on mouse leave
        card.addEventListener('mouseleave', () => {
            if(!card.classList.contains('is-flipped')) {
                card.querySelector('.card-inner').style.transform = `rotateX(0deg) rotateY(0deg)`;
            }
        });
    });
}
