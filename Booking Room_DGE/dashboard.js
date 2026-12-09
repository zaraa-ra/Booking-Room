const $ = id => document.getElementById(id);

const rooms = [ "Ruang Meeting AI Lab", "Ruang Meeting Lantai 12B", "Ruang Rapat Rokan Lt. 20, Tower Pertamax, Grha Pertamina", "Ruang Rapat Merdeka", "Ruang Meeting Utama", "Ruang Diskusi Digital" ];

const ROOM_CAPACITY = rooms.length;

const ACTIVE_STATUSES = [ "Disetujui", "Menunggu" ];

let allBookings = [];

let selectedDate = new Date;

selectedDate.setHours(0, 0, 0, 0);

let calendarDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);

let toastTimer;

function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function dateFromKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function formatDate(date, options = {}) {
    return new Intl.DateTimeFormat("id-ID", options).format(date);
}

function timeText(time) {
    return String(time || "").slice(0, 5).replace(":", ".");
}

function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
}

function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3e3);
}

function normalizeStatus(value) {
    const status = String(value || "").toLowerCase();
    if (status.includes("tolak") || status.includes("reject")) {
        return "Ditolak";
    }
    if (status.includes("setuju") || status.includes("approved")) {
        return "Disetujui";
    }
    if (status.includes("menunggu") || status.includes("pending")) {
        return "Menunggu";
    }
    return value || "Menunggu";
}

function statusClass(status) {
    const normalized = normalizeStatus(status);
    if (normalized === "Disetujui") return "approved";
    if (normalized === "Menunggu") return "pending";
    return "rejected";
}

function bookingDate(item) {
    return String(item.booking_date || item.date || "").slice(0, 10);
}

function bookingTitle(item) {
    return item.title || item.meeting_title || "Rapat tanpa judul";
}

function bookingRoom(item) {
    return item.room || item.room_name || "Ruang belum ditentukan";
}

function bookingRequester(item) {
    return item.requester_name || item.full_name || item.user_email || item.email || "Pemohon";
}

function bookingStatus(item) {
    return normalizeStatus(item.status);
}

function isActive(item) {
    return ACTIVE_STATUSES.includes(bookingStatus(item));
}

function bookingTime(item) {
    return `${timeText(item.start_time)}–${timeText(item.end_time)}`;
}

function getBookingsForDate(date) {
    const key = typeof date === "string" ? date : localDateKey(date);
    return allBookings.filter(item => bookingDate(item) === key);
}

async function loadProfile() {
    const defaultName = "Pengguna";
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        setText("profileName", defaultName);
        setText("profileEmail", "Supabase belum dikonfigurasi");
        setText("welcomeTitle", `Selamat datang, ${defaultName}`);
        return;
    }
    try {
        const {data: data, error: error} = await supabaseClient.auth.getUser();
        if (error) throw error;
        if (!data.user) {
            window.location.replace("index.html");
            return;
        }
        const user = data.user;
        const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || defaultName;
        setText("profileName", name);
        setText("profileEmail", user.email || "");
        setText("welcomeTitle", `Selamat datang, ${name}`);
        setText("avatar", name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase());
    } catch (error) {
        console.error("Gagal memuat profil:", error);
        setText("profileEmail", "Profil tidak tersedia");
    }
}

async function loadBookings() {
    if (typeof supabaseClient === "undefined" || !supabaseClient.from) {
        showToast("Supabase belum terhubung.");
        renderAll();
        return;
    }
    const {data: data, error: error} = await supabaseClient.from("bookings").select("*").order("booking_date", {
        ascending: true
    }).order("start_time", {
        ascending: true
    });
    if (error) {
        console.error("Gagal mengambil data booking:", error);
        showToast("Booking gagal dimuat. Periksa tabel dan izin Supabase.");
        renderAll();
        return;
    }
    allBookings = (data || []).map(item => ({
        ...item,
        status: normalizeStatus(item.status)
    }));
    populateRoomFilter();
    renderAll();
}

function populateRoomFilter() {
    const select = $("roomFilter");
    if (!select) return;
    const previousValue = select.value;
    select.innerHTML = '<option value="">Semua Ruangan</option>';
    const databaseRooms = allBookings.map(bookingRoom).filter(Boolean);
    const uniqueRooms = [ ...new Set([ ...rooms, ...databaseRooms ]) ];
    uniqueRooms.forEach(room => {
        const option = document.createElement("option");
        option.value = room;
        option.textContent = room;
        select.appendChild(option);
    });
    select.value = previousValue;
}

