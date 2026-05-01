checkAuth();

let userLocation = null;

// Initialize dashboard
async function initDashboard() {
    // Show loading skeletons
    document.getElementById('recommended-events').innerHTML = renderSkeleton(3);
    document.getElementById('upcoming-events').innerHTML = renderSkeleton(3);

    // Initialize location
    const banner = document.getElementById('location-banner');
    if (banner) LocationService.renderLocationBanner(banner, { loading: true });
    userLocation = await LocationService.init();
    if (banner) LocationService.renderLocationBanner(banner, userLocation);

    // Listen for location changes
    window.addEventListener('locationChanged', async (e) => {
        userLocation = e.detail;
        LocationService.renderLocationBanner(
            document.getElementById('location-banner'),
            userLocation
        );
        await loadDashboard();
    });

    await loadDashboard();
}

async function loadDashboard() {
    try {
        // Build endpoint with location params if available
        let endpoint = '/events?status=upcoming';
        if (userLocation && userLocation.lat && userLocation.lng) {
            endpoint += `&lat=${userLocation.lat}&lng=${userLocation.lng}&radius=50`;
        }

        const events = await apiFetch(endpoint);
        const upcomingEventsContainer = document.getElementById('upcoming-events');
        const recommendedEventsContainer = document.getElementById('recommended-events');

        if (!events || events.length === 0) {
            recommendedEventsContainer.innerHTML = renderEmptyState(
                'No events available nearby',
                'Check back later or explore all events.',
                'explore'
            );
            upcomingEventsContainer.innerHTML = renderEmptyState(
                'No upcoming events',
                'New events are added regularly. Stay tuned!',
                'event_busy'
            );
            return;
        }

        // Recommended: featured events first, or closest events
        const featured = events.filter(e => e.featured);
        const recommended = featured.length >= 3 ? featured.slice(0, 3) : events.slice(0, 3);

        // Render Recommended Cards
        recommendedEventsContainer.innerHTML = '';
        recommended.forEach((event, index) => {
            const distanceLabel = event.distance !== undefined
                ? `<span class="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full"><span class="material-icons-round text-xs">near_me</span>${LocationService.formatDistance(event.distance)}</span>`
                : '';

            const dateStr = new Date(event.date).toLocaleDateString(undefined, {
                weekday: 'short', month: 'short', day: 'numeric'
            });

            const card = `
                <div class="group relative bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-lg border border-slate-100 dark:border-slate-800 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col h-full animate-fadeIn stagger-${index + 1}" onclick="window.location.href='event-details.html?id=${event._id}'">
                    <div class="relative h-48 sm:h-56 overflow-hidden">
                        <img src="${event.bannerImage || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80'}" 
                             class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                             alt="${event.title}"
                             onerror="this.src='https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80'">
                        <div class="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>
                        <div class="absolute top-4 left-4">
                            <span class="px-3 py-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur text-primary text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm">${event.category}</span>
                        </div>
                        ${event.featured ? '<div class="absolute top-4 right-4"><span class="px-2 py-1 bg-amber-400 text-amber-900 text-[10px] font-bold uppercase rounded-md shadow-sm">Featured</span></div>' : ''}
                    </div>
                    <div class="p-5 flex-1 flex flex-col">
                        <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs font-medium mb-2">
                            <span class="material-icons-round text-sm">event</span>
                            ${dateStr} • ${event.startTime || ''}
                        </div>
                        <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2 line-clamp-2">${event.title}</h3>
                        <div class="mt-auto flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 text-sm">
                            <div class="flex items-center gap-1 truncate">
                                <span class="material-icons-round text-primary text-sm">location_on</span>
                                <span class="truncate">${event.venue || event.city || 'TBA'}</span>
                            </div>
                            ${distanceLabel}
                        </div>
                    </div>
                </div>
            `;
            recommendedEventsContainer.innerHTML += card;
        });

        // Render Upcoming Events (compact cards)
        upcomingEventsContainer.innerHTML = '';
        events.forEach((event, index) => {
            const distanceLabel = event.distance !== undefined
                ? `<span class="text-[10px] font-medium text-green-600 bg-green-50 px-1.5 py-0.5 rounded">${LocationService.formatDistance(event.distance)}</span>`
                : '';

            const card = `
                <div class="bg-white dark:bg-slate-900 p-4 rounded-xl flex gap-4 border border-slate-200 dark:border-slate-800 hover:border-primary/40 hover:shadow-md dark:hover:border-primary/40 transition-all duration-200 cursor-pointer shadow-sm animate-fadeIn" onclick="window.location.href='event-details.html?id=${event._id}'">
                    <div class="w-24 h-24 rounded-lg overflow-hidden flex-shrink-0 relative">
                        <img src="${event.bannerImage || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=200&q=80'}" 
                             class="w-full h-full object-cover" alt="${event.title}"
                             onerror="this.src='https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=200&q=80'">
                        <div class="absolute bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 py-1 text-center backdrop-blur-sm">
                            <p class="text-[10px] font-bold uppercase text-slate-900 dark:text-white">${new Date(event.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</p>
                        </div>
                    </div>
                    <div class="flex-1 flex flex-col justify-center min-w-0">
                        <span class="text-[10px] font-bold text-primary uppercase tracking-widest mb-1">${event.category}</span>
                        <h4 class="font-bold text-base text-slate-900 dark:text-slate-100 leading-snug mb-1 line-clamp-2">${event.title}</h4>
                        <div class="flex items-center gap-2">
                            <p class="text-slate-500 dark:text-slate-400 text-xs truncate">${event.venue || event.city || 'TBA'}</p>
                            ${distanceLabel}
                        </div>
                    </div>
                    <div class="flex items-center flex-shrink-0">
                        <span class="material-icons-round text-slate-300">chevron_right</span>
                    </div>
                </div>
            `;
            upcomingEventsContainer.innerHTML += card;
        });

    } catch (err) {
        console.error('Dashboard load error:', err);
        showToast('Failed to load events. Please try again.', 'error');
        document.getElementById('recommended-events').innerHTML = renderEmptyState(
            'Unable to load events',
            'Please check your connection and try again.',
            'cloud_off'
        );
        document.getElementById('upcoming-events').innerHTML = '';
    }
}

function filterCategory(cat) {
    if (cat === 'All') {
        window.location.href = 'explore.html';
    } else {
        window.location.href = `explore.html?category=${cat}`;
    }
}

// Initialize on load
initDashboard();
