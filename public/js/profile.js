checkAuth();

async function loadProfile() {
    try {
        const user = await apiFetch('/auth/me');

        document.getElementById('profile-name').innerText = user.name;
        document.getElementById('profile-dept').innerText = user.department || 'General Student';
        document.getElementById('profile-role').innerText = user.role === 'admin' ? 'Administrator' : 'Student';

        const interestsContainer = document.getElementById('profile-interests');
        interestsContainer.innerHTML = '';
        if (user.interests && user.interests.length > 0) {
            user.interests.forEach(interest => {
                interestsContainer.innerHTML += `<span class="px-4 py-1.5 bg-primary/10 dark:bg-primary/20 text-primary text-sm font-medium rounded-full">${interest}</span>`;
            });
        } else {
            interestsContainer.innerHTML = '<span class="text-xs text-slate-400">No interests added.</span>';
        }

        const savedContainer = document.getElementById('saved-events-list');
        savedContainer.innerHTML = '';

        if (user.savedEvents && user.savedEvents.length > 0) {
            user.savedEvents.forEach(event => {
                // Determine if populated object or just ID (depends on backend populate)
                // Backend controller uses .populate('savedEvents'), so it should be objects
                const card = `
                    <div class="bg-white dark:bg-slate-800/50 p-4 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700/50 flex items-center gap-4 cursor-pointer" onclick="window.location.href='event-details.html?id=${event._id}'">
                        <div class="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0">
                            <img src="${event.image || 'https://via.placeholder.com/150'}" class="w-full h-full object-cover">
                        </div>
                        <div class="flex-1">
                            <h4 class="font-bold text-sm line-clamp-1">${event.title}</h4>
                            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${new Date(event.date).toLocaleDateString()}</p>
                        </div>
                        <button class="text-primary">
                            <span class="material-icons">bookmark</span>
                        </button>
                    </div>
                `;
                savedContainer.innerHTML += card;
            });
        } else {
            savedContainer.innerHTML = '<div class="text-center text-slate-400">No saved events.</div>';
        }

    } catch (err) {
        console.error(err);
    }
}

loadProfile();
