// API Base URL
const API_URL = 'http://localhost:5000/api';

// Helper for Fetch API
async function apiFetch(endpoint, method = 'GET', body = null) {
    const token = localStorage.getItem('token');
    const headers = {
        'Content-Type': 'application/json'
    };

    if (token) {
        headers['x-auth-token'] = token;
    }

    const config = {
        method,
        headers,
    };

    if (body) {
        config.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.msg || 'Something went wrong');
        }
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Authentication Functions
function isLoggedIn() {
    return !!localStorage.getItem('token');
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('unievent_location');
    window.location.href = 'login.html';
}

function checkAuth() {
    if (!isLoggedIn()) {
        window.location.href = 'login.html';
    }
}

// Get current user from localStorage
function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem('user'));
    } catch {
        return null;
    }
}

// ============================================
// Toast Notification System
// ============================================
function showToast(message, type = 'info', duration = 4000) {
    // Remove existing toast if any
    const existing = document.getElementById('toast-container');
    if (existing) existing.remove();

    const icons = {
        success: 'check_circle',
        error: 'error',
        warning: 'warning',
        info: 'info'
    };
    const colors = {
        success: 'bg-green-500',
        error: 'bg-red-500',
        warning: 'bg-amber-500',
        info: 'bg-blue-500'
    };

    const toast = document.createElement('div');
    toast.id = 'toast-container';
    toast.innerHTML = `
        <div class="fixed top-5 right-5 z-[9999] flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-2xl ${colors[type]} text-white text-sm font-medium max-w-sm animate-slideInRight backdrop-blur-sm">
            <span class="material-icons-round text-lg">${icons[type]}</span>
            <span class="flex-1">${message}</span>
            <button onclick="this.closest('#toast-container').remove()" class="ml-2 text-white/70 hover:text-white transition-colors">
                <span class="material-icons-round text-base">close</span>
            </button>
        </div>
    `;

    document.body.appendChild(toast);

    // Auto-remove
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }
    }, duration);
}

// ============================================
// Shared CSS Animations (injected once)
// ============================================
(function injectSharedStyles() {
    if (document.getElementById('unievent-shared-styles')) return;
    const style = document.createElement('style');
    style.id = 'unievent-shared-styles';
    style.textContent = `
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideInRight {
            from { opacity: 0; transform: translateX(100%); }
            to { opacity: 1; transform: translateX(0); }
        }
        @keyframes pulse-soft {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
        }
        @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
        }
        .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
        .animate-slideInRight { animation: slideInRight 0.4s ease-out; }
        .animate-pulse-soft { animation: pulse-soft 1.5s ease-in-out infinite; }
        .animate-spin { animation: spin 1s linear infinite; }
        .stagger-1 { animation-delay: 0.05s; }
        .stagger-2 { animation-delay: 0.1s; }
        .stagger-3 { animation-delay: 0.15s; }
        .stagger-4 { animation-delay: 0.2s; }
    `;
    document.head.appendChild(style);
})();

// Loading skeleton helper
function renderSkeleton(count = 3) {
    let html = '';
    for (let i = 0; i < count; i++) {
        html += `
            <div class="bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800 animate-pulse-soft">
                <div class="h-48 bg-slate-200 dark:bg-slate-700"></div>
                <div class="p-4 space-y-3">
                    <div class="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/3"></div>
                    <div class="h-5 bg-slate-200 dark:bg-slate-700 rounded w-3/4"></div>
                    <div class="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2"></div>
                </div>
            </div>
        `;
    }
    return html;
}

// Loading spinner
function renderSpinner(text = 'Loading...') {
    return `
        <div class="flex flex-col items-center justify-center py-16 gap-4">
            <div class="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
            <p class="text-sm text-slate-500 font-medium">${text}</p>
        </div>
    `;
}

// Empty state 
function renderEmptyState(title = 'No events found', subtitle = 'Try adjusting your filters or check back later.', icon = 'event_busy') {
    return `
        <div class="col-span-full flex flex-col items-center justify-center py-16 gap-3 animate-fadeIn">
            <div class="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-2">
                <span class="material-icons-round text-4xl text-slate-300 dark:text-slate-600">${icon}</span>
            </div>
            <h3 class="text-lg font-bold text-slate-700 dark:text-slate-300">${title}</h3>
            <p class="text-sm text-slate-500 dark:text-slate-400 max-w-xs text-center">${subtitle}</p>
        </div>
    `;
}
