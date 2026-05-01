checkAuth();

// ============================================
// EXPLORE PAGE LOGIC
// ============================================
let exploreLocation = null;
let currentCategory = 'All';
let currentRadius = 50;

if (window.location.pathname.includes('explore')) {
    initExplorePage();
}

async function initExplorePage() {
    const urlParams = new URLSearchParams(window.location.search);
    const category = urlParams.get('category');
    const search = urlParams.get('search');

    if (search) {
        const searchInput = document.getElementById('explore-search');
        if (searchInput) searchInput.value = search;
    }

    if (category) {
        currentCategory = category;
        highlightCategoryFilter(category);
    }

    // Show loading
    const grid = document.getElementById('explore-grid');
    if (grid) grid.innerHTML = renderSkeleton(6);

    // Init location
    const banner = document.getElementById('location-banner');
    if (banner) LocationService.renderLocationBanner(banner, { loading: true });
    exploreLocation = await LocationService.init();
    if (banner) LocationService.renderLocationBanner(banner, exploreLocation);

    // Listen for location changes
    window.addEventListener('locationChanged', async (e) => {
        exploreLocation = e.detail;
        LocationService.renderLocationBanner(
            document.getElementById('location-banner'),
            exploreLocation
        );
        await loadExplore(currentCategory, document.getElementById('explore-search')?.value);
    });

    // Search input handler
    const searchInput = document.getElementById('explore-search');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                loadExplore(currentCategory, e.target.value);
            }, 300);
        });
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                clearTimeout(searchTimeout);
                loadExplore(currentCategory, e.target.value);
            }
        });
    }

    await loadExplore(category, search);
}

async function loadExplore(category, search) {
    try {
        let endpoint = '/events';
        const params = [];
        if (category && category !== 'All') params.push(`category=${encodeURIComponent(category)}`);
        if (search) params.push(`search=${encodeURIComponent(search)}`);
        
        // Add location params
        if (exploreLocation && exploreLocation.lat && exploreLocation.lng) {
            params.push(`lat=${exploreLocation.lat}`);
            params.push(`lng=${exploreLocation.lng}`);
            params.push(`radius=${currentRadius}`);
        }

        if (params.length > 0) endpoint += `?${params.join('&')}`;

        const grid = document.getElementById('explore-grid');
        const resultsCount = document.getElementById('results-count');
        const title = document.getElementById('explore-title');

        if (!grid) return;

        grid.innerHTML = renderSkeleton(6);

        const events = await apiFetch(endpoint);
        grid.innerHTML = '';

        if (resultsCount) resultsCount.textContent = `${events.length} event${events.length !== 1 ? 's' : ''} found`;
        if (title) title.textContent = category && category !== 'All' ? `${category} Events` : 'All Events';

        if (events.length === 0) {
            grid.innerHTML = renderEmptyState(
                'No events found',
                'Try adjusting your filters, search terms, or distance radius.',
                'search_off'
            );
            return;
        }

        events.forEach((event, index) => {
            const distanceLabel = event.distance !== undefined
                ? `<div class="flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                    <span class="material-icons text-xs">near_me</span>${LocationService.formatDistance(event.distance)}
                   </div>`
                : '';

            const dateStr = new Date(event.date).toLocaleDateString(undefined, {
                month: 'short', day: 'numeric', year: 'numeric'
            });

            const card = `
                <div class="bg-white dark:bg-slate-900 rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer h-full animate-fadeIn" onclick="window.location.href='event-details.html?id=${event._id}'">
                    <div class="relative h-48">
                        <img src="${event.bannerImage || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80'}" 
                             class="w-full h-full object-cover"
                             alt="${event.title}"
                             onerror="this.src='https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80'">
                        <div class="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent"></div>
                        <span class="absolute top-3 right-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-2.5 py-1 rounded-lg text-xs font-bold text-primary uppercase shadow-sm">${event.category}</span>
                        ${event.featured ? '<span class="absolute top-3 left-3 bg-amber-400 text-amber-900 px-2 py-0.5 rounded text-[10px] font-bold uppercase">Featured</span>' : ''}
                    </div>
                    <div class="p-5 flex-1 flex flex-col">
                        <div class="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                            <span class="material-icons text-sm">calendar_today</span>
                            ${dateStr}
                            ${event.startTime ? ` • ${event.startTime}` : ''}
                        </div>
                        <h3 class="text-lg font-bold leading-tight mb-2 line-clamp-2 text-slate-900 dark:text-white">${event.title}</h3>
                        <p class="text-slate-500 dark:text-slate-400 text-sm line-clamp-2 mb-4 flex-1">${event.description || 'No description available.'}</p>
                        
                        <div class="border-t border-slate-100 dark:border-slate-800 pt-3 mt-auto flex justify-between items-center gap-2">
                            <div class="flex items-center gap-1 text-xs font-medium text-slate-500 truncate">
                                <span class="material-icons text-sm text-primary">location_on</span>
                                <span class="truncate">${event.venue || event.city || 'TBA'}</span>
                            </div>
                            ${distanceLabel}
                        </div>
                    </div>
                </div>
            `;
            grid.innerHTML += card;
        });
    } catch (err) {
        console.error('Explore load error:', err);
        const grid = document.getElementById('explore-grid');
        if (grid) {
            grid.innerHTML = renderEmptyState(
                'Unable to load events',
                'Please check your connection and try again.',
                'cloud_off'
            );
        }
        showToast('Failed to load events', 'error');
    }
}

