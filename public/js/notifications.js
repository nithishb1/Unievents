checkAuth();

async function loadNotifications() {
    try {
        const notifications = await apiFetch('/notifications');
        const list = document.getElementById('notification-list');
        list.innerHTML = '';

        if (notifications.length === 0) {
            list.innerHTML = '<div class="text-center text-slate-400 mt-10">No new notifications.</div>';
            return;
        }

        notifications.forEach(notif => {
            const isReadClass = notif.read ? 'opacity-60' : '';
            const card = `
                <div class="group relative flex gap-4 p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 ${isReadClass}" onclick="markRead('${notif._id}')">
                    <div class="flex-shrink-0">
                        <div class="w-12 h-12 bg-primary/10 dark:bg-primary/20 rounded-full flex items-center justify-center text-primary">
                            <span class="material-icons">notifications</span>
                        </div>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="flex justify-between items-start mb-1">
                            <h3 class="font-bold text-sm text-slate-900 dark:text-white truncate">${notif.title}</h3>
                            <span class="text-[10px] text-slate-400 font-medium whitespace-nowrap ml-2">${new Date(notif.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p class="text-sm text-slate-600 dark:text-slate-400 leading-snug">${notif.message}</p>
                    </div>
                    ${!notif.read ? '<div class="absolute top-4 right-2 w-2 h-2 bg-teal-accent rounded-full ring-4 ring-white dark:ring-slate-900"></div>' : ''}
                </div>
            `;
            list.innerHTML += card;
        });

    } catch (err) {
        console.error(err);
    }
}

async function markRead(id) {
    try {
        await apiFetch(`/notifications/${id}/read`, 'PUT');
        loadNotifications(); // Refresh
    } catch (err) {
        console.error(err);
    }
}

document.getElementById('mark-all-read').addEventListener('click', async () => {
    try {
        await apiFetch('/notifications/read-all', 'PUT');
        loadNotifications();
    } catch (err) {
        console.error(err);
    }
});

loadNotifications();
