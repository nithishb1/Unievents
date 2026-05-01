checkAuth();

// State
let currentView = 'dashboard';

// Init
document.addEventListener('DOMContentLoaded', () => {
    loadAdminProfile();
    renderView('dashboard');
});

async function loadAdminProfile() {
    try {
        const user = await apiFetch('/auth/me');
        if (user.role !== 'admin') {
            window.location.href = 'dashboard.html';
            return;
        }
        document.getElementById('admin-name').innerText = user.name;
    } catch (err) {
        console.error(err);
    }
}

// Navigation Handler
function renderView(view) {
    currentView = view;
    document.querySelectorAll('.sidebar-link').forEach(el => el.classList.remove('active', 'bg-primary-50', 'text-primary-700', 'border-primary-600'));
    const navEl = document.getElementById(`nav-${view}`);
    if (navEl) navEl.classList.add('active');

    const titles = {
        'dashboard': 'Dashboard Overview',
        'add-event': 'Create New Event',
        'manage-events': 'Manage Events',
        'analytics': 'Analytics & Reports'
    };
    document.getElementById('page-title').innerText = titles[view];

    const container = document.getElementById('content-area');

    if (view === 'dashboard') renderDashboard(container);
    else if (view === 'add-event') renderAddEventForm(container);
    else if (view === 'manage-events') renderManageEvents(container);
    else if (view === 'analytics') renderAnalytics(container);
}