function renderStats() {
    const todayKey = localDateKey(new Date);
    const todayBookings = getBookingsForDate(todayKey);
    const approved = todayBookings.filter(item => bookingStatus(item) === "Disetujui").length;
    const pending = todayBookings.filter(item => bookingStatus(item) === "Menunggu").length;
    const occupiedRooms = new Set(todayBookings.filter(isActive).map(bookingRoom));
    setText("totalRooms", rooms.length);
    setText("totalRoomsSmall", rooms.length);
    setText("todayBookings", todayBookings.length);
    setText("approvedCount", approved);
    setText("pendingCount", pending);
    setText("pendingTotal", allBookings.filter(item => bookingStatus(item) === "Menunggu").length);
    setText("availableRooms", Math.max(0, rooms.length - occupiedRooms.size));
}

function renderScheduleTable() {
    const body = $("scheduleTableBody");
    if (!body) return;
    const search = ($("scheduleSearch")?.value || "").trim().toLowerCase();
    const selectedRoom = $("roomFilter")?.value || "";
    const selectedStatus = $("statusFilter")?.value || "";
    const key = localDateKey(selectedDate);
    const filtered = getBookingsForDate(key).filter(item => {
        const searchable = [ bookingTitle(item), bookingRequester(item), bookingRoom(item) ].join(" ").toLowerCase();
        return (!selectedRoom || bookingRoom(item) === selectedRoom) && (!selectedStatus || bookingStatus(item) === selectedStatus) && searchable.includes(search);
    });
    body.innerHTML = "";
    filtered.forEach(item => {
        const row = document.createElement("tr");
        const values = [ bookingTitle(item), `${formatDate(dateFromKey(bookingDate(item)), {
            day: "2-digit",
            month: "short",
            year: "numeric"
        })} · ${bookingTime(item)}`, bookingRoom(item), bookingRequester(item) ];
        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });
        const statusCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = `status ${statusClass(item.status)}`;
        badge.textContent = bookingStatus(item);
        statusCell.appendChild(badge);
        row.appendChild(statusCell);
        body.appendChild(row);
    });
    if ($("scheduleEmpty")) {
        $("scheduleEmpty").hidden = filtered.length > 0;
    }
    setText("scheduleSummary", `${filtered.length} booking pada ${formatDate(selectedDate, {
        day: "numeric",
        month: "long",
        year: "numeric"
    })}`);
    setText("currentDate", formatDate(new Date, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }));
}

function renderAvailableRooms() {
    const body = $("availableTableBody");
    if (!body) return;
    body.innerHTML = "";
    const todayKey = localDateKey(new Date);
    const nowTime = (new Date).toTimeString().slice(0, 5);
    rooms.forEach(room => {
        const roomBookings = allBookings.filter(item => bookingDate(item) === todayKey && bookingRoom(item) === room && isActive(item));
        const ongoing = roomBookings.find(item => String(item.start_time).slice(0, 5) <= nowTime && String(item.end_time).slice(0, 5) > nowTime);
        const next = roomBookings.filter(item => String(item.start_time).slice(0, 5) > nowTime).sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)))[0];
        const row = document.createElement("tr");
        const roomCell = document.createElement("td");
        roomCell.textContent = room;
        const scheduleCell = document.createElement("td");
        scheduleCell.textContent = ongoing ? `Sedang digunakan · ${bookingTime(ongoing)}` : next ? `Berikutnya ${bookingTime(next)}` : "Tidak ada booking aktif";
        const actionCell = document.createElement("td");
        const button = document.createElement("button");
        button.className = "outline-button";
        button.textContent = "Booking";
        button.addEventListener("click", () => {
            sessionStorage.setItem("selectedRoom", room);
            window.location.href = "booking-baru.html";
        });
        actionCell.appendChild(button);
        row.append(roomCell, scheduleCell, actionCell);
        body.appendChild(row);
    });
    setText("availableSummary", "Status ruangan berdasarkan data booking hari ini");
}

function renderUpcomingBookings() {
    const container = $("upcomingBookings");
    if (!container) return;
    container.innerHTML = "";
    const todayKey = localDateKey(new Date);
    const upcoming = allBookings.filter(item => bookingDate(item) >= todayKey && isActive(item)).sort((a, b) => {
        const dateA = `${bookingDate(a)}${a.start_time || ""}`;
        const dateB = `${bookingDate(b)}${b.start_time || ""}`;
        return dateA.localeCompare(dateB);
    }).slice(0, 5);
    upcoming.forEach(item => {
        const card = document.createElement("article");
        card.className = "upcoming-card";
        const top = document.createElement("div");
        top.className = "upcoming-top";
        const date = document.createElement("strong");
        date.textContent = formatDate(dateFromKey(bookingDate(item)), {
            day: "numeric",
            month: "short"
        });
        const badge = document.createElement("span");
        badge.className = `status ${statusClass(item.status)}`;
        badge.textContent = bookingStatus(item);
        top.append(date, badge);
        const title = document.createElement("h4");
        title.textContent = bookingTitle(item);
        const time = document.createElement("p");
        time.textContent = bookingTime(item);
        const room = document.createElement("p");
        room.textContent = bookingRoom(item);
        card.append(top, title, time, room);
        container.appendChild(card);
    });
    if (!container.children.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = "Belum ada booking mendatang.";
        container.appendChild(empty);
    }
}

