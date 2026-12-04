const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initFallingLeaves() {
    const hero = document.getElementById('home');
    const layer = hero?.querySelector('.leaf-layer');
    if (!layer || reduceMotion) return;

    const SPAWN_INTERVAL = 3000;
    const FALL_SECONDS = 4;
    const random = (min, max) => min + Math.random() * (max - min);

    function spawnLeaf() {
        if (document.hidden) return;

        const leaf = document.createElement('span');
        const size = random(8, 14);

        leaf.className = 'falling-leaf';
        leaf.style.width = `${size}px`;
        leaf.style.height = `${size * random(1.25, 1.5)}px`;
        leaf.style.left = `${random(3, 95)}%`;
        leaf.style.animationDuration = `${FALL_SECONDS}s`;
        leaf.style.setProperty('--fall-distance', `${hero.clientHeight * random(0.6, 0.82)}px`);
        leaf.style.setProperty('--drift', `${random(-70, 70)}px`);
        leaf.style.setProperty('--rot-start', `${random(0, 360)}deg`);
        leaf.style.setProperty('--rot-end', `${random(380, 760)}deg`);
        leaf.style.setProperty('--leaf-opacity', random(0.3, 0.5).toFixed(2));

        leaf.addEventListener('animationend', () => leaf.remove());
        layer.appendChild(leaf);
    }

    setInterval(spawnLeaf, SPAWN_INTERVAL);
    spawnLeaf();
}

// slows the ticker down on hover
function initTicker() {
    const ticker = document.querySelector('.ticker');
    if (!ticker) return;

    const HOVER_RATE = 0.35;
    const groups = ticker.querySelectorAll('.ticker-group');
    let rate = 1;
    let target = 1;
    let frame = null;

    function step() {
        rate += (target - rate) * 0.08;
        if (Math.abs(target - rate) < 0.01) rate = target;

        groups.forEach((group) => {
            group.getAnimations().forEach((animation) => {
                animation.playbackRate = rate;
            });
        });

        frame = rate === target ? null : requestAnimationFrame(step);
    }

    function setSpeed(value) {
        target = value;
        if (!frame) frame = requestAnimationFrame(step);
    }

    ticker.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') setSpeed(HOVER_RATE);
    });
    ticker.addEventListener('pointerleave', () => setSpeed(1));
}

// hold the flower reveal until it's in view
function initAboutFlower() {
    const flower = document.querySelector('.about-flower');
    if (!flower || !('IntersectionObserver' in window)) return;

    flower.classList.add('is-waiting');

    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;

        flower.classList.remove('is-waiting');
        observer.disconnect();
    }, { threshold: 0.3 });

    observer.observe(flower);
}

// scroll / touch / keyboard move between the three About steps
function initAboutSteps() {
    const section = document.getElementById('about');
    if (!section) return;

    const COOLDOWN = 800;
    const BRANCH_LEVELS = [0.3, 0.6, 1];

    const photos = section.querySelectorAll('.about-photo img');
    const texts = section.querySelectorAll('.about-text');
    const branch = section.querySelector('.about-branch');
    const stems = branch.querySelectorAll('.branch-stem');
    const leaves = branch.querySelectorAll('.branch-leaf');
    const branchFlower = branch.querySelector('.branch-flower');

    let current = 0;
    let openLeaves = 0;
    let lastStep = 0;
    let lastWheel = 0;
    let touchY = 0;
    let touchLocked = false;
    let touchDone = false;

    function growBranch(level) {
        const count = Math.round(level * leaves.length);

        branch.classList.toggle('is-visible', level > 0);

        stems.forEach((stem) => {
            stem.style.strokeDashoffset = 1 - level;
        });

        leaves.forEach((leaf, i) => {
            // stagger only the newly opened leaves
            leaf.style.transitionDelay = i >= openLeaves ? `${0.2 + (i - openLeaves) * 0.15}s` : '0s';
            leaf.classList.toggle('is-open', i < count);
        });

        openLeaves = count;
        branchFlower.classList.toggle('is-open', level === 1);
    }

    function showStep(index) {
        current = index;

        texts.forEach((text, i) => {
            text.classList.toggle('is-active', i === index);
            text.classList.toggle('is-past', i < index);
        });

        photos.forEach((photo, i) => {
            photo.classList.toggle('is-active', i === index);
        });

        growBranch(BRANCH_LEVELS[index]);
    }

    function move(direction) {
        showStep(current + direction);
        lastStep = Date.now();
    }

    // false: scroll normally, otherwise 'hold' | 'snap' | 'step'
    function getScrollAction(direction) {
        const rect = section.getBoundingClientRect();

        if (rect.top >= window.innerHeight) showStep(0);
        if (rect.bottom <= 0) showStep(texts.length - 1);

        const aligned = Math.abs(rect.top) <= 2;
        if (aligned && Date.now() - lastStep < COOLDOWN) return 'hold';

        const canStep = direction > 0 ? current < texts.length - 1 : current > 0;
        if (!canStep || Math.abs(rect.top) > window.innerHeight * 0.35) return false;

        if (!aligned) {
            window.scrollTo({
                top: window.scrollY + rect.top,
                behavior: reduceMotion ? 'auto' : 'smooth',
            });
            lastStep = Date.now();
            return 'snap';
        }

        return 'step';
    }

    function onWheel(e) {
        if (e.ctrlKey || e.deltaY === 0) return;

        const direction = Math.sign(e.deltaY);
        const action = getScrollAction(direction);
        const now = Date.now();
        // skip trackpad inertia
        const isNewGesture = now - lastWheel > 150 || now - lastStep > 1400;
        lastWheel = now;

        if (!action) return;
        e.preventDefault();
        if (action === 'step' && isNewGesture) move(direction);
    }

    function onTouchStart(e) {
        touchY = e.touches[0].clientY;
        touchLocked = false;
        touchDone = false;
    }

    function onTouchMove(e) {
        if (e.touches.length > 1) return;
        const distance = touchY - e.touches[0].clientY;
        if (distance === 0) return;

        const direction = Math.sign(distance);
        const action = touchDone ? false : getScrollAction(direction);
        if (action) touchLocked = true;
        if (action === 'snap') touchDone = true;
        if (!touchLocked) return;

        if (e.cancelable) e.preventDefault();
        if (action === 'step' && Math.abs(distance) > 40) {
            move(direction);
            touchDone = true;
        }
    }

    function onKeyDown(e) {
        if (e.target.closest('a, button, input, textarea, select')) return;

        let direction = 0;
        if (['ArrowDown', 'PageDown', ' '].includes(e.key)) direction = 1;
        if (['ArrowUp', 'PageUp'].includes(e.key)) direction = -1;
        if (!direction) return;

        const action = getScrollAction(direction);
        if (!action) return;
        e.preventDefault();
        if (action === 'step') move(direction);
    }

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    showStep(0);
}

