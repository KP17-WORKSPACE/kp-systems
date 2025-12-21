// Firebase (modular v9) + Form handlers
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, push } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// Config from project
const firebaseConfig = {
    apiKey: "AIzaSyBSi8ldaurSaCf4NTB586gGkYYEXk0UKvg",
    authDomain: "kp-systems-86c2c.firebaseapp.com",
    projectId: "kp-systems-86c2c",
    storageBucket: "kp-systems-86c2c.firebasestorage.app",
    messagingSenderId: "498161640332",
    appId: "1:498161640332:web:f6abfe2e8fcaf329932ca9",
};



// Init
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

// Track auth readiness and attempt anonymous sign-in
let firebaseAuthReady = false;
let firebaseAuthUser = null;

function trySignInAnonymous() {
    signInAnonymously(auth)
        .then(() => console.log('Firebase auth: anonymous (attempted)'))
        .catch(err => {
            console.error('Firebase auth error:', err);
            console.warn('If you see OAuth domain warnings, add your dev domain (e.g. 127.0.0.1) to Firebase Console -> Authentication -> Authorized domains.');
        });
}

// Attempt initial anonymous sign-in
trySignInAnonymous();

// Monitor auth state
onAuthStateChanged(auth, (user) => {
    if (user) {
        firebaseAuthReady = true;
        firebaseAuthUser = user;
        console.log('Firebase auth state: signed-in (uid):', user.uid);
    } else {
        firebaseAuthReady = false;
        firebaseAuthUser = null;
        console.log('Firebase auth state: signed-out');
    }
});

// Generic save helper
function saveToDB(path, payload) {
    try {
        const nodeRef = ref(db, path);
        return push(nodeRef, payload);
    } catch (err) {
        console.error('saveToDB error', err);
        return Promise.reject(err);
    }
}

// Helpers for actionable errors
function isPermissionError(err) {
    const msg = (err && (err.code || err.message || '')).toString().toLowerCase();
    return msg.includes('permission_denied') || msg.includes('permission-denied') || msg.includes('permission denied');
}

// Themed alert generator
function createThemeAlert(type = 'success', title = '', html = '', options = {}) {
    const iconMap = {
        success: 'fa-check-circle',
        danger: 'fa-exclamation-triangle',
        warning: 'fa-exclamation-circle',
        info: 'fa-info-circle'
    };
    const cls = `theme-alert theme-alert-${type}`;
    const icon = iconMap[type] || iconMap.info;
    const dismiss = options.dismiss === false ? '' : `<button type="button" class="btn-close ms-3" data-bs-dismiss="alert" aria-label="Close"></button>`;

    return `
        <div class="${cls}" role="alert">
            <div class="alert-icon"><i class="fas ${icon}" aria-hidden="true"></i></div>
            <div class="alert-body">
                ${title ? `<span class="alert-title">${title}</span>` : ''}
                <div class="alert-message">${html}</div>
            </div>
            ${dismiss}
        </div>
    `;
}

function firebaseErrorAlertHtml(title, bodyHtml) {
    return createThemeAlert('danger', title, bodyHtml);
}

function ensureAuthAndNotify(container) {
    if (firebaseAuthReady) return true;
    container.innerHTML = createThemeAlert('warning', 'Authentication pending', 'Firebase authentication not ready. Attempting anonymous sign-in — please try again in a moment. If the problem persists, enable <strong>Anonymous</strong> sign-in in Firebase Console and add your dev domain (e.g., <code>127.0.0.1</code>) to Authorized domains.');
    trySignInAnonymous();
    return false;
}