// --- Dashboard View ---
async function renderDashboard(container) {
    container.innerHTML = renderSpinner('Loading dashboard...');

    try {
        const stats = await apiFetch('/admin/analytics');

        container.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-fadeIn">
                ${statCard('Total Events', stats.totalEvents, 'event', 'text-blue-600', 'bg-blue-50', 'from-blue-500 to-blue-600')}
                ${statCard('Upcoming', stats.upcomingEvents, 'upcoming', 'text-purple-600', 'bg-purple-50', 'from-purple-500 to-purple-600')}
                ${statCard('Completed', stats.completedEvents, 'check_circle', 'text-green-600', 'bg-green-50', 'from-green-500 to-green-600')}
                ${statCard('Total Registrations', stats.totalRegistrations, 'group', 'text-orange-600', 'bg-orange-50', 'from-orange-500 to-orange-600')}
            </div>

            <div class="bg-white rounded-xl border border-slate-200 p-6 shadow-sm mt-6 animate-fadeIn">
                <h3 class="font-bold text-lg mb-4">Quick Actions</h3>
                <div class="flex gap-4 flex-wrap">
                    <button onclick="renderView('add-event')" class="flex items-center gap-2 px-5 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-all shadow-md shadow-primary-500/20 font-medium">
                        <span class="material-icons-round text-xl">add</span> Create Event
                    </button>
                    <button onclick="renderView('manage-events')" class="flex items-center gap-2 px-5 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-all font-medium">
                        <span class="material-icons-round text-xl">list</span> View All Events
                    </button>
                    <button onclick="renderView('analytics')" class="flex items-center gap-2 px-5 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-all font-medium">
                        <span class="material-icons-round text-xl">analytics</span> View Analytics
                    </button>
                </div>
            </div>
        `;
    } catch (err) {
        container.innerHTML = `
            <div class="text-center py-16">
                <span class="material-icons-round text-4xl text-red-300 mb-2">error_outline</span>
                <p class="text-red-500 font-medium">Failed to load dashboard</p>
                <p class="text-sm text-slate-500 mt-1">${err.message}</p>
                <button onclick="renderDashboard(document.getElementById('content-area'))" class="mt-4 text-primary-600 font-bold hover:underline">Retry</button>
            </div>
        `;
    }
}

function statCard(title, value, icon, colorClass, bgClass) {
    return `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between hover:shadow-md transition-shadow">
            <div>
                <p class="text-sm font-medium text-slate-500 mb-1">${title}</p>
                <h3 class="text-3xl font-bold text-slate-900">${value}</h3>
            </div>
            <div class="w-14 h-14 ${bgClass} ${colorClass} rounded-2xl flex items-center justify-center">
                <span class="material-icons-round text-2xl">${icon}</span>
            </div>
        </div>
    `;
}

// --- Add Event Form ---
function renderAddEventForm(container, eventData = null) {
    const isEdit = !!eventData;
    container.innerHTML = `
        <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-fadeIn">
            <div class="p-6 md:p-8">
                <form id="event-form" onsubmit="handleEventSubmit(event, '${isEdit ? eventData._id : ''}')" class="space-y-8 max-w-4xl mx-auto">
                    
                    <!-- Basic Info -->
                    <div>
                        <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide mb-4 flex items-center gap-2">
                            <span class="material-icons-round text-primary-500 text-lg">info</span> Basic Information
                        </h3>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="md:col-span-2">
                                <label class="block text-sm font-medium text-slate-700 mb-1">Event Title *</label>
                                <input type="text" name="title" required class="w-full rounded-lg border-slate-300 focus:ring-primary-500 focus:border-primary-500" value="${eventData?.title || ''}" placeholder="Enter event title">
                            </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm font-medium text-slate-700 mb-1">Description *</label>
                                <textarea name="description" rows="4" required class="w-full rounded-lg border-slate-300 focus:ring-primary-500 focus:border-primary-500" placeholder="Describe the event...">${eventData?.description || ''}</textarea>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Category *</label>
                                <select name="category" class="w-full rounded-lg border-slate-300 focus:ring-primary-500 focus:border-primary-500">
                                    <option value="Workshop">Workshop</option>
                                    <option value="Seminar">Seminar</option>
                                    <option value="Hackathon">Hackathon</option>
                                    <option value="Conference">Conference</option>
                                    <option value="Tech Talk">Tech Talk</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Key Domains</label>
                                <input type="text" name="domain" placeholder="e.g. AI, Web Dev, IoT" class="w-full rounded-lg border-slate-300 focus:ring-primary-500 focus:border-primary-500" value="${eventData?.domain ? eventData.domain.join(', ') : ''}">
                            </div>
                        </div>
                    </div>

                    <hr class="border-slate-100">

                    <!-- Date & Location -->
                    <div>
                        <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide mb-4 flex items-center gap-2">
                            <span class="material-icons-round text-primary-500 text-lg">calendar_today</span> Date, Time & Location
                        </h3>
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                                <input type="date" name="date" required class="w-full rounded-lg border-slate-300" value="${eventData?.date ? new Date(eventData.date).toISOString().split('T')[0] : ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Start Time *</label>
                                <input type="time" name="startTime" required class="w-full rounded-lg border-slate-300" value="${eventData?.startTime || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">End Time *</label>
                                <input type="time" name="endTime" required class="w-full rounded-lg border-slate-300" value="${eventData?.endTime || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Mode</label>
                                <select name="mode" class="w-full rounded-lg border-slate-300">
                                    <option value="Offline">Offline</option>
                                    <option value="Online">Online</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Venue *</label>
                                <input type="text" name="venue" required class="w-full rounded-lg border-slate-300" placeholder="Room No. or Meeting Link" value="${eventData?.venue || eventData?.meetingLink || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">City</label>
                                <input type="text" name="city" class="w-full rounded-lg border-slate-300" placeholder="e.g. Hyderabad" value="${eventData?.city || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">State</label>
                                <input type="text" name="state" class="w-full rounded-lg border-slate-300" placeholder="e.g. Telangana" value="${eventData?.state || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Latitude</label>
                                <input type="number" step="any" name="latitude" class="w-full rounded-lg border-slate-300" placeholder="Auto-detected" value="${eventData?.latitude || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Longitude</label>
                                <input type="number" step="any" name="longitude" class="w-full rounded-lg border-slate-300" placeholder="Auto-detected" value="${eventData?.longitude || ''}">
                            </div>
                        </div>
                    </div>

                    <hr class="border-slate-100">

                    <!-- Organizer -->
                    <div>
                        <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide mb-4 flex items-center gap-2">
                            <span class="material-icons-round text-primary-500 text-lg">person</span> Organizer Details
                        </h3>
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Name *</label>
                                <input type="text" name="organizerName" required class="w-full rounded-lg border-slate-300" value="${eventData?.organizerName || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Email</label>
                                <input type="email" name="organizerEmail" class="w-full rounded-lg border-slate-300" value="${eventData?.organizerEmail || ''}">
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Contact</label>
                                <input type="text" name="organizerContact" placeholder="Phone or Links" class="w-full rounded-lg border-slate-300" value="${eventData?.organizerContact || ''}">
                            </div>
                        </div>
                    </div>

                    <hr class="border-slate-100">

                    <!-- Media & Settings -->
                    <div>
                        <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide mb-4 flex items-center gap-2">
                            <span class="material-icons-round text-primary-500 text-lg">image</span> Media & Settings
                        </h3>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Banner Image URL</label>
                                <input type="url" name="bannerImage" placeholder="https://..." class="w-full rounded-lg border-slate-300" value="${eventData?.bannerImage || ''}">
                                <p class="text-xs text-slate-500 mt-1">Direct image link (e.g., Unsplash)</p>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-slate-700 mb-1">Max Participants</label>
                                <input type="number" name="maxParticipants" class="w-full rounded-lg border-slate-300" placeholder="e.g. 100" value="${eventData?.maxParticipants || ''}">
                            </div>
                            <div class="flex items-center gap-3">
                                <input type="checkbox" name="featured" id="featured" class="rounded border-slate-300 text-primary-600 focus:ring-primary-500" ${eventData?.featured ? 'checked' : ''}>
                                <label for="featured" class="text-sm font-medium text-slate-700">Mark as Featured Event</label>
                            </div>
                        </div>
                    </div>

                    <div class="flex justify-end gap-3 pt-4 border-t border-slate-100">
                        <button type="button" onclick="renderView('manage-events')" class="px-6 py-2.5 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition-all">Cancel</button>
                        <button type="submit" id="submit-event-btn" class="px-6 py-2.5 bg-primary-600 text-white rounded-lg font-bold hover:bg-primary-700 shadow-lg shadow-primary-500/20 transition-all flex items-center gap-2">
                            <span class="material-icons-round text-lg">${isEdit ? 'edit' : 'publish'}</span>
                            ${isEdit ? 'Update Event' : 'Publish Event'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;

    if (eventData) {
        const catSelect = document.querySelector('select[name="category"]');
        if (catSelect) catSelect.value = eventData.category;
        const modeSelect = document.querySelector('select[name="mode"]');
        if (modeSelect) modeSelect.value = eventData.mode;
    }
}

async function handleEventSubmit(e, id) {
    e.preventDefault();
    const form = e.target;
    const submitBtn = document.getElementById('submit-event-btn');
    
    // Show loading state
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<div class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Saving...';
    submitBtn.disabled = true;

    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    // Normalize data
    if (data.domain) data.domain = data.domain.split(',').map(s => s.trim()).filter(Boolean);
    else data.domain = [];
    
    data.tags = [];
    data.featured = formData.has('featured');
    
    if (data.mode === 'Online') data.meetingLink = data.venue;
    if (data.latitude) data.latitude = parseFloat(data.latitude);
    if (data.longitude) data.longitude = parseFloat(data.longitude);
    if (data.maxParticipants) data.maxParticipants = parseInt(data.maxParticipants);

    // Remove empty strings for optional fields
    Object.keys(data).forEach(key => {
        if (data[key] === '') delete data[key];
    });

    const method = id ? 'PUT' : 'POST';
    const endpoint = id ? `/admin/events/${id}` : '/admin/events';

    try {
        await apiFetch(endpoint, method, data);
        showToast(`Event ${id ? 'updated' : 'created'} successfully!`, 'success');
        renderView('manage-events');
    } catch (err) {
        showToast(err.message || 'Failed to save event', 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// --- Manage Events ---
async function renderManageEvents(container) {
    container.innerHTML = renderSpinner('Loading events...');

    try {
        const events = await apiFetch('/admin/events');

        if (events.length === 0) {
            container.innerHTML = `
                <div class="text-center py-20 bg-white rounded-xl border border-slate-200 animate-fadeIn">
                    <div class="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span class="material-icons-round text-4xl text-slate-300">event_busy</span>
                    </div>
                    <p class="text-slate-500 font-medium">No events found. Create your first one!</p>
                    <button onclick="renderView('add-event')" class="mt-4 px-6 py-2.5 bg-primary-600 text-white rounded-lg font-bold hover:bg-primary-700 transition-all shadow-md inline-flex items-center gap-2">
                        <span class="material-icons-round">add</span> Create Event
                    </button>
                </div>
            `;
            return;
        }

        const now = new Date();
        let rows = events.map(e => {
            const isUpcoming = new Date(e.date) > now;
            return `
                <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-6 py-4 whitespace-nowrap">
                        <img src="${e.bannerImage || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=100&q=60'}" 
                             class="h-12 w-20 object-cover rounded-lg shadow-sm"
                             onerror="this.src='https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=100&q=60'">
                    </td>
                    <td class="px-6 py-4">
                        <div class="text-sm font-bold text-slate-900">${e.title}</div>
                        <div class="text-xs text-slate-500">${e.category} • ${e.venue || e.city || 'TBA'}</div>
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                        ${new Date(e.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                        ${e.registrationsCount || 0}
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap">
                        <span class="px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${isUpcoming ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}">
                            ${isUpcoming ? 'Upcoming' : 'Completed'}
                        </span>
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button onclick="editEvent('${e._id}')" class="text-primary-600 hover:text-primary-900 font-medium mx-1 px-2 py-1 rounded hover:bg-primary-50 transition-colors">Edit</button>
                        <button onclick="deleteEvent('${e._id}')" class="text-red-600 hover:text-red-900 font-medium mx-1 px-2 py-1 rounded hover:bg-red-50 transition-colors">Delete</button>
                    </td>
                </tr>
            `;
        }).join('');

        container.innerHTML = `
            <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden animate-fadeIn">
                <div class="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                    <p class="text-sm text-slate-500 font-medium">${events.length} event${events.length !== 1 ? 's' : ''} total</p>
                    <button onclick="renderView('add-event')" class="text-sm text-primary-600 font-bold hover:underline flex items-center gap-1">
                        <span class="material-icons-round text-base">add</span> Add New
                    </button>
                </div>
                <div class="overflow-x-auto">
                    <table class="min-w-full divide-y divide-slate-200">
                        <thead class="bg-slate-50">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Image</th>
                                <th class="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Event</th>
                                <th class="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Date</th>
                                <th class="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Registrations</th>
                                <th class="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                                <th class="relative px-6 py-3"><span class="sr-only">Actions</span></th>
                            </tr>
                        </thead>
                        <tbody class="bg-white divide-y divide-slate-200">
                            ${rows}
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        window.tempEvents = events;

    } catch (err) {
        container.innerHTML = `
            <div class="text-center py-16">
                <span class="material-icons-round text-4xl text-red-300 mb-2">error_outline</span>
                <p class="text-red-500 font-medium">Failed to load events</p>
                <button onclick="renderManageEvents(document.getElementById('content-area'))" class="mt-4 text-primary-600 font-bold hover:underline">Retry</button>
            </div>
        `;
    }
}

function editEvent(id) {
    const event = window.tempEvents?.find(e => e._id === id);
    if (event) {
        renderView('add-event');
        setTimeout(() => {
            renderAddEventForm(document.getElementById('content-area'), event);
        }, 50);
    }
}

async function deleteEvent(id) {
    if (!confirm('Are you sure you want to delete this event? This cannot be undone.')) return;

    try {
        await apiFetch(`/admin/events/${id}`, 'DELETE');
        showToast('Event deleted successfully', 'success');
        renderManageEvents(document.getElementById('content-area'));
    } catch (err) {
        showToast(err.message || 'Failed to delete event', 'error');
    }
}

// --- Analytics View ---
async function renderAnalytics(container) {
    container.innerHTML = renderSpinner('Loading analytics...');

    try {
        const [stats, categoryData] = await Promise.all([
            apiFetch('/admin/analytics'),
            apiFetch('/admin/analytics/categories')
        ]);

        container.innerHTML = `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 animate-fadeIn">
                ${statCard('Total Events', stats.totalEvents, 'event', 'text-blue-600', 'bg-blue-50')}
                ${statCard('Upcoming', stats.upcomingEvents, 'upcoming', 'text-purple-600', 'bg-purple-50')}
                ${statCard('Completed', stats.completedEvents, 'check_circle', 'text-green-600', 'bg-green-50')}
                ${statCard('Registrations', stats.totalRegistrations, 'group', 'text-orange-600', 'bg-orange-50')}
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-8 animate-fadeIn">
                <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <h3 class="font-bold mb-4 text-slate-900">Registrations by Category</h3>
                    <div class="h-72">
                        <canvas id="reg-chart"></canvas>
                    </div>
                </div>
                <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                    <h3 class="font-bold mb-4 text-slate-900">Event Distribution</h3>
                    <div class="h-72">
                        <canvas id="cat-chart"></canvas>
                    </div>
                </div>
            </div>
        `;

        // Registrations Bar Chart
        const regCtx = document.getElementById('reg-chart')?.getContext('2d');
        if (regCtx && categoryData.registrations) {
            new Chart(regCtx, {
                type: 'bar',
                data: {
                    labels: categoryData.registrations.map(r => r.category || 'Other'),
                    datasets: [{
                        label: 'Registrations',
                        data: categoryData.registrations.map(r => r.totalRegistrations),
                        backgroundColor: [
                            'rgba(99, 102, 241, 0.8)',
                            'rgba(168, 85, 247, 0.8)',
                            'rgba(236, 72, 153, 0.8)',
                            'rgba(34, 197, 94, 0.8)',
                            'rgba(245, 158, 11, 0.8)'
                        ],
                        borderRadius: 8,
                        borderSkipped: false
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                        x: { grid: { display: false } }
                    }
                }
            });
        }

        // Category Pie Chart
        const catCtx = document.getElementById('cat-chart')?.getContext('2d');
        if (catCtx && categoryData.categories) {
            new Chart(catCtx, {
                type: 'doughnut',
                data: {
                    labels: categoryData.categories.map(c => c.category || 'Other'),
                    datasets: [{
                        data: categoryData.categories.map(c => c.count),
                        backgroundColor: [
                            'rgba(99, 102, 241, 0.9)',
                            'rgba(168, 85, 247, 0.9)',
                            'rgba(236, 72, 153, 0.9)',
                            'rgba(34, 197, 94, 0.9)',
                            'rgba(245, 158, 11, 0.9)'
                        ],
                        borderWidth: 0,
                        hoverOffset: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '60%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { usePointStyle: true, padding: 16, font: { size: 12 } }
                        }
                    }
                }
            });
        }

    } catch (err) {
        container.innerHTML = `
            <div class="text-center py-16">
                <p class="text-red-500 font-medium">Failed to load analytics</p>
                <button onclick="renderAnalytics(document.getElementById('content-area'))" class="mt-4 text-primary-600 font-bold hover:underline">Retry</button>
            </div>
        `;
    }
}