function filterExplore(cat) {
    currentCategory = cat;
    highlightCategoryFilter(cat);
    const search = document.getElementById('explore-search')?.value;
    loadExplore(cat, search);
}

function highlightCategoryFilter(cat) {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-primary/10', 'text-primary', 'font-bold');
        if (btn.dataset.cat === cat) {
            btn.classList.add('active', 'bg-primary/10', 'text-primary', 'font-bold');
        }
    });
}

function updateRadius(value) {
    currentRadius = parseInt(value);
    const label = document.getElementById('radius-value');
    if (label) label.textContent = `${value} km`;
    const search = document.getElementById('explore-search')?.value;
    loadExplore(currentCategory, search);
}

// ============================================
// EVENT DETAILS PAGE LOGIC
// ============================================
if (window.location.pathname.includes('event-details')) {
    const urlParams = new URLSearchParams(window.location.search);
    const eventId = urlParams.get('id');

    if (eventId) {
        loadEventDetails(eventId);
    } else {
        showToast('No event specified', 'warning');
        window.location.href = 'dashboard.html';
    }
}

async function loadEventDetails(id) {
    try {
        const event = await apiFetch(`/events/${id}`);

        const titleEl = document.getElementById('event-title');
        const imageEl = document.getElementById('event-image');
        const dateEl = document.getElementById('event-date');
        const timeEl = document.getElementById('event-time');
        const locationEl = document.getElementById('event-location');
        const organizerEl = document.getElementById('event-organizer');
        const descriptionEl = document.getElementById('event-description');

        if (titleEl) titleEl.innerText = event.title;
        if (imageEl) {
            imageEl.src = event.bannerImage || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1920&q=80';
            imageEl.onerror = function() { this.src = 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1920&q=80'; };
        }
        if (dateEl) dateEl.innerText = new Date(event.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        if (timeEl) timeEl.innerText = `${event.startTime || ''} - ${event.endTime || ''}`;
        if (locationEl) locationEl.innerText = event.venue || event.city || 'TBA';
        if (organizerEl) organizerEl.innerText = event.organizerName || 'UniEvent';
        if (descriptionEl) descriptionEl.innerText = event.description;

        // Update page title
        document.title = `${event.title} - UniEvent`;

        // Tags
        const tagsContainer = document.getElementById('event-tags');
        if (tagsContainer) {
            let tagsHTML = `<span class="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-full">#${event.category}</span>`;
            if (event.domain && event.domain.length > 0) {
                event.domain.forEach(d => {
                    tagsHTML += `<span class="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold rounded-full">#${d}</span>`;
                });
            }
            if (event.mode) {
                tagsHTML += `<span class="px-3 py-1 bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 text-xs font-bold rounded-full">${event.mode}</span>`;
            }
            tagsContainer.innerHTML = tagsHTML;
        }

        // Register Button
        const registerBtn = document.getElementById('register-btn');
        if (registerBtn) {
            registerBtn.onclick = async () => {
                try {
                    const res = await apiFetch(`/events/${id}/register`, 'PUT');
                    showToast(res.msg, 'success');
                    registerBtn.innerHTML = `<span>Registered</span><span class="material-icons text-sm">check</span>`;
                    registerBtn.classList.remove('bg-primary', 'hover:bg-indigo-700');
                    registerBtn.classList.add('bg-green-600', 'cursor-default');
                    registerBtn.disabled = true;
                } catch (err) {
                    showToast(err.message, 'error');
                }
            };
        }

        // Save Button
        const saveBtn = document.getElementById('save-btn');
        if (saveBtn) {
            saveBtn.onclick = async () => {
                try {
                    const res = await apiFetch(`/events/${id}/save`, 'PUT');
                    showToast(res.msg, 'success');
                    const icon = saveBtn.querySelector('span');
                    if (res.msg.includes('unsaved')) {
                        icon.innerText = 'bookmark_border';
                        saveBtn.classList.remove('text-primary');
                    } else {
                        icon.innerText = 'bookmark';
                        saveBtn.classList.add('text-primary');
                    }
                } catch (err) {
                    showToast(err.message, 'error');
                }
            };
        }

    } catch (err) {
        console.error(err);
        showToast('Failed to load event details', 'error');
    }
}

// ============================================
// CALENDAR PAGE LOGIC
// ============================================
let currentDate = new Date();
let eventsCache = [];

if (window.location.pathname.includes('calendar')) {
    initCalendar();
}

async function initCalendar() {
    try {
        eventsCache = await apiFetch('/events');
        renderCalendar();
        renderUpcomingSidePanel();
    } catch (err) {
        console.error("Failed to load calendar data", err);
        showToast('Failed to load calendar', 'error');
    }
}

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const headerEl = document.getElementById('current-month-year');
    if (headerEl) headerEl.innerText = `${monthNames[month]} ${year}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const grid = document.getElementById('calendar-days');
    if (!grid) return;
    grid.innerHTML = '';

    for (let i = 0; i < firstDay; i++) {
        grid.innerHTML += `<div class="h-24 bg-slate-50 dark:bg-slate-800/50 rounded-lg"></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEvents = eventsCache.filter(e => {
            const eventDate = new Date(e.date);
            return eventDate.getFullYear() === year && eventDate.getMonth() === month && eventDate.getDate() === day;
        });

        const isToday = new Date().toDateString() === new Date(year, month, day).toDateString();

        let eventDots = '';
        if (dayEvents.length > 0) {
            dayEvents.slice(0, 3).forEach(e => {
                eventDots += `<div class="w-1.5 h-1.5 rounded-full bg-primary mb-0.5" title="${e.title}"></div>`;
            });
            if (dayEvents.length > 3) eventDots += `<span class="text-[10px] text-slate-400 leading-none">+${dayEvents.length - 3}</span>`;
        }

        grid.innerHTML += `
            <div class="h-24 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-lg p-2 flex flex-col items-center justify-between hover:border-primary/50 transition-colors cursor-pointer ${isToday ? 'ring-2 ring-primary ring-inset' : ''}">
                <span class="text-sm font-semibold ${isToday ? 'text-primary' : 'text-slate-700 dark:text-slate-300'}">${day}</span>
                <div class="flex flex-wrap justify-center gap-0.5 w-full">${eventDots}</div>
            </div>
        `;
    }
}

