AOS.init({
    duration: 1000, /* Slightly longer duration */
    once: true,
    offset: 80, /* Trigger animations a bit sooner */
});

const header = document.getElementById('header');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const closeMenu = document.getElementById('close-menu');
const backToTopButton = document.getElementById('back-to-top');
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-link');
const spotlight = document.getElementById('spotlight');
const blobs = document.querySelectorAll('.blob');
const cardGlows = document.querySelectorAll('.card-glow');
const root = document.documentElement;

// Dynamic Background Color Variables
let hue1 = Math.floor(Math.random() * 360);
let hue2 = (hue1 + 180) % 360;
let s1 = 70 + Math.random() * 20;
let l1 = 50 + Math.random() * 10;
let s2 = 70 + Math.random() * 20;
let l2 = 50 + Math.random() * 10;

function setDynamicBackgroundColors() {
    const color1 = hslToRgb(hue1, s1, l1);
    const color2 = hslToRgb(hue2, s2, l2);
    root.style.setProperty('--dynamic-r1', color1.r);
    root.style.setProperty('--dynamic-g1', color1.g);
    root.style.setProperty('--dynamic-b1', color1.b);
    root.style.setProperty('--dynamic-r2', color2.r);
    root.style.setProperty('--dynamic-g2', color2.g);
    root.style.setProperty('--dynamic-b2', color2.b);
}

// HSL to RGB conversion for dynamic colors
function hslToRgb(h, s, l) {
    h /= 360; s /= 100; l /= 100;
    let c = (1 - Math.abs(2 * l - 1)) * s;
    let x = c * (1 - Math.abs((h * 6) % 2 - 1));
    let m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (0 <= h && h < 1 / 6) { r = c; g = x; b = 0; }
    else if (1 / 6 <= h && h < 1 / 3) { r = x; g = c; b = 0; }
    else if (1 / 3 <= h && h < 1 / 2) { r = 0; g = c; b = x; }
    else if (1 / 2 <= h && h < 2 / 3) { r = 0; g = x; b = c; }
    else if (2 / 3 <= h && h < 5 / 6) { r = x; g = 0; b = c; }
    else if (5 / 6 <= h && h < 1) { r = c; g = 0; b = x; }
    return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
    };
}

// Initial set and then change periodically
setDynamicBackgroundColors();
setInterval(() => {
    hue1 = (hue1 + 30) % 360; // Shift hue by 30 degrees
    hue2 = (hue1 + 180) % 360;
    setDynamicBackgroundColors();
}, 15000); // Change every 15 seconds

const handleScroll = () => {
    if (window.scrollY > 50) {
        header.classList.add('header-scrolled');
    } else {
        header.classList.remove('header-scrolled');
    }
    if (window.scrollY > 300) {
        backToTopButton.style.opacity = '1';
        backToTopButton.style.transform = 'translateY(0)';
    } else {
        backToTopButton.style.opacity = '0';
        backToTopButton.style.transform = 'translateY(20px)';
    }

    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if (scrollY >= (sectionTop - 200)) {
            current = section.getAttribute('id');
        }
    });
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
};

window.addEventListener('scroll', handleScroll, { passive: true });

document.addEventListener('mousemove', (e) => {
    const { clientX, clientY } = e;
    root.style.setProperty('--cursor-x', clientX + 'px');
    root.style.setProperty('--cursor-y', clientY + 'px');
    
    // Blobs parallax effect
    const a = window.innerWidth / 2 - clientX;
    const o = window.innerHeight / 2 - clientY;
    blobs.forEach((blob, index) => {
        const factor = (index + 1) * 0.03; // Increased factor for more movement
        blob.style.transform = `translate(${a * factor}px, ${o * factor}px)`;
    });

    // Card inner glow effect
    cardGlows.forEach(card => {
        const rect = card.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) / rect.width * 100;
        const mouseY = (e.clientY - rect.top) / rect.height * 100;
        card.style.setProperty('--mouse-x', `${mouseX}%`);
        card.style.setProperty('--mouse-y', `${mouseY}%`);
    });
});

mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.remove('mobile-menu-closed');
    document.body.classList.add('menu-open');
});

closeMenu.addEventListener('click', () => {
    mobileMenu.classList.add('mobile-menu-closed');
    document.body.classList.remove('menu-open');
});

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        mobileMenu.classList.add('mobile-menu-closed');
        document.body.classList.remove('menu-open');
    });
});

// Add dynamic color variables for card inner glow
cardGlows.forEach(card => {
    const color = card.getAttribute('data-card-color');
    if (color) {
        const [r, g, b] = color.split(',').map(Number);
        card.style.setProperty('--accent-r', r);
        card.style.setProperty('--accent-g', g);
        card.style.setProperty('--accent-b', b);
    }
});