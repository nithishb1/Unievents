async function renderNavbar() {
    let adminLink = '';
    let userName = 'User';
    let userInitial = 'U';

    try {
        const user = await apiFetch('/auth/me');
        if (user && user.role === 'admin') {
            adminLink = `<a href="admin.html" class="text-gray-500 hover:text-primary px-3 py-2 rounded-md text-sm font-medium transition-colors ${window.location.pathname.includes('admin') ? 'text-primary font-bold' : ''}">Admin</a>`;
        }
        if (user && user.name) {
            userName = user.name;
            userInitial = user.name.charAt(0).toUpperCase();
        }
    } catch (e) {
        console.log("Navbar: User not fetched", e);
    }

    // Get stored location
    const location = typeof LocationService !== 'undefined' ? LocationService.getStoredLocation() : null;
    const locationText = location ? location.city : '';

    const navHTML = `
    <header class="sticky top-0 z-50 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 shadow-sm">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex justify-between items-center h-16">
                <!-- Branding -->
                <div class="flex-shrink-0 flex items-center cursor-pointer gap-2" onclick="window.location.href='dashboard.html'">
                    <div class="w-9 h-9 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                        <span class="material-icons text-white text-lg">school</span>
                    </div>
                    <span class="font-bold text-xl tracking-tight text-gray-900 dark:text-white">UniEvent</span>
                    <div id="navbar-location-container" class="hidden sm:flex items-center gap-1 ml-3 pl-3 border-l border-slate-200 dark:border-slate-700 ${locationText ? '' : 'hidden'}">
                        <span class="material-icons text-green-500 text-xs">location_on</span>
                        <span id="navbar-location-text" class="text-xs text-slate-500 dark:text-slate-400 font-medium">${locationText}</span>
                    </div>
                </div>

                <!-- Desktop Navigation -->
                <nav class="hidden md:flex items-center space-x-1">
                    <a href="dashboard.html" class="px-4 py-2 rounded-lg text-sm font-medium transition-all ${window.location.pathname.includes('dashboard') ? 'text-primary bg-primary/5 font-bold' : 'text-gray-500 hover:text-primary hover:bg-gray-50 dark:hover:bg-gray-800'}">Home</a>
                    <a href="explore.html" class="px-4 py-2 rounded-lg text-sm font-medium transition-all ${window.location.pathname.includes('explore') ? 'text-primary bg-primary/5 font-bold' : 'text-gray-500 hover:text-primary hover:bg-gray-50 dark:hover:bg-gray-800'}">Explore</a>
                    <a href="calendar.html" class="px-4 py-2 rounded-lg text-sm font-medium transition-all ${window.location.pathname.includes('calendar') ? 'text-primary bg-primary/5 font-bold' : 'text-gray-500 hover:text-primary hover:bg-gray-50 dark:hover:bg-gray-800'}">Calendar</a>
                    ${adminLink}
                </nav>

                <!-- Right Side Actions -->
                <div class="flex items-center space-x-2">
                    <button class="p-2.5 text-gray-400 hover:text-primary hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-all" onclick="window.location.href='explore.html'">
                        <span class="material-icons text-xl">search</span>
                    </button>

                    <button class="p-2.5 text-gray-400 hover:text-primary hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-all relative" onclick="window.location.href='notifications.html'">
                        <span class="material-icons text-xl">notifications_none</span>
                    </button>

                    <div class="ml-1 flex items-center gap-2 cursor-pointer pl-2 border-l border-slate-200 dark:border-slate-700" onclick="window.location.href='profile.html'">
                        <div class="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-indigo-700 flex items-center justify-center overflow-hidden shadow-lg shadow-primary/20 text-white font-bold text-sm">
                            ${userInitial}
                        </div>
                        <span class="hidden lg:block text-sm font-medium text-slate-700 dark:text-slate-300">${userName}</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Mobile Navigation -->
        <div class="md:hidden border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
            <div class="flex justify-around py-1">
                <a href="dashboard.html" class="flex flex-col items-center py-2 px-3 ${window.location.pathname.includes('dashboard') ? 'text-primary' : 'text-gray-400'}">
                    <span class="material-icons text-xl">home</span>
                    <span class="text-[10px] font-medium mt-0.5">Home</span>
                </a>
                <a href="explore.html" class="flex flex-col items-center py-2 px-3 ${window.location.pathname.includes('explore') ? 'text-primary' : 'text-gray-400'}">
                    <span class="material-icons text-xl">explore</span>
                    <span class="text-[10px] font-medium mt-0.5">Explore</span>
                </a>
                <a href="calendar.html" class="flex flex-col items-center py-2 px-3 ${window.location.pathname.includes('calendar') ? 'text-primary' : 'text-gray-400'}">
                    <span class="material-icons text-xl">calendar_today</span>
                    <span class="text-[10px] font-medium mt-0.5">Calendar</span>
                </a>
                <a href="profile.html" class="flex flex-col items-center py-2 px-3 ${window.location.pathname.includes('profile') ? 'text-primary' : 'text-gray-400'}">
                    <span class="material-icons text-xl">person</span>
                    <span class="text-[10px] font-medium mt-0.5">Profile</span>
                </a>
            </div>
        </div>
    </header>
    `;

    document.body.insertAdjacentHTML('afterbegin', navHTML);

    window.addEventListener('locationChanged', (event) => {
        const container = document.getElementById('navbar-location-container');
        const textEl = document.getElementById('navbar-location-text');
        if (!container || !textEl) return;

        const locationData = event.detail;
        if (locationData && locationData.city) {
            textEl.textContent = locationData.city;
            container.classList.remove('hidden');
        } else {
            textEl.textContent = '';
            container.classList.add('hidden');
        }
    });
}

// Footer
function renderFooter() {
    const footerHTML = `
    <footer class="bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 mt-auto">
        <div class="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
            <div class="md:flex md:items-center md:justify-between">
                <div class="flex justify-center md:justify-start items-center gap-2">
                    <div class="w-7 h-7 bg-primary rounded-lg flex items-center justify-center">
                        <span class="material-icons text-white text-sm">school</span>
                    </div>
                    <span class="font-bold text-sm text-slate-700 dark:text-slate-300">UniEvent</span>
                </div>
                <p class="mt-4 md:mt-0 text-center text-sm text-gray-400">&copy; ${new Date().getFullYear()} UniEvent. All rights reserved.</p>
            </div>
        </div>
    </footer>
    `;
    document.body.insertAdjacentHTML('beforeend', footerHTML);
}

// Auto-run on appropriate pages
if (!window.location.pathname.includes('login') && !window.location.pathname.includes('onboarding') && !window.location.pathname.includes('index') && !window.location.pathname.includes('admin')) {
    document.addEventListener('DOMContentLoaded', () => {
        renderNavbar();
        renderFooter();
    });
}