// Attach form handlers
document.addEventListener('DOMContentLoaded', () => {
    // Requirement modal form
    const reqForm = document.getElementById('requirementForm');
    if (reqForm) {
        reqForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!reqForm.checkValidity()) {
                reqForm.classList.add('was-validated');
                return;
            }

            const payload = {
                name: (document.getElementById('req-name') || {}).value || '',
                email: (document.getElementById('req-email') || {}).value || '',
                message: (document.getElementById('req-message') || {}).value || '',
                createdAt: Date.now()
            };

            const submitBtn = reqForm.querySelector('button[type="submit"]');
            const originalBtnHtml = submitBtn ? submitBtn.innerHTML : null;
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Sending...';
            }

            // prepare alert container
            let alertContainer = reqForm.querySelector('.modal-alert');
            if (!alertContainer) {
                alertContainer = document.createElement('div');
                alertContainer.className = 'modal-alert mb-3';
                reqForm.insertBefore(alertContainer, reqForm.firstChild);
            }

            // Ensure Firebase auth is ready
            if (!ensureAuthAndNotify(alertContainer)) {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml || 'Send Request';
                }
                return;
            }

            try {
                await saveToDB('requirements', payload);

                // show success alert (themed)
                alertContainer.innerHTML = createThemeAlert('success', 'Thank you!', 'Your requirement has been received. We will contact you soon.');

                // hide modal after brief delay
                setTimeout(() => {
                    const modalEl = document.getElementById('requirementModal');
                    if (modalEl) {
                        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
                        // modal.hide();
                    }
                    // clear alert
                    alertContainer.innerHTML = '';
                }, 1200);

                reqForm.reset();
                reqForm.classList.remove('was-validated');
            } catch (err) {
                if (isPermissionError(err)) {
                    alertContainer.innerHTML = firebaseErrorAlertHtml('Submission blocked by Firebase security rules.', 'Please enable <code>Anonymous</code> sign-in in Firebase Console (Authentication → Sign-in method), add your development domain (e.g., <code>127.0.0.1</code>) under Authorized domains, and update your Realtime Database rules to allow writes for authenticated users (for testing use <code>true</code> or safer: <code>"auth != null"</code> for writes).');
                } else {
                    alertContainer.innerHTML = createThemeAlert('danger', 'Submission error', 'There was an error submitting your request. Please try again later.');
                }
                console.error('save requirement error', err);
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml || 'Send Request';
                }
            }
        });
    }

    // Contact form
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!contactForm.checkValidity()) {
                contactForm.classList.add('was-validated');
                return;
            }

            const payload = {
                name: (document.getElementById('name') || {}).value || '',
                email: (document.getElementById('email') || {}).value || '',
                phone: (document.getElementById('phone') || {}).value || '',
                subject: (document.getElementById('subject') || {}).value || '',
                message: (document.getElementById('message') || {}).value || '',
                createdAt: Date.now()
            };

            const submitBtn = contactForm.querySelector('button[type="submit"]');
            const originalBtnHtml = submitBtn ? submitBtn.innerHTML : null;
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Sending...';
            }

            // inline alert container for contact form
            let contactAlert = contactForm.querySelector('.form-alert');
            if (!contactAlert) {
                contactAlert = document.createElement('div');
                contactAlert.className = 'form-alert mb-3';
                contactForm.insertBefore(contactAlert, contactForm.firstChild);
            }

            // Ensure Firebase auth is ready
            if (!ensureAuthAndNotify(contactAlert)) {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml || 'Send Message';
                }
                return;
            }

            try {
                await saveToDB('contacts', payload);
                contactAlert.innerHTML = createThemeAlert('success', 'Thank you!', 'Thank you for contacting us — we will reply shortly.');
                // Auto-dismiss success message after 4s
                setTimeout(() => { if (contactAlert) contactAlert.innerHTML = ''; }, 4000);
                contactForm.reset();
                contactForm.classList.remove('was-validated');
            } catch (err) {
                if (isPermissionError(err)) {
                    contactAlert.innerHTML = firebaseErrorAlertHtml('Message blocked by Firebase security rules.', 'Please enable <code>Anonymous</code> sign-in in Firebase Console (Authentication → Sign-in method), add your development domain (e.g., <code>127.0.0.1</code>) under Authorized domains, and update your Realtime Database rules to allow writes for authenticated users (for testing use <code>true</code> or safer: <code>"auth != null"</code> for writes).');
                } else {
                    contactAlert.innerHTML = createThemeAlert('danger', 'Send error', 'There was an error sending your message. Please try again later.');
                }
                console.error('contact save error', err);
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml || 'Send Message';
                }
            }
        });
    }
});
