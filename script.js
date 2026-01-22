/**
 * PHASE 1 - AI PORTAL
 * High-Quality Theatrical Landing Page
 * 
 * Features:
 * - Reverse ripple effect (contracting from edges to center)
 * - Penny-colored pebble emergence with spark effects
 * - Theatrical voice prompt "Ask your question"
 * - Forward ripple animation when submitting questions
 * - Full AI integration
 */

document.addEventListener('DOMContentLoaded', () => {
    // ============================================
    // DOM ELEMENTS
    // ============================================
    const authContainer = document.getElementById('auth-container');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const showRegisterLink = document.getElementById('show-register');
    const showLoginLink = document.getElementById('show-login');
    const loginButton = document.getElementById('login-button');
    const registerButton = document.getElementById('register-button');
    const logoutButton = document.getElementById('logout-button');
    const userInfo = document.getElementById('user-info');
    const userEmailSpan = document.getElementById('user-email');
    
    const qaContainer = document.getElementById('qa-container');
    const questionInput = document.getElementById('question-input');
    const submitButton = document.getElementById('submit-button');
    const responseContainer = document.getElementById('response-container');
    const responseText = document.getElementById('response-text');
    
    const mainCanvas = document.getElementById('main-canvas');
    const forwardRippleCanvas = document.getElementById('forward-ripple-canvas');
    const sparkContainer = document.getElementById('spark-container');
    
    const subscriptionModal = document.getElementById('subscription-modal');
    const subscribeButton = document.getElementById('subscribe-button');
    const closeModalButton = document.getElementById('close-modal-button');
    
    const voicePrompt = document.getElementById('voice-prompt');

    // ============================================
    // STATE MANAGEMENT
    // ============================================
    let currentUser = null;
    let theatricalIntroPlayed = false;

    // ============================================
    // THREE.JS SETUP FOR REVERSE RIPPLE & PEBBLE
    // ============================================
    let scene, camera, renderer, pebble, clock;
    let reverseRippleMaterial, reverseRippleMesh;
    let animationFrameId;

    // Vertex shader for the reverse ripple
    const reverseRippleVertexShader = `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `;

    // Fragment shader for HIGH-QUALITY reverse ripple effect
    const reverseRippleFragmentShader = `
        uniform float u_time;
        uniform float u_intensity;
        uniform vec2 u_resolution;
        uniform float u_phase; // 0 = reverse ripple, 1 = stable, 2 = forward ripple
        varying vec2 vUv;
        
        void main() {
            vec2 center = vec2(0.5, 0.5);
            vec2 uv = vUv;
            
            float dist = distance(uv, center);
            
            // Copper/penny colors
            vec3 pennyDark = vec3(0.545, 0.353, 0.169);
            vec3 pennyColor = vec3(0.722, 0.451, 0.2);
            vec3 pennyLight = vec3(0.804, 0.522, 0.247);
            vec3 copperShine = vec3(0.855, 0.647, 0.427);
            
            float ripple = 0.0;
            float alpha = 0.0;
            
            if (u_phase < 1.0) {
                // REVERSE RIPPLE - contracting from edges to center
                float maxRadius = 1.5;
                float currentRadius = maxRadius - (u_time * 0.4);
                
                // Multiple concentric reverse ripples
                for (float i = 0.0; i < 5.0; i++) {
                    float rippleRadius = currentRadius - (i * 0.15);
                    float rippleWidth = 0.08 - (i * 0.01);
                    float wave = smoothstep(rippleRadius - rippleWidth, rippleRadius, dist) - 
                                 smoothstep(rippleRadius, rippleRadius + rippleWidth, dist);
                    ripple += wave * (1.0 - i * 0.15);
                }
                
                // Inner glow building up
                float innerGlow = smoothstep(0.3, 0.0, dist) * u_time * 0.3;
                ripple += innerGlow;
                
                alpha = ripple * u_intensity;
            } else if (u_phase >= 2.0) {
                // FORWARD RIPPLE - expanding from center to edges
                float expandTime = u_time - 2.0;
                float currentRadius = expandTime * 0.8;
                
                for (float i = 0.0; i < 4.0; i++) {
                    float rippleRadius = currentRadius - (i * 0.1);
                    float rippleWidth = 0.06;
                    float wave = smoothstep(rippleRadius - rippleWidth, rippleRadius, dist) - 
                                 smoothstep(rippleRadius, rippleRadius + rippleWidth, dist);
                    ripple += wave * (1.0 - i * 0.2);
                }
                
                alpha = ripple * u_intensity * (1.0 - expandTime * 0.3);
            }
            
            // Color mixing based on distance
            vec3 color = mix(copperShine, pennyColor, dist * 2.0);
            color = mix(color, pennyDark, dist * 1.5);
            
            // Add shimmer effect
            float shimmer = sin(dist * 30.0 - u_time * 5.0) * 0.1 + 0.9;
            color *= shimmer;
            
            // Glow effect
            float glow = exp(-dist * 3.0) * 0.5 * u_intensity;
            color += vec3(glow) * pennyLight;
            
            gl_FragColor = vec4(color, alpha * 0.9);
        }
    `;

    // Initialize Three.js scene
    const initThreeJS = () => {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        camera.position.z = 5;

        renderer = new THREE.WebGLRenderer({ 
            canvas: mainCanvas, 
            antialias: true, 
            alpha: true 
        });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0x000000, 1);

        // Create reverse ripple plane
        const rippleGeometry = new THREE.PlaneGeometry(12, 12, 1, 1);
        reverseRippleMaterial = new THREE.ShaderMaterial({
            uniforms: {
                u_time: { value: 0.0 },
                u_intensity: { value: 1.0 },
                u_resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                u_phase: { value: 0.0 }
            },
            vertexShader: reverseRippleVertexShader,
            fragmentShader: reverseRippleFragmentShader,
            transparent: true,
            depthWrite: false
        });
        reverseRippleMesh = new THREE.Mesh(rippleGeometry, reverseRippleMaterial);
        reverseRippleMesh.position.z = -2;
        scene.add(reverseRippleMesh);

        // Create penny-colored pebble
        const pebbleGeometry = new THREE.SphereGeometry(0.6, 64, 64);
        const pebbleMaterial = new THREE.MeshStandardMaterial({
            color: 0xb87333, // Penny copper color
            roughness: 0.4,
            metalness: 0.7,
            envMapIntensity: 1.0
        });
        pebble = new THREE.Mesh(pebbleGeometry, pebbleMaterial);
        pebble.scale.set(0, 0, 0); // Start invisible
        pebble.position.z = -2;
        scene.add(pebble);

        // Lighting setup for metallic pebble
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        scene.add(ambientLight);

        const mainLight = new THREE.DirectionalLight(0xffffff, 1.2);
        mainLight.position.set(2, 3, 5);
        scene.add(mainLight);

        const warmLight = new THREE.PointLight(0xffd700, 0.8, 10);
        warmLight.position.set(-2, 2, 3);
        scene.add(warmLight);

        const backLight = new THREE.PointLight(0xb87333, 0.6, 10);
        backLight.position.set(0, -2, -3);
        scene.add(backLight);

        // Handle window resize
        window.addEventListener('resize', onWindowResize);

        clock = new THREE.Clock();
    };

    const onWindowResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        reverseRippleMaterial.uniforms.u_resolution.value.set(window.innerWidth, window.innerHeight);
    };

    // ============================================
    // SPARK EFFECT GENERATOR
    // ============================================
    const createSparks = (count = 30) => {
        sparkContainer.innerHTML = '';
        
        for (let i = 0; i < count; i++) {
            const spark = document.createElement('div');
            spark.className = 'spark';
            
            // Random direction
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const distance = 80 + Math.random() * 120;
            const tx = Math.cos(angle) * distance;
            const ty = Math.sin(angle) * distance;
            
            spark.style.setProperty('--tx', `${tx}px`);
            spark.style.setProperty('--ty', `${ty}px`);
            spark.style.left = '50%';
            spark.style.top = '50%';
            spark.style.animationDuration = `${0.6 + Math.random() * 0.6}s`;
            spark.style.animationDelay = `${Math.random() * 0.3}s`;
            
            // Random size
            const size = 2 + Math.random() * 4;
            spark.style.width = `${size}px`;
            spark.style.height = `${size}px`;
            
            sparkContainer.appendChild(spark);
        }
        
        // Clean up sparks after animation
        setTimeout(() => {
            sparkContainer.innerHTML = '';
        }, 2000);
    };

    // ============================================
    // THEATRICAL INTRO ANIMATION
    // ============================================
    const startTheatricalIntro = () => {
        if (theatricalIntroPlayed) {
            showQAContainer();
            return;
        }

        theatricalIntroPlayed = true;
        mainCanvas.style.display = 'block';
        mainCanvas.style.opacity = '1';

        initThreeJS();

        let phase = 0; // 0: reverse ripple, 1: pebble emergence, 2: spark & voice, 3: transition
        const totalDuration = 6; // seconds
        let startTime = null;

        const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const elapsed = (timestamp - startTime) / 1000;

            // Update shader time
            reverseRippleMaterial.uniforms.u_time.value = elapsed;

            if (elapsed < 2.5) {
                // Phase 0: Reverse ripple contracting
                reverseRippleMaterial.uniforms.u_phase.value = 0;
                reverseRippleMaterial.uniforms.u_intensity.value = Math.min(elapsed * 0.5, 1.0);
                
            } else if (elapsed < 4) {
                // Phase 1: Pebble emerging from center
                const emergenceProgress = (elapsed - 2.5) / 1.5;
                const easeOut = 1 - Math.pow(1 - emergenceProgress, 3);
                
                pebble.scale.setScalar(easeOut * 0.8);
                pebble.position.z = -2 + easeOut * 3.5;
                pebble.rotation.y = elapsed * 0.5;
                pebble.rotation.x = Math.sin(elapsed * 2) * 0.1;
                
                // Fade out ripple
                reverseRippleMaterial.uniforms.u_intensity.value = 1 - emergenceProgress * 0.7;
                
                // Create sparks when pebble is halfway emerged
                if (emergenceProgress > 0.5 && phase < 1) {
                    phase = 1;
                    createSparks(40);
                }
                
            } else if (elapsed < 5.5) {
                // Phase 2: Pebble stable, voice prompt
                pebble.position.z = 1.5;
                pebble.scale.setScalar(0.8);
                pebble.rotation.y += 0.01;
                
                // Gentle floating animation
                pebble.position.y = Math.sin(elapsed * 2) * 0.1;
                
                if (phase < 2) {
                    phase = 2;
                    // Play voice prompt with fallback
                    playVoicePrompt();
                }
                
            } else if (elapsed < totalDuration) {
                // Phase 3: Transition to Q&A
                const fadeProgress = (elapsed - 5.5) / 0.5;
                mainCanvas.style.opacity = String(1 - fadeProgress);
                
            } else {
                // Animation complete
                cancelAnimationFrame(animationFrameId);
                mainCanvas.style.display = 'none';
                showQAContainer();
                return;
            }

            renderer.render(scene, camera);
            animationFrameId = requestAnimationFrame(animate);
        };

        animationFrameId = requestAnimationFrame(animate);
    };

    // ============================================
    // VOICE PROMPT
    // ============================================
    const playVoicePrompt = () => {
        // Try to play custom audio first
        if (voicePrompt && voicePrompt.src) {
            voicePrompt.play().catch(() => {
                // Fallback to Web Speech API
                useSpeechSynthesis();
            });
        } else {
            useSpeechSynthesis();
        }
    };

    const useSpeechSynthesis = () => {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance('Ask your question');
            utterance.rate = 0.8;
            utterance.pitch = 0.9;
            utterance.volume = 1.0;
            
            // Try to get a deeper voice
            const voices = speechSynthesis.getVoices();
            const preferredVoice = voices.find(v => 
                v.name.includes('Daniel') || 
                v.name.includes('Alex') || 
                v.name.includes('Male') ||
                v.lang.startsWith('en')
            );
            if (preferredVoice) {
                utterance.voice = preferredVoice;
            }
            
            speechSynthesis.speak(utterance);
        }
    };

    // Load voices
    if ('speechSynthesis' in window) {
        speechSynthesis.onvoiceschanged = () => {};
        speechSynthesis.getVoices();
    }

    // ============================================
    // Q&A CONTAINER
    // ============================================
    const showQAContainer = () => {
        qaContainer.style.display = 'flex';
        qaContainer.style.animation = 'fadeInUp 1s ease forwards';
        questionInput.focus();
    };

    // ============================================
    // FORWARD RIPPLE ANIMATION (Question Submission)
    // ============================================
    const playForwardRippleAnimation = (questionText) => {
        return new Promise((resolve) => {
            // Create flying text effect
            const flyingText = document.createElement('div');
            flyingText.className = 'flying-text';
            flyingText.textContent = questionText;
            flyingText.style.left = '50%';
            flyingText.style.top = '50%';
            document.body.appendChild(flyingText);

            // Create multiple forward ripples
            for (let i = 0; i < 3; i++) {
                setTimeout(() => {
                    const ripple = document.createElement('div');
                    ripple.className = 'forward-ripple';
                    document.body.appendChild(ripple);
                    
                    setTimeout(() => ripple.remove(), 1500);
                }, i * 200);
            }

            // Clean up and resolve
            setTimeout(() => {
                flyingText.remove();
                resolve();
            }, 1200);
        });
    };

    // ============================================
    // UI UPDATE FUNCTIONS
    // ============================================
    const updateUIForLoggedIn = (user) => {
        authContainer.style.display = 'none';
        userInfo.style.display = 'flex';
        userEmailSpan.innerText = user.email;
        
        // Start theatrical intro
        startTheatricalIntro();
    };

    const updateUIForLoggedOut = () => {
        userInfo.style.display = 'none';
        qaContainer.style.display = 'none';
        authContainer.style.display = 'block';
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
        mainCanvas.style.display = 'none';
        theatricalIntroPlayed = false;
        
        // Cancel any running animations
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
        }
    };

    // ============================================
    // API CALLS
    // ============================================
    const checkAuthStatus = async () => {
        try {
            const response = await fetch('/api/check-auth');
            const data = await response.json();
            if (data.loggedIn) {
                currentUser = data.user;
                updateUIForLoggedIn(currentUser);
            } else {
                updateUIForLoggedOut();
            }
        } catch (error) {
            console.error('Auth check failed:', error);
            updateUIForLoggedOut();
        }
    };

    const handleLogin = async () => {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        if (!email || !password) {
            alert('Please enter email and password');
            return;
        }
        
        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await response.json();
            if (response.ok) {
                currentUser = data.user;
                window.location.reload(); // Reload to trigger fresh intro
            } else {
                alert(data.message);
            }
        } catch (error) {
            alert('Login failed. Please try again.');
        }
    };

    const handleRegister = async () => {
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        
        if (!email || !password) {
            alert('Please enter email and password');
            return;
        }
        
        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await response.json();
            if (response.ok) {
                alert('Registration successful! Please log in.');
                showLoginLink.click();
            } else {
                alert(data.message);
            }
        } catch (error) {
            alert('Registration failed. Please try again.');
        }
    };

    const handleLogout = async () => {
        try {
            await fetch('/api/logout', { method: 'POST' });
            currentUser = null;
            updateUIForLoggedOut();
        } catch (error) {
            alert('Logout failed.');
        }
    };

    // ============================================
    // QUESTION SUBMISSION
    // ============================================
    const handleQuestionSubmit = async () => {
        const question = questionInput.value.trim();
        if (!question) return;

        // Show loading state
        responseContainer.classList.add('visible');
        responseText.innerHTML = `
            <div class="loading-dots">
                <span></span>
                <span></span>
                <span></span>
            </div>
        `;

        // Play forward ripple animation
        await playForwardRippleAnimation(question);

        questionInput.value = '';

        try {
            const response = await fetch('/api/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question }),
            });

            if (response.status === 403) {
                responseText.textContent = 'Subscription required to ask questions.';
                subscriptionModal.style.display = 'block';
                return;
            }

            if (response.status === 401) {
                responseText.textContent = 'Please log in to ask questions.';
                return;
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || 'Network response was not ok');
            }

            const data = await response.json();
            
            // Animate response appearing
            responseText.style.opacity = '0';
            responseText.textContent = data.answer;
            
            setTimeout(() => {
                responseText.style.transition = 'opacity 0.5s ease';
                responseText.style.opacity = '1';
            }, 100);

        } catch (error) {
            console.error('Error:', error);
            responseText.textContent = 'Failed to get a response. Please try again.';
        }
    };

    // ============================================
    // SUBSCRIPTION HANDLING
    // ============================================
    const handleSubscribe = async () => {
        const cardNumber = document.getElementById('fake-card-number').value;
        if (cardNumber.trim().length !== 16 || isNaN(cardNumber)) {
            alert('Please enter a valid 16-digit card number.');
            return;
        }

        try {
            const response = await fetch('/api/subscribe', { method: 'POST' });
            if (response.ok) {
                alert('Subscription successful! You can now ask questions.');
                subscriptionModal.style.display = 'none';
                responseText.textContent = '';
                responseContainer.classList.remove('visible');
            } else {
                const data = await response.json();
                alert(`Subscription failed: ${data.message}`);
            }
        } catch (error) {
            alert('An error occurred during subscription.');
        }
    };

    // ============================================
    // EVENT LISTENERS
    // ============================================
    
    // Auth form toggles
    showRegisterLink?.addEventListener('click', (e) => {
        e.preventDefault();
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
    });

    showLoginLink?.addEventListener('click', (e) => {
        e.preventDefault();
        registerForm.style.display = 'none';
        loginForm.style.display = 'block';
    });

    // Auth actions
    loginButton?.addEventListener('click', handleLogin);
    registerButton?.addEventListener('click', handleRegister);
    logoutButton?.addEventListener('click', handleLogout);

    // Enter key support for login/register
    document.getElementById('login-password')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
    document.getElementById('register-password')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleRegister();
    });

    // Question submission
    submitButton?.addEventListener('click', handleQuestionSubmit);
    questionInput?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleQuestionSubmit();
    });

    // Subscription
    subscribeButton?.addEventListener('click', handleSubscribe);
    closeModalButton?.addEventListener('click', () => {
        subscriptionModal.style.display = 'none';
    });

    // ============================================
    // INITIALIZATION
    // ============================================
    checkAuthStatus();
});