function renderCalendar() {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    setText("calendarMonth", formatDate(calendarDate, {
        month: "long",
        year: "numeric"
    }));
    const firstDay = new Date(year, month, 1);
    const mondayOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - mondayOffset);
    const container = $("calendarDays");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 42; i++) {
        const date = new Date(gridStart);
        date.setDate(gridStart.getDate() + i);
        const key = localDateKey(date);
        const dayBookings = getBookingsForDate(key).filter(isActive);
        const occupiedRooms = new Set(dayBookings.map(bookingRoom));
        const full = occupiedRooms.size >= ROOM_CAPACITY;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        button.textContent = date.getDate();
        button.title = full ? `Penuh · ${dayBookings.length} booking aktif` : `Tersedia · ${ROOM_CAPACITY - occupiedRooms.size} ruangan belum terpakai`;
        button.setAttribute("aria-label", `${formatDate(date, {
            day: "numeric",
            month: "long",
            year: "numeric"
        })}, ${full ? "penuh" : "tersedia"}`);
        if (date.getMonth() !== month) {
            button.classList.add("other-month");
        }
        if (key === localDateKey(new Date)) {
            button.classList.add("today");
        }
        if (key === localDateKey(selectedDate)) {
            button.classList.add("selected");
        }
        button.classList.add(full ? "calendar-full" : "calendar-available");
        if (dayBookings.length > 0) {
            button.classList.add("has-booking");
        }
        button.addEventListener("click", () => {
            selectedDate = dateFromKey(key);
            calendarDate = new Date(date.getFullYear(), date.getMonth(), 1);
            if ($("scheduleDate")) {
                $("scheduleDate").value = key;
            }
            renderCalendar();
            renderScheduleTable();
        });
        container.appendChild(button);
    }
}

function renderAll() {
    renderStats();
    renderCalendar();
    renderScheduleTable();
    renderAvailableRooms();
    renderUpcomingBookings();
}

function updateClock() {
    setText("currentTime", new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).format(new Date));
}

$("scheduleSearch")?.addEventListener("input", renderScheduleTable);

$("roomFilter")?.addEventListener("change", renderScheduleTable);

$("statusFilter")?.addEventListener("change", renderScheduleTable);

$("scheduleDate")?.addEventListener("change", () => {
    const value = $("scheduleDate").value;
    if (!value) return;
    selectedDate = dateFromKey(value);
    calendarDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    renderCalendar();
    renderScheduleTable();
});

$("prevMonth")?.addEventListener("click", () => {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1);
    renderCalendar();
});

$("nextMonth")?.addEventListener("click", () => {
    calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1);
    renderCalendar();
});

$("todayButton")?.addEventListener("click", () => {
    selectedDate = new Date;
    selectedDate.setHours(0, 0, 0, 0);
    calendarDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    if ($("scheduleDate")) {
        $("scheduleDate").value = localDateKey(selectedDate);
    }
    renderCalendar();
    renderScheduleTable();
});

$("newBookingButton")?.addEventListener("click", () => {
    window.location.href = "booking-baru.html";
});

$("notificationButton")?.addEventListener("click", () => {
    showToast("Belum ada notifikasi baru.");
});

$("profileButton")?.addEventListener("click", () => {
    const menu = $("profileMenu");
    if (menu) {
        menu.hidden = !menu.hidden;
    }
});

document.addEventListener("click", event => {
    const profileButton = $("profileButton");
    const profileMenu = $("profileMenu");
    if (profileButton && profileMenu && !profileButton.contains(event.target) && !profileMenu.contains(event.target)) {
        profileMenu.hidden = true;
    }
});

$("profileInfoButton")?.addEventListener("click", () => {
    showToast(`Akun: ${$("profileEmail")?.textContent || ""}`);
    if ($("profileMenu")) {
        $("profileMenu").hidden = true;
    }
});

$("logoutButton")?.addEventListener("click", async () => {
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        window.location.href = "index.html";
        return;
    }
    try {
        const {error: error} = await supabaseClient.auth.signOut();
        if (error) throw error;
        window.location.replace("index.html");
    } catch (error) {
        console.error("Logout gagal:", error);
        showToast("Logout gagal. Coba kembali.");
    }
});

$("mobileMenu")?.addEventListener("click", () => {
    $("sidebar")?.classList.toggle("open");
});

if ($("scheduleDate")) {
    $("scheduleDate").value = localDateKey(selectedDate);
}

setText("footerYear", (new Date).getFullYear());

updateClock();

loadProfile();

loadBookings();

setInterval(updateClock, 3e4);
