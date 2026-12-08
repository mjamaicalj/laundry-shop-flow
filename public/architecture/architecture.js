const root = document.documentElement;

const toggleButton =
    document.getElementById('theme-toggle');

const storageKey = 'lsf_architecture_theme';

function getPreferredTheme() {
    try {
        const savedTheme =
            localStorage.getItem(storageKey);

        if (['light', 'dark'].includes(savedTheme)) {
            return savedTheme;
        }
    } catch {
        // Use device preference if storage is unavailable.
    }

    return window.matchMedia(
        '(prefers-color-scheme: dark)'
    ).matches
        ? 'dark'
        : 'light';
}

function applyTheme(theme) {

    root.dataset.theme = theme;

    toggleButton.textContent =
        theme === 'dark'
            ? 'Light Mode'
            : 'Dark Mode';

    toggleButton.setAttribute(
        'aria-pressed',
        String(theme === 'dark')
    );

    try {
        localStorage.setItem(storageKey, theme);
    } catch {
        // Theme remains usable without local storage.
    }
}

toggleButton.addEventListener('click', () => {

    const currentTheme = root.dataset.theme;

    applyTheme(
        currentTheme === 'dark'
            ? 'light'
            : 'dark'
    );
});

applyTheme(getPreferredTheme());