function initGalleryVideo() {
    const box = document.querySelector('.gallery-video');
    if (!box) return;

    const video = box.querySelector('video');
    const button = box.querySelector('.video-play');

    function toggle() {
        if (video.paused) {
            video.play();
        } else {
            video.pause();
        }
    }

    function updateState() {
        const playing = !video.paused && !video.ended;
        box.classList.toggle('is-playing', playing);
        button.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    }

    video.addEventListener('click', toggle);
    button.addEventListener('click', toggle);
    ['play', 'pause', 'ended'].forEach((type) => video.addEventListener(type, updateState));
}

// daisies pick up color one by one as you scroll
function initArtistFlower() {
    const flower = document.querySelector('.artist-flower');
    if (!flower) return;

    const PETAL = '#f4efe6';
    const CENTER = '#6b7a63';
    const BLOOM_CENTER = '#d9983f';
    const STAGGER = 0.16; // gap between two flowers (share of scroll progress)
    const DURATION = 0.36; // how long each one takes
    const EASE = 0.003; // lower = slower

    const stems = flower.querySelector('.dz-stems');
    const leaves = flower.querySelector('.dz-leaves');

    // bottom to top
    const blooms = [
        ['.f5', '#d9b8e6'],
        ['.f1', '#f4b6c2'],
        ['.f4', '#f5c3a0'],
        ['.f2', '#f7d38b'],
        ['.f3', '#ee9fb0'],
    ].map(([selector, color]) => ({ el: flower.querySelector(selector), color }));

    let current = 0;
    let target = 0;
    let frame = null;

    const clamp01 = (value) => Math.min(1, Math.max(0, value));

    function mixColors(from, to, t) {
        const channels = [1, 3, 5].map((i) => {
            const a = parseInt(from.slice(i, i + 2), 16);
            const b = parseInt(to.slice(i, i + 2), 16);
            return Math.round(a + (b - a) * t);
        });

        return `rgb(${channels.join(',')})`;
    }

    function paint(progress) {
        stems.style.stroke = mixColors('#6b7a63', '#5f7a4f', progress);
        leaves.style.fill = mixColors('#6b7a63', '#7f9d62', progress);
        leaves.style.fillOpacity = 0.6 + 0.25 * progress;

        blooms.forEach(({ el, color }, i) => {
            let t = clamp01((progress - i * STAGGER) / DURATION);
            t = t * t * (3 - 2 * t); // smoothstep

            el.style.fill = mixColors(PETAL, color, t);
            el.style.color = mixColors(CENTER, BLOOM_CENTER, t);
        });
    }

    // 0 when the flower enters from the bottom, 1 when fully visible
    function getScrollProgress() {
        const rect = flower.getBoundingClientRect();
        return clamp01((window.innerHeight - rect.top) / (rect.height + 40));
    }

    function tick() {
        current = reduceMotion ? target : current + (target - current) * EASE;
        if (Math.abs(target - current) < 0.0005) current = target;
        paint(current);
        frame = current === target ? null : requestAnimationFrame(tick);
    }

    function update() {
        target = getScrollProgress();
        if (!frame) frame = requestAnimationFrame(tick);
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
}

function initHeroButton() {
    const button = document.querySelector('.hero-button');
    const about = document.getElementById('about');
    if (!button || !about) return;

    button.addEventListener('click', () => {
        window.scrollTo({
            top: window.scrollY + about.getBoundingClientRect().top,
            behavior: reduceMotion ? 'auto' : 'smooth',
        });
    });
}

function initNavLinks() {
    document.querySelectorAll('.nav-links a').forEach((link) => {
        link.addEventListener('click', (e) => {
            const target = document.querySelector(link.getAttribute('href'));
            if (!target) return;

            e.preventDefault();
            target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    });
}

function initFooterReveal() {
    const footer = document.querySelector('.footer');
    if (!footer) return;

    function update() {
        footer.style.position = footer.offsetHeight > window.innerHeight ? 'relative' : '';
    }

    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    update();
}


initFooterReveal();
initFallingLeaves();
initTicker();
initAboutFlower();
initAboutSteps();
initNavLinks();
initHeroButton();
initGalleryVideo();
// initArtistFlower();
