const storageKey = 'pajendario-app-state-v1';

let deferredPrompt = null;
const state = loadState();
const countValue = document.getElementById('countValue');
const increaseBtn = document.getElementById('increase');
const decreaseBtn = document.getElementById('decrease');
const statusText = document.getElementById('statusText');
const currentStreakEl = document.getElementById('currentStreak');
const bestStreakEl = document.getElementById('bestStreak');
const headerStreakEl = document.getElementById('headerStreak');
const monthTitle = document.getElementById('monthTitle');
const calendarGrid = document.getElementById('calendarGrid');
const tabs = document.querySelectorAll('.tab');
const installBtn = document.getElementById('installBtn');

function loadState() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        return saved || { history: {}, bestStreak: 0 };
    } catch {
        return { history: {}, bestStreak: 0 };
    }
}

function saveState() {
    localStorage.setItem(storageKey, JSON.stringify(state));
}

function formatDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function ensureTodayEntry() {
    const todayKey = formatDateKey(new Date());
    if (!state.history[todayKey]) {
        const yesterdayKey = formatDateKey(new Date(Date.now() - 86400000));
        const yesterday = state.history[yesterdayKey];
        const missed = Boolean(yesterday && (yesterday.status === 'active' || yesterday.streak > 0));
        state.history[todayKey] = {
            count: 0,
            streak: 0,
            status: missed ? 'missed' : 'none',
            updatedAt: Date.now()
        };
        saveState();
    }
}

function getTodayRecord() {
    ensureTodayEntry();
    return state.history[formatDateKey(new Date())];
}

function updateBestStreak(record) {
    if (record.streak > state.bestStreak) {
        state.bestStreak = record.streak;
    }
}

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(() => {
            console.warn('No se pudo registrar el service worker');
        });
    }
}

function renderHome() {
    const todayRecord = getTodayRecord();
    countValue.textContent = todayRecord.count;
    currentStreakEl.textContent = todayRecord.streak;
    bestStreakEl.textContent = state.bestStreak;
    headerStreakEl.textContent = `🔥 ${todayRecord.streak}`;

    if (todayRecord.status === 'active') {
        statusText.textContent = 'Hoy tienes una racha activa. Sigue así.';
    } else if (todayRecord.status === 'missed') {
        statusText.textContent = 'Perdiste la racha hoy. Empieza de nuevo mañana.';
    } else {
        statusText.textContent = 'Empieza hoy y mantén tu racha.';
    }
}

function renderCalendar() {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const firstWeekDay = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    monthTitle.textContent = today.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    calendarGrid.innerHTML = '';

    const weekDays = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    weekDays.forEach(day => {
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        cell.innerHTML = `<div class="number">${day}</div>`;
        calendarGrid.appendChild(cell);
    });

    for (let i = 0; i < firstWeekDay; i++) {
        const empty = document.createElement('div');
        empty.className = 'day-cell';
        calendarGrid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const key = formatDateKey(date);
        const record = state.history[key];
        const isToday = day === today.getDate();
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        if (isToday) cell.classList.add('today');

        const isFuture = date > today;

        if (record) {
            cell.classList.add(record.status === 'active' ? 'active' : 'missed');
            if (record.status === 'active') {
                cell.innerHTML = `
                    <div class="number">${day}</div>
                    <div class="value">${record.count}</div>
                    <div class="streak"><span class="fire">🔥</span>${record.streak}</div>
                `;
            } else if (record.status === 'missed') {
                cell.innerHTML = `
                    <div class="number">${day}</div>
                    <div class="value">${record.count}</div>
                    <div class="streak"><span class="fire gray">🔥</span>${record.streak}</div>
                `;
            } else {
                cell.innerHTML = `<div class="number">${day}</div><div class="value">${record.count}</div><div class="streak"></div>`;
            }
        } else if (!isFuture) {
            cell.innerHTML = `<div class="number">${day}</div><div class="value">—</div><div class="streak"></div>`;
        } else {
            cell.innerHTML = `<div class="number">${day}</div><div class="value"></div><div class="streak"></div>`;
        }

        calendarGrid.appendChild(cell);
    }
}

increaseBtn.addEventListener('click', () => {
    const todayRecord = getTodayRecord();
    todayRecord.count += 1;
    if (todayRecord.status !== 'active') {
        const yesterdayKey = formatDateKey(new Date(Date.now() - 86400000));
        const yesterday = state.history[yesterdayKey];
        const previousStreak = yesterday && yesterday.status === 'active' ? yesterday.streak : 0;
        todayRecord.streak = previousStreak + 1;
        todayRecord.status = 'active';
    }
    todayRecord.updatedAt = Date.now();
    updateBestStreak(todayRecord);
    saveState();
    renderHome();
    renderCalendar();
});

decreaseBtn.addEventListener('click', () => {
    const todayRecord = getTodayRecord();
    if (todayRecord.count > 0) {
        todayRecord.count -= 1;
        todayRecord.updatedAt = Date.now();
        saveState();
        renderHome();
        renderCalendar();
    }
});

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(btn => btn.classList.remove('active'));
        tab.classList.add('active');
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        document.getElementById(tab.dataset.view).classList.add('active');
    });
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        ensureTodayEntry();
        renderHome();
        renderCalendar();
    }
});

installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) {
        return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
        installBtn.hidden = true;
    }
    deferredPrompt = null;
});

window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    installBtn.hidden = false;
});

window.addEventListener('appinstalled', () => {
    installBtn.hidden = true;
});

registerServiceWorker();
renderHome();
renderCalendar();
