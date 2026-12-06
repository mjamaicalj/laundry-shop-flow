// =========================================
// LAUNDRYSHOPFLOW
// DEEP MATCHA GLASS EDITION
// AUTHENTICATION AND DASHBOARD REDIRECTION
// =========================================

const account = document.querySelector('#account');

const machine = document.querySelector('#machine-trigger');

const closeButton = document.querySelector('#close-account');

const loginForm = document.querySelector('#login-form');

const registerForm = document.querySelector('#register-form');

const loginTab = document.querySelector('#login-tab');

const registerTab = document.querySelector('#register-tab');

const guestPanel = document.querySelector('#guest-panel');

const userPanel = document.querySelector('#user-panel');

const title = document.querySelector('#account-title');

const message = document.querySelector('#auth-message');

const logoutButton = document.querySelector('#logout-button');

let busy = false;

let currentUser = null;

let openingTimer = null;

let previousFocus = null;

let mode = 'login';

// =========================================
// DISPLAY FEEDBACK MESSAGES
// =========================================

function showMessage(text = '', type = '') {

    message.textContent = text;

    message.className = `message ${type}`;

}

// =========================================
// SWITCH LOGIN AND REGISTRATION
// =========================================

function switchMode(nextMode) {

    mode = nextMode === 'register'
        ? 'register'
        : 'login';

    const isLogin = mode === 'login';

    loginForm.hidden = !isLogin;

    registerForm.hidden = isLogin;

    loginTab.classList.toggle(
        'active',
        isLogin
    );

    registerTab.classList.toggle(
        'active',
        !isLogin
    );

    loginTab.setAttribute(
        'aria-pressed',
        String(isLogin)
    );

    registerTab.setAttribute(
        'aria-pressed',
        String(!isLogin)
    );

    if (!currentUser) {

        title.textContent = isLogin
            ? 'Welcome back.'
            : 'Your fresh start.';

    }

    showMessage();

}

// =========================================
// DISPLAY AUTHENTICATED USER
// =========================================

function showUser(user) {

    currentUser = user;

    guestPanel.hidden = true;

    userPanel.hidden = false;

    title.textContent = 'Your account';

    document.querySelector('#user-name').textContent =
        user.full_name;

    document.querySelector('#user-email').textContent =
        user.email;

    document.querySelector('#user-role').textContent =
        user.role;

}

// =========================================
// DISPLAY GUEST PANEL
// =========================================

function showGuest(nextMode = mode) {

    currentUser = null;

    userPanel.hidden = true;

    guestPanel.hidden = false;

    loginForm.reset();

    registerForm.reset();

    switchMode(nextMode);

}

// =========================================
// PREVENT MULTIPLE SUBMISSIONS
// =========================================

function setBusy(value) {

    busy = value;

    document.querySelectorAll(
        '.auth-card button:not(#close-account), .auth-card input'
    ).forEach(element => {

        element.disabled = value;

    });

}

// =========================================
// REUSABLE API REQUEST FUNCTION
// =========================================

async function apiRequest(
    path,
    method = 'GET',
    data
) {

    const options = {

        method,

        credentials: 'same-origin',

        cache: 'no-store',

        signal: AbortSignal.timeout(30000),

        headers: {

            Accept: 'application/json'

        }

    };

    if (data !== undefined) {

        options.headers['Content-Type'] =
            'application/json';

        options.body = JSON.stringify(data);

    }

    const response = await fetch(

        `/api/auth${path}`,

        options

    );

    const result = await response.json();

    if (!response.ok || result.success !== true) {

        const error = new Error(

            result.message || 'Request failed.'

        );

        error.status = response.status;

        throw error;

    }

    return result;

}

// =========================================
// FRIENDLY ERROR HANDLING
// =========================================

function handleError(error) {

    let errorMessage;

    if (error.name === 'TimeoutError' ||
        error.name === 'AbortError') {

        errorMessage =
            'The server is taking too long to respond. Please try again.';

    } else if (error.status) {

        errorMessage = error.message;

    } else {

        errorMessage =
            'Unable to connect. Please try again.';

    }

    showMessage(

        errorMessage,

        'error'

    );

}

// =========================================
// DASHBOARD REDIRECTION
// =========================================

