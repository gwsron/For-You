document.addEventListener('DOMContentLoaded', () => {
    // --- Elements ---
    const card = document.getElementById('messageCard');
    const openBtn = document.getElementById('openBtn');
    const introView = document.getElementById('introView');
    const messageView = document.getElementById('messageView');
    const messageLines = document.querySelectorAll('.message-line:not(.final-line)');
    const heartBtn = document.getElementById('heartBtn');
    const heartIcon = heartBtn.querySelector('.heart-icon');
    const finalLine = document.getElementById('finalLine');
    const canvas = document.getElementById('particles');
    const ctx = canvas.getContext('2d');
    const soundToggle = document.getElementById('soundToggle');
    const soundOnIcon = document.getElementById('soundOn');
    const soundOffIcon = document.getElementById('soundOff');

    // --- State ---
    let isMessageOpen = false;
    let isSoundOn = false;
    let audioCtx = null;
    let droneGainNode = null;
    let droneOscillators = [];
    let mouse = { x: null, y: null };

    // --- Audio System (Web Audio API) ---
    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function toggleSound() {
        initAudio();
        isSoundOn = !isSoundOn;
        if (isSoundOn) {
            soundOnIcon.classList.remove('hidden');
            soundOffIcon.classList.add('hidden');
            startDrone();
        } else {
            soundOnIcon.classList.add('hidden');
            soundOffIcon.classList.remove('hidden');
            stopDrone();
        }
    }

    function startDrone() {
        if (droneGainNode) return; // Already playing

        droneGainNode = audioCtx.createGain();
        droneGainNode.connect(audioCtx.destination);
        droneGainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        droneGainNode.gain.linearRampToValueAtTime(0.05, audioCtx.currentTime + 3); // Very soft

        const freqs = [65.41, 98.00]; // C2, G2
        freqs.forEach(freq => {
            const osc = audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(droneGainNode);
            osc.start();
            droneOscillators.push(osc);
        });

        // Add a subtle LFO for breathing effect
        const lfo = audioCtx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.1; // 10s cycle
        const lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 0.02;
        lfo.connect(lfoGain);
        lfoGain.connect(droneGainNode.gain);
        lfo.start();
        droneOscillators.push(lfo);
    }

    function stopDrone() {
        if (!droneGainNode) return;
        droneGainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 1);
        setTimeout(() => {
            droneOscillators.forEach(osc => osc.stop());
            droneOscillators = [];
            droneGainNode.disconnect();
            droneGainNode = null;
        }, 1100);
    }

    function playHeartbeat() {
        if (!isSoundOn || !audioCtx) return;

        const time = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(40, time); // Low thump
        osc.frequency.exponentialRampToValueAtTime(20, time + 0.1);

        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.8, time + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);

        // Second beat
        osc.frequency.setValueAtTime(40, time + 0.3);
        osc.frequency.exponentialRampToValueAtTime(20, time + 0.4);

        gain.gain.setValueAtTime(0, time + 0.3);
        gain.gain.linearRampToValueAtTime(0.6, time + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.6);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.7);
    }

    soundToggle.addEventListener('click', toggleSound);

    // --- Interactive Physics & Parallax ---
    window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;

        // 3D Parallax Tilt for Card
        const xPos = (e.clientX / window.innerWidth - 0.5) * 2;
        const yPos = (e.clientY / window.innerHeight - 0.5) * 2;

        gsap.to(card, {
            rotationY: xPos * 10,
            rotationX: -yPos * 10,
            transformPerspective: 1200,
            ease: "power2.out",
            duration: 1
        });

        // Magnetic Button Effect for Orb
        if (!isMessageOpen) {
            const orbRect = openBtn.getBoundingClientRect();
            const orbCenterX = orbRect.left + orbRect.width / 2;
            const orbCenterY = orbRect.top + orbRect.height / 2;
            const distX = e.clientX - orbCenterX;
            const distY = e.clientY - orbCenterY;
            const dist = Math.sqrt(distX * distX + distY * distY);

            if (dist < 100) { // Magnet radius
                gsap.to(openBtn, {
                    x: distX * 0.3,
                    y: distY * 0.3,
                    duration: 0.4,
                    ease: "power2.out"
                });
            } else {
                gsap.to(openBtn, {
                    x: 0,
                    y: 0,
                    duration: 0.6,
                    ease: "elastic.out(1, 0.3)"
                });
            }
        }
    });

    // --- Advanced Animations (GSAP) ---
    openBtn.addEventListener('click', () => {
        if (isMessageOpen) return;
        isMessageOpen = true;

        if (isSoundOn) initAudio(); // Ensure audio context is ready on first click if sound is on

        // Reset orb magnetic position
        gsap.to(openBtn, { x: 0, y: 0, duration: 0.3 });

        // Fade out intro
        gsap.to(introView, {
            opacity: 0,
            scale: 0.9,
            duration: 0.8,
            ease: "power2.inOut",
            onComplete: () => {
                introView.style.display = 'none';
                messageView.style.visibility = 'visible';
                messageView.style.pointerEvents = 'auto';

                // GSAP Blur Reveal for Message Lines
                gsap.to(messageView, { opacity: 1, duration: 0.5 });

                // Set initial state for text
                gsap.set(messageLines, { y: 20 });
                gsap.set(heartBtn, { opacity: 0, scale: 0.8 });
                gsap.set(finalLine, { opacity: 0, y: 15, filter: "blur(5px)" });

                // Animate text lines with a stagger and blur reveal
                gsap.to(messageLines, {
                    opacity: 1,
                    y: 0,
                    filter: "blur(0px)",
                    duration: 2,
                    stagger: 2, // 2 seconds between each line
                    ease: "power2.out"
                });

                // Show heart after lines
                gsap.to(heartBtn, {
                    opacity: 1,
                    scale: 1,
                    duration: 1,
                    delay: 7, // After all lines
                    ease: "back.out(1.5)"
                });
            }
        });
    });

    heartBtn.addEventListener('click', () => {
        if (!heartBtn.classList.contains('clicked')) {
            heartBtn.classList.add('clicked');
            heartIcon.classList.add('heart-pulse-anim');

            playHeartbeat();

            // Reveal final line with blur fade
            gsap.to(finalLine, {
                opacity: 1,
                y: 0,
                filter: "blur(0px)",
                duration: 1.5,
                delay: 0.5,
                ease: "power2.out"
            });
        }
    });

    // --- Particle System with Interactive Physics ---
    let particlesArray = [];

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        initParticles();
    }

    window.addEventListener('resize', resizeCanvas);

    class Particle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.size = Math.random() * 1.5 + 0.5;
            this.baseX = this.x;
            this.baseY = this.y;
            this.density = (Math.random() * 30) + 1;
            this.speedY = Math.random() * -0.3 - 0.1;
            this.opacity = Math.random() * 0.4 + 0.1;
        }

        update() {
            // Normal float
            this.y += this.speedY;

            // Reset
            if (this.y < 0) {
                this.y = canvas.height;
                this.x = Math.random() * canvas.width;
                this.baseX = this.x;
            }

            // Interactive Physics: Repel from mouse
            if (mouse.x != null && mouse.y != null) {
                let dx = mouse.x - this.x;
                let dy = mouse.y - this.y;
                let distance = Math.sqrt(dx * dx + dy * dy);
                let forceDirectionX = dx / distance;
                let forceDirectionY = dy / distance;
                let maxDistance = 150;
                let force = (maxDistance - distance) / maxDistance;
                let directionX = forceDirectionX * force * this.density;
                let directionY = forceDirectionY * force * this.density;

                if (distance < maxDistance) {
                    this.x -= directionX;
                    this.y -= directionY;
                }
            }
        }

        draw() {
            ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function initParticles() {
        particlesArray = [];
        const numberOfParticles = Math.min(window.innerWidth / 12, 120);
        for (let i = 0; i < numberOfParticles; i++) {
            particlesArray.push(new Particle());
        }
    }

    function animateParticles() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = 0; i < particlesArray.length; i++) {
            particlesArray[i].update();
            particlesArray[i].draw();

            // Connect particles with lines
            for (let j = i; j < particlesArray.length; j++) {
                let dx = particlesArray[i].x - particlesArray[j].x;
                let dy = particlesArray[i].y - particlesArray[j].y;
                let distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < 70) {
                    ctx.beginPath();
                    ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 - distance / 700})`;
                    ctx.lineWidth = 0.5;
                    ctx.moveTo(particlesArray[i].x, particlesArray[i].y);
                    ctx.lineTo(particlesArray[j].x, particlesArray[j].y);
                    ctx.stroke();
                }
            }
        }

        requestAnimationFrame(animateParticles);
    }

    // Start
    resizeCanvas();
    animateParticles();
});