function renderUpcomingSidePanel() {
    const container = document.getElementById('calendar-upcoming');
    if (!container) return;
    const today = new Date();
    const upcoming = eventsCache
        .filter(e => new Date(e.date) >= today)
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 5);

    container.innerHTML = '';

    if (upcoming.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-sm">No upcoming events.</p>';
        return;
    }

    upcoming.forEach(event => {
        container.innerHTML += `
            <div class="flex gap-3 items-start p-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer" onclick="window.location.href='event-details.html?id=${event._id}'">
                <div class="flex-shrink-0 w-12 text-center bg-indigo-50 dark:bg-indigo-900/20 rounded-lg py-1">
                    <div class="text-xs font-bold text-primary uppercase">${new Date(event.date).toLocaleDateString(undefined, { month: 'short' })}</div>
                    <div class="text-lg font-bold text-slate-900 dark:text-slate-100">${new Date(event.date).getDate()}</div>
                </div>
                <div>
                   <h4 class="font-bold text-sm text-slate-900 dark:text-slate-100 line-clamp-1">${event.title}</h4>
                   <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">${event.startTime || ''} • ${event.venue || event.city || 'TBA'}</p>
                </div>
            </div>
        `;
    });
}

function changeMonth(delta) {
    currentDate.setMonth(currentDate.getMonth() + delta);
    renderCalendar();
}