function redirectToDashboard(user) {

    const allowedRoles = [

        'owner',

        'staff',

        'customer'

    ];

    if (!user || !allowedRoles.includes(user.role)) {

        showMessage(

            'Your account role is not recognized.',

            'error'

        );

        return;

    }

    window.location.replace('/dashboard.html');

}

// =========================================
// OPEN WASHING MACHINE AND GLASS DIALOG
// =========================================

function openAccount(
    nextMode = 'login',
    animateDoor = false
) {

    // Existing authenticated users
    // go directly to the dashboard.

    if (currentUser) {

        redirectToDashboard(currentUser);

        return;

    }

    if (

        account.open ||

        openingTimer !== null

    ) {

        return;

    }

    previousFocus = document.activeElement;

    if (!busy) {

        switchMode(nextMode);

    } else {

        mode = nextMode === 'register'
            ? 'register'
            : 'login';

    }

    const reveal = () => {

        openingTimer = null;

        account.showModal();

        document.body.classList.add(
            'modal-open'
        );

        closeButton.focus();

    };

    if (animateDoor) {

        // Open the washing machine door

        machine.classList.add('is-open');

        machine.setAttribute(

            'aria-expanded',

            'true'

        );

        // Check reduced motion preference

        const reducedMotion = window.matchMedia(

            '(prefers-reduced-motion: reduce)'

        ).matches;

        // Open the login panel after
        // the washing machine animation

        openingTimer = setTimeout(

            reveal,

            reducedMotion ? 0 : 700

        );

    } else {

        machine.setAttribute(

            'aria-expanded',

            'true'

        );

        reveal();

    }

}

// =========================================
// RESET DIALOG AND CLOSE MACHINE DOOR
// =========================================

function resetDialog() {

    clearTimeout(openingTimer);

    openingTimer = null;

    document.body.classList.remove(
        'modal-open'
    );

    machine.classList.remove(
        'is-open'
    );

    machine.setAttribute(

        'aria-expanded',

        'false'

    );

    if (previousFocus instanceof HTMLElement) {

        previousFocus.focus();

    }

    previousFocus = null;

}

// =========================================
// CLOSE ACCOUNT DIALOG
// =========================================

function closeAccount() {

    if (account.open) {

        account.close();

    } else {

        resetDialog();

    }

}

// =========================================
// WASHING MACHINE CLICK EVENT
// =========================================

machine.addEventListener('click', () => {

    openAccount('login', true);

});

// =========================================
// ACCOUNT NAVIGATION BUTTONS
// =========================================

document.querySelectorAll(

    '[data-open-account]'

).forEach(button => {

    button.addEventListener('click', () => {

        openAccount(

            button.dataset.openAccount,

            button.classList.contains(
                'floating-card'
            )

        );

    });

});

// =========================================
// CLOSE BUTTON AND DIALOG EVENTS
// =========================================

closeButton.addEventListener(

    'click',

    closeAccount

);

account.addEventListener(

    'close',

    resetDialog

);

// Close when clicking outside the dialog

account.addEventListener('click', event => {

    if (event.target === account) {

        const rect = account.getBoundingClientRect();

        if (

            event.clientX < rect.left ||

            event.clientX > rect.right ||

            event.clientY < rect.top ||

            event.clientY > rect.bottom

        ) {

            closeAccount();

        }

    }

});

// =========================================
// KEYBOARD ACCESSIBILITY
// =========================================

document.addEventListener('keydown', event => {

    if (

        event.key === 'Escape' &&

        openingTimer !== null

    ) {

        closeAccount();

    }

});

// =========================================
// LOGIN AND REGISTRATION TABS
// =========================================

document.querySelectorAll(

    '[data-mode]'

).forEach(button => {

    button.addEventListener('click', () => {

        if (!busy) {

            switchMode(button.dataset.mode);

        }

    });

});

// =========================================
// SHOW AND HIDE PASSWORD
// =========================================

