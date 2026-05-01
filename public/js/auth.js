const authForm = document.getElementById('auth-form');
const nameField = document.getElementById('name-field');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');
const submitBtn = document.getElementById('submit-btn');
const toggleBtn = document.getElementById('toggle-btn');
const toggleText = document.getElementById('toggle-text');
const errorMsg = document.getElementById('error-msg');

let isLogin = true;

function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
    } else {
        passwordInput.type = 'password';
    }
}

toggleBtn.addEventListener('click', () => {
    isLogin = !isLogin;
    if (isLogin) {
        nameField.classList.add('hidden');
        pageTitle.innerText = 'Welcome Back';
        pageSubtitle.innerText = 'Sign in to track your academic workshops.';
        submitBtn.innerText = 'Sign In';
        toggleText.innerText = 'New to the community?';
        toggleBtn.innerText = 'Create Account';
    } else {
        nameField.classList.remove('hidden');
        pageTitle.innerText = 'Create Account';
        pageSubtitle.innerText = 'Join the academic community today.';
        submitBtn.innerText = 'Sign Up';
        toggleText.innerText = 'Already have an account?';
        toggleBtn.innerText = 'Sign In';
    }
    errorMsg.classList.add('hidden');
});

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const name = document.getElementById('name').value;

    // Get role from URL if present
    const urlParams = new URLSearchParams(window.location.search);
    const roleParam = urlParams.get('role');

    try {
        let data;
        if (isLogin) {
            data = await apiFetch('/auth/login', 'POST', { email, password });
        } else {
            // For real backend, we might want to default role to student for signup
            data = await apiFetch('/auth/register', 'POST', { name, email, password, role: 'student' });
        }

        // Store Token
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        // Detect location after login if available
        if (typeof LocationService !== 'undefined' && typeof LocationService.detectLocation === 'function') {
            try {
                await LocationService.detectLocation();
            } catch (locErr) {
                console.warn('Location detection after login failed:', locErr);
            }
        }

        // Redirect based on the returned user role
        if (data.user.role === 'admin') {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'dashboard.html';
        }

    } catch (err) {
        errorMsg.innerText = err.message;
        errorMsg.classList.remove('hidden');
    }
});
