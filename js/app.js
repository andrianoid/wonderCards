document.addEventListener('DOMContentLoaded', () => {
    // Select all wonder cards on the stage
    const cards = document.querySelectorAll('.wonder-card');

    cards.forEach(card => {
        // Toggle the 'is-flipped' class on click to execute the "Flip" physics
        card.addEventListener('click', () => {
            card.classList.toggle('is-flipped');
            
            // Optional: trigger a subtle sparkle effect or log the interaction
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
});