document.querySelectorAll(

    '.password-toggle'

).forEach(button => {

    const passwordInput = document.getElementById(

        button.dataset.passwordTarget

    );

    if (!passwordInput) return;

    // Reset password visibility

    function hidePassword() {

        passwordInput.type = 'password';

        button.classList.remove('is-visible');

        button.setAttribute(

            'aria-pressed',

            'false'

        );

        button.setAttribute(

            'aria-label',

            'Show password'

        );

    }

    // Toggle password visibility

    button.addEventListener('click', () => {

        const isHidden =

            passwordInput.type === 'password';

        passwordInput.type = isHidden

            ? 'text'

            : 'password';

        button.classList.toggle(

            'is-visible',

            isHidden

        );

        button.setAttribute(

            'aria-pressed',

            String(isHidden)

        );

        button.setAttribute(

            'aria-label',

            isHidden
                ? 'Hide password'
                : 'Show password'

        );

    });

    // Automatically hide password
    // when the form is reset

    passwordInput.form?.addEventListener(

        'reset',

        hidePassword

    );

    // Automatically hide password
    // when closing the login dialog

    account.addEventListener(

        'close',

        hidePassword

    );

    // Hide password when switching tabs

    loginTab.addEventListener(

        'click',

        hidePassword

    );

    registerTab.addEventListener(

        'click',

        hidePassword

    );

});

// =========================================
// ACTUAL LOGIN FUNCTIONALITY
// =========================================

loginForm.addEventListener(

    'submit',

    async event => {

        event.preventDefault();

        if (busy) return;

        const data = Object.fromEntries(

            new FormData(loginForm)

        );

        setBusy(true);

        showMessage(

            'Signing in...',

            'loading'

        );

        try {

            const result = await apiRequest(

                '/login',

                'POST',

                data

            );

            loginForm.reset();

            showUser(result.user);

            showMessage(

                'Login successful. Opening your dashboard...',

                'success'

            );

            // Redirect the authenticated user
            // to the role-based dashboard

            redirectToDashboard(result.user);

        } catch (error) {

            handleError(error);

        } finally {

            setBusy(false);

        }

    }

);

// =========================================
// ACTUAL CUSTOMER REGISTRATION
// =========================================

registerForm.addEventListener(

    'submit',

    async event => {

        event.preventDefault();

        if (busy) return;

        const data = Object.fromEntries(

            new FormData(registerForm)

        );

        // Validate password byte length

        const passwordBytes = new TextEncoder()

            .encode(data.password).length;

        if (passwordBytes > 72) {

            showMessage(

                'Password must not exceed 72 UTF-8 bytes.',

                'error'

            );

            return;

        }

        setBusy(true);

        showMessage(

            'Creating your account...',

            'loading'

        );

        try {

            const result = await apiRequest(

                '/register',

                'POST',

                data

            );

            registerForm.reset();

            switchMode('login');

            loginForm.elements.email.value =

                result.user.email;

            showMessage(

                'Account created successfully. You may now sign in.',

                'success'

            );

        } catch (error) {

            handleError(error);

        } finally {

            setBusy(false);

        }

    }

);

// =========================================
// ACTUAL LOGOUT FUNCTIONALITY
// =========================================

logoutButton.addEventListener(

    'click',

    async () => {

        if (busy) return;

        setBusy(true);

        showMessage(

            'Signing out...',

            'loading'

        );

        try {

            const result = await apiRequest(

                '/logout',

                'POST',

                {}

            );

            showGuest('login');

            showMessage(

                result.message,

                'success'

            );

        } catch (error) {

            if (error.status === 401) {

                showGuest('login');

            }

            handleError(error);

        } finally {

            setBusy(false);

        }

    }

);

// =========================================
// CHECK EXISTING AUTHENTICATION SESSION
// =========================================

function initializeAccount() {

    setBusy(true);

    showMessage(

        'Checking account session...',

        'loading'

    );

    return apiRequest('/me')

        .then(result => {

            showUser(result.user);

            showMessage();

            // If the user already opened the
            // account panel, proceed to dashboard.

            if (account.open || openingTimer !== null) {

                redirectToDashboard(result.user);

            }

        })

        .catch(error => {

            showGuest();

            if (error.status !== 401) {

                handleError(error);

            }

        })

        .finally(() => {

            setBusy(false);

        });

}

// =========================================
// INITIALIZE APPLICATION
// =========================================

initializeAccount();