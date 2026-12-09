(() => {
    "use strict";
    const $ = id => document.getElementById(id);
    const ROOMS = [ "Ruang Meeting AI Lab", "Ruang Meeting Lantai 12B", "Ruang Rapat Rokan Lt. 20, Tower Pertamax, Grha Pertamina", "Ruang Rapat Merdeka", "Ruang Meeting Utama", "Ruang Diskusi Digital" ];
    const BUSINESS_START = "08:00";
    const BUSINESS_END = "18:00";
    let allBookings = [];
    let visibleMonth;
    let selectedDate;
    let toastTimer;
    const now = new Date;
    const todayKey = localDateKey(now);
    visibleMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    selectedDate = todayKey;
    function localDateKey(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    function dateFromKey(key) {
        const [y, m, d] = String(key).split("-").map(Number);
        return new Date(y, m - 1, d);
    }
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char]));
    }
    function setText(id, value) {
        const element = $(id);
        if (element) element.textContent = value ?? "";
    }
    function toast(message) {
        const element = $("toast");
        if (!element) return;
        element.textContent = message;
        element.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => element.classList.remove("show"), 3200);
    }
    function normalizeStatus(value) {
        const status = String(value || "").trim().toLowerCase();
        if (status.includes("tolak") || status.includes("reject")) {
            return "Ditolak";
        }
        if (status.includes("setuju") || status.includes("approved")) {
            return "Disetujui";
        }
        if (status.includes("batal") || status.includes("cancel")) {
            return "Dibatalkan";
        }
        if (status.includes("menunggu") || status.includes("pending")) {
            return "Menunggu";
        }
        return value || "Menunggu";
    }
    function roomOf(booking) {
        return booking.room || booking.room_name || "Ruang belum ditentukan";
    }
    function titleOf(booking) {
        return booking.title || booking.meeting_title || "Rapat tanpa judul";
    }
    function requesterOf(booking) {
        return booking.user_email || booking.email || booking.requester_name || booking.user_name || "Pemesan";
    }
    function typeOf(booking) {
        const value = String(booking.meeting_type || "").toLowerCase();
        if (value.includes("online")) return "Online";
        if (value.includes("offline") || value.includes("tatap")) return "Offline";
        return booking.meeting_type || "Tidak ditentukan";
    }
    function dateKeyOf(booking) {
        return String(booking.booking_date || "").slice(0, 10);
    }
    function timeMinutes(value) {
        if (!value) return null;
        const match = String(value).match(/^(\d{1,2}):(\d{2})/);
        if (!match) return null;
        return Number(match[1]) * 60 + Number(match[2]);
    }
    function timeText(value) {
        return String(value || "").slice(0, 5);
    }
    function dateText(key, options = {}) {
        if (!key) return "Tanggal belum ditentukan";
        return dateFromKey(key).toLocaleDateString("id-ID", {
            weekday: options.weekday ? "long" : undefined,
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }
    function statusClass(status) {
        const normalized = normalizeStatus(status);
        if (normalized === "Disetujui") return "tag-approved";
        if (normalized === "Menunggu") return "tag-pending";
        if (normalized === "Ditolak") return "tag-rejected";
        return "tag-other";
    }
    function visibleBookings() {
        const room = $("roomFilter").value;
        const type = $("typeFilter").value;
        return allBookings.filter(booking => {
            if (room !== "all" && roomOf(booking) !== room) return false;
            if (type !== "all" && typeOf(booking) !== type) return false;
            return true;
        });
    }
    function bookingsForDate(key) {
        return visibleBookings().filter(booking => dateKeyOf(booking) === key).sort((a, b) => String(a.start_time || "").localeCompare(String(b.start_time || "")));
    }
    function approvedForDate(key) {
        return bookingsForDate(key).filter(booking => normalizeStatus(booking.status) === "Disetujui");
    }
    function pendingForDate(key) {
        return bookingsForDate(key).filter(booking => normalizeStatus(booking.status) === "Menunggu");
    }
    function overlaps(a, b) {
        const aStart = timeMinutes(a.start_time);
        const aEnd = timeMinutes(a.end_time);
        const bStart = timeMinutes(b.start_time);
        const bEnd = timeMinutes(b.end_time);
        if ([ aStart, aEnd, bStart, bEnd ].some(value => value === null)) {
            return false;
        }
        return aStart < bEnd && bStart < aEnd;
    }
    function isValidRoomBooking(booking) {
        return ROOMS.includes(roomOf(booking));
    }
    function availabilityForDate(key) {
        const dateBookings = bookingsForDate(key);
        const approved = dateBookings.filter(booking => normalizeStatus(booking.status) === "Disetujui" && isValidRoomBooking(booking) && timeMinutes(booking.start_time) !== null && timeMinutes(booking.end_time) !== null && timeMinutes(booking.start_time) < timeMinutes(booking.end_time));
        const pending = dateBookings.filter(booking => normalizeStatus(booking.status) === "Menunggu");
        const boundaries = new Set([ timeMinutes(BUSINESS_START), timeMinutes(BUSINESS_END) ]);
        approved.forEach(booking => {
            const start = timeMinutes(booking.start_time);
            const end = timeMinutes(booking.end_time);
            if (start !== null && start >= timeMinutes(BUSINESS_START) && start <= timeMinutes(BUSINESS_END)) {
                boundaries.add(start);
            }
            if (end !== null && end >= timeMinutes(BUSINESS_START) && end <= timeMinutes(BUSINESS_END)) {
                boundaries.add(end);
            }
        });
        const sortedBoundaries = [ ...boundaries ].sort((a, b) => a - b);
        let full = false;
        for (let i = 0; i < sortedBoundaries.length - 1; i++) {
            const start = sortedBoundaries[i];
            const end = sortedBoundaries[i + 1];
            if (start >= end) continue;
            const midpoint = (start + end) / 2;
            const occupiedRooms = new Set;
            approved.forEach(booking => {
                const bookingStart = timeMinutes(booking.start_time);
                const bookingEnd = timeMinutes(booking.end_time);
                if (bookingStart <= midpoint && midpoint < bookingEnd) {
                    occupiedRooms.add(roomOf(booking));
                }
            });
            if (ROOMS.every(room => occupiedRooms.has(room))) {
                full = true;
                break;
            }
        }
        const approvedRooms = new Set(approved.map(roomOf));
        return {
            full: full,
            pendingCount: pending.length,
            approvedCount: approved.length,
            occupiedRoomCount: approvedRooms.size,
            hasPending: pending.length > 0
        };
    }
    function renderCalendar() {
        const container = $("calendarDays");
        const label = $("calendarMonth");
        const year = visibleMonth.getFullYear();
        const month = visibleMonth.getMonth();
        label.textContent = visibleMonth.toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric"
        });
        container.innerHTML = "";
        const firstDay = new Date(year, month, 1);
        const mondayOffset = (firstDay.getDay() + 6) % 7;
        const gridStart = new Date(year, month, 1 - mondayOffset);
        for (let i = 0; i < 42; i++) {
            const date = new Date(gridStart);
            date.setDate(gridStart.getDate() + i);
            const key = localDateKey(date);
            const availability = availabilityForDate(key);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "calendar-day";
            button.classList.add(availability.full ? "is-full" : "is-available");
            if (availability.hasPending) button.classList.add("has-pending");
            if (date.getMonth() !== month) button.classList.add("other-month");
            if (key === todayKey) button.classList.add("is-today");
            if (key === selectedDate) button.classList.add("is-selected");
            const statusLabel = availability.full ? "Penuh" : "Tersedia";
            button.innerHTML = `\n        <span class="day-number">${date.getDate()}</span>\n        <span class="day-status">${statusLabel}</span>\n        <span class="day-meta">\n          ${availability.approvedCount} disetujui\n        </span>\n        <span class="day-indicators">\n          ${availability.approvedCount ? '<i class="day-indicator"></i>' : ""}\n          ${availability.hasPending ? '<i class="day-indicator pending"></i>' : ""}\n        </span>\n      `;
            button.title = `${dateText(key)} · ${statusLabel}. ` + `${availability.approvedCount} booking disetujui, ` + `${availability.pendingCount} menunggu.`;
            button.addEventListener("click", () => {
                selectedDate = key;
                renderCalendar();
                renderAgenda();
            });
            container.appendChild(button);
        }
    }
    function renderAgenda() {
        const dateBookings = bookingsForDate(selectedDate);
        const approved = dateBookings.filter(b => normalizeStatus(b.status) === "Disetujui");
        const pending = dateBookings.filter(b => normalizeStatus(b.status) === "Menunggu");
        setText("agendaDate", dateText(selectedDate, {
            weekday: true
        }));
        setText("agendaSummary", `${approved.length} disetujui · ${pending.length} menunggu · ${dateBookings.length} total sesuai filter`);
        setText("agendaCount", `${dateBookings.length} booking`);
        const roomValue = $("roomFilter").value;
        const typeValue = $("typeFilter").value;
        const roomLabel = roomValue === "all" ? "Semua ruangan" : roomValue;
        const typeLabel = typeValue === "all" ? "Semua tipe" : typeValue;
        setText("agendaFilterNote", `Filter aktif: ${roomLabel} · ${typeLabel}`);
        const container = $("agendaList");
        container.innerHTML = "";
        if (!dateBookings.length) {
            container.innerHTML = `\n        <div class="agenda-empty">\n          Tidak ada booking pada tanggal ini sesuai filter yang dipilih.\n        </div>\n      `;
            return;
        }
        dateBookings.forEach(booking => {
            const status = normalizeStatus(booking.status);
            const type = typeOf(booking);
            const item = document.createElement("article");
            item.className = "agenda-item";
            const time = document.createElement("div");
            time.className = "agenda-time";
            time.textContent = `${timeText(booking.start_time) || "—"} – ${timeText(booking.end_time) || "—"} WIB`;
            const main = document.createElement("div");
            main.className = "agenda-main";
            const title = document.createElement("div");
            title.className = "agenda-title";
            title.textContent = titleOf(booking);
            const room = document.createElement("div");
            room.className = "agenda-room";
            room.textContent = `${roomOf(booking)} · ${requesterOf(booking)}`;
            const tags = document.createElement("div");
            tags.className = "agenda-tags";
            const statusTag = document.createElement("span");
            statusTag.className = `agenda-tag ${statusClass(status)}`;
            statusTag.textContent = status;
            const typeTag = document.createElement("span");
            typeTag.className = `agenda-tag ${type === "Online" ? "tag-online" : type === "Offline" ? "tag-offline" : "tag-other"}`;
            typeTag.textContent = type;
            tags.append(statusTag, typeTag);
            main.append(title, room, tags);
            const detailButton = document.createElement("button");
            detailButton.type = "button";
            detailButton.className = "agenda-detail-button";
            detailButton.textContent = "Detail";
            detailButton.addEventListener("click", () => openDetail(booking));
            item.append(time, main, detailButton);
            container.appendChild(item);
        });
    }
    function addDetailField(container, label, value, wide = false) {
        const field = document.createElement("div");
        field.className = `detail-field${wide ? " wide" : ""}`;
        const labelElement = document.createElement("div");
        labelElement.className = "detail-label";
        labelElement.textContent = label;
        const valueElement = document.createElement("div");
        valueElement.className = "detail-value";
        valueElement.textContent = value || "—";
        field.append(labelElement, valueElement);
        container.appendChild(field);
    }
    function openDetail(booking) {
        setText("detailTitle", titleOf(booking));
        const detail = $("bookingDetail");
        detail.innerHTML = "";
        const participants = Array.isArray(booking.participants) ? booking.participants.join(", ") : booking.participants;
        addDetailField(detail, "ID Booking", booking.id);
        addDetailField(detail, "Pemesan", requesterOf(booking));
        addDetailField(detail, "Judul Meeting", titleOf(booking));
        addDetailField(detail, "Ruangan", roomOf(booking));
        addDetailField(detail, "Tanggal", dateText(dateKeyOf(booking)));
        addDetailField(detail, "Jam", `${timeText(booking.start_time)} – ${timeText(booking.end_time)} WIB`);
        addDetailField(detail, "Jenis Rapat", typeOf(booking));
        addDetailField(detail, "Status", normalizeStatus(booking.status));
        addDetailField(detail, "Pihak", participants || "Tidak ada data", true);
        addDetailField(detail, "Tujuan Rapat", booking.purpose, true);
        addDetailField(detail, "Tautan Rapat", booking.meeting_link, true);
        $("bookingModal").hidden = false;
    }
    function closeDetail() {
        $("bookingModal").hidden = true;
    }
    function populateRoomFilter() {
        const select = $("roomFilter");
        ROOMS.forEach(room => {
            const option = document.createElement("option");
            option.value = room;
            option.textContent = room;
            select.appendChild(option);
        });
    }
    async function loadProfile() {
        if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
            window.location.replace("index.html");
            return false;
        }
        const {data: data, error: error} = await supabaseClient.auth.getUser();
        if (error || !data.user) {
            window.location.replace("index.html");
            return false;
        }
        const user = data.user;
        const {data: profile, error: profileError} = await supabaseClient.from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (profileError || !profile || profile.role !== "admin") {
            window.location.replace("dashboard.html");
            return false;
        }
        const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Admin";
        setText("profileName", name);
        setText("profileEmail", user.email || "");
        setText("avatar", name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase());
        return true;
    }
    async function loadBookings() {
        setText("connectionText", "Menghubungkan ke Supabase...");
        $("connectionDot").className = "";
        const {data: data, error: error} = await supabaseClient.from("bookings").select("*").order("booking_date", {
            ascending: true
        }).order("start_time", {
            ascending: true
        });
        if (error) throw error;
        allBookings = (data || []).map(booking => ({
            ...booking,
            status: normalizeStatus(booking.status)
        }));
        $("connectionDot").className = "online";
        setText("connectionText", "Terhubung ke Supabase");
        $("calendarError").hidden = true;
        renderCalendar();
        renderAgenda();
    }
    function setupEvents() {
        $("calendarPrev").addEventListener("click", () => {
            visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
            renderCalendar();
        });
        $("calendarNext").addEventListener("click", () => {
            visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
            renderCalendar();
        });
        $("calendarTodayBtn").addEventListener("click", () => {
            visibleMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            selectedDate = todayKey;
            renderCalendar();
            renderAgenda();
        });
        $("roomFilter").addEventListener("change", () => {
            renderCalendar();
            renderAgenda();
        });
        $("typeFilter").addEventListener("change", () => {
            renderCalendar();
            renderAgenda();
        });
        $("closeBookingModal").addEventListener("click", closeDetail);
        $("closeBookingModalBottom").addEventListener("click", closeDetail);
        $("bookingModal").addEventListener("click", event => {
            if (event.target === $("bookingModal")) closeDetail();
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape") closeDetail();
        });
        $("profileButton").addEventListener("click", () => {
            $("profileMenu").hidden = !$("profileMenu").hidden;
        });
        document.addEventListener("click", event => {
            const menu = $("profileMenu");
            const button = $("profileButton");
            if (menu && button && !menu.contains(event.target) && !button.contains(event.target)) {
                menu.hidden = true;
            }
        });
        $("profileInfoButton").addEventListener("click", () => {
            toast(`Akun: ${$("profileEmail").textContent || "Admin"}`);
            $("profileMenu").hidden = true;
        });
        $("logoutButton").addEventListener("click", async () => {
            try {
                const {error: error} = await supabaseClient.auth.signOut();
                if (error) throw error;
                window.location.replace("index.html");
            } catch (error) {
                console.error("Logout gagal:", error);
                toast("Logout gagal. Silakan coba kembali.");
            }
        });
        $("mobileMenu").addEventListener("click", () => {
            $("sidebar").classList.toggle("open");
        });
        $("notificationButton").addEventListener("click", () => {
            toast("Notifikasi booking belum tersedia.");
        });
    }
    async function init() {
        populateRoomFilter();
        setupEvents();
        try {
            const isAdmin = await loadProfile();
            if (!isAdmin) return;
            await loadBookings();
        } catch (error) {
            console.error("Gagal memuat Kalender Ruang:", error);
            $("connectionDot").className = "offline";
            setText("connectionText", "Gagal memuat data");
            $("calendarDays").innerHTML = "";
            $("calendarError").hidden = false;
            $("calendarError").textContent = `Kalender gagal dimuat: ${error.message || "Periksa koneksi dan izin SELECT tabel bookings."}`;
            $("agendaList").innerHTML = `\n        <div class="agenda-empty">\n          Data agenda tidak dapat dimuat. Periksa pesan error pada Console browser.\n        </div>\n      `;
            setText("agendaDate", dateText(selectedDate, {
                weekday: true
            }));
            setText("agendaSummary", "Data belum tersedia.");
            setText("agendaCount", "0 booking");
        }
    }
    init();
})();
