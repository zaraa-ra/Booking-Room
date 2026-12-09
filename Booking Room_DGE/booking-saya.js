const tableBody = document.getElementById("bookingTableBody");

const tableWrap = document.getElementById("tableWrap");

const loadingState = document.getElementById("loadingState");

const errorState = document.getElementById("errorState");

const emptyState = document.getElementById("emptyState");

const searchInput = document.getElementById("searchBooking");

const statusFilter = document.getElementById("statusFilter");

const monthFilter = document.getElementById("monthFilter");

const resultCount = document.getElementById("resultCount");

const pagination = document.getElementById("pagination");

const detailDialog = document.getElementById("detailDialog");

const detailContent = document.getElementById("detailContent");

const toast = document.getElementById("toast");

const PAGE_SIZE = 5;

let allBookings = [];

let selectedBooking = null;

let currentPage = 1;

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3e3);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[character]));
}

function formatDate(dateString) {
    if (!dateString) return "-";
    const date = new Date(`${dateString}T00:00:00`);
    return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(date);
}

function formatTime(timeString) {
    return String(timeString || "").slice(0, 5);
}

function statusClass(status) {
    if (status === "Disetujui") return "status-disetujui";
    if (status === "Ditolak") return "status-ditolak";
    return "status-menunggu";
}

function getFilteredBookings() {
    const query = searchInput.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value;
    const selectedMonth = monthFilter.value;
    return allBookings.filter(booking => {
        const matchesQuery = !query || (booking.title || "").toLowerCase().includes(query) || (booking.room || "").toLowerCase().includes(query);
        const matchesStatus = !selectedStatus || booking.status === selectedStatus;
        const matchesMonth = !selectedMonth || String(booking.booking_date).slice(0, 7) === selectedMonth;
        return matchesQuery && matchesStatus && matchesMonth;
    });
}

function makeCell(content, className = "") {
    const td = document.createElement("td");
    if (className) td.className = className;
    td.appendChild(content);
    return td;
}

function makeTextElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text || "";
    return element;
}

function renderTable() {
    const filtered = getFilteredBookings();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(startIndex, startIndex + PAGE_SIZE);
    tableBody.replaceChildren();
    pageItems.forEach(booking => {
        const tr = document.createElement("tr");
        const titleCell = document.createElement("td");
        titleCell.append(makeTextElement("div", "booking-title", booking.title), makeTextElement("div", "booking-purpose-preview", booking.purpose || "Tidak ada keterangan"));
        const scheduleCell = document.createElement("td");
        scheduleCell.append(makeTextElement("div", "booking-date", formatDate(booking.booking_date)), makeTextElement("div", "booking-time", `${formatTime(booking.start_time)}–${formatTime(booking.end_time)}`));
        const roomCell = makeTextElement("div", "booking-room", booking.room);
        const statusCell = document.createElement("td");
        const statusBadge = makeTextElement("span", `status-pill ${statusClass(booking.status)}`, booking.status);
        statusCell.appendChild(statusBadge);
        const actionsCell = document.createElement("td");
        const actions = document.createElement("div");
        actions.className = "row-actions";
        const viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.className = "row-action-button";
        viewButton.textContent = "◎";
        viewButton.title = "Lihat detail";
        viewButton.addEventListener("click", () => {
            showDetails(booking);
        });
        const isEditable = booking.status === "Menunggu" || booking.status === "Ditolak" || booking.meeting_type === "Online" && booking.status === "Disetujui";
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "row-action-button edit-action";
        editButton.textContent = "✎";
        editButton.title = "Edit booking";
        editButton.disabled = !isEditable;
        editButton.addEventListener("click", () => {
            if (!isEditable) {
                showToast("Booking tidak dapat diubah karena telah disetujui oleh Admin.");
                return;
            }
            openEditBooking(booking);
        });
        actions.append(viewButton, editButton);
        actionsCell.appendChild(actions);
        tr.append(titleCell, scheduleCell, makeCell(roomCell), statusCell, actionsCell);
        tableBody.appendChild(tr);
    });
    emptyState.hidden = filtered.length !== 0;
    tableBody.closest("table").hidden = filtered.length === 0;
    const first = filtered.length ? startIndex + 1 : 0;
    const last = Math.min(startIndex + PAGE_SIZE, filtered.length);
    resultCount.textContent = `Menampilkan ${first}–${last} dari ${filtered.length} booking`;
    renderPagination(totalPages);
}

const editBookingDialog = document.getElementById("editBookingDialog");

const editBookingFrame = document.getElementById("editBookingFrame");

function openEditBooking(booking) {
    editBookingFrame.src = `form-booking.html?edit=${encodeURIComponent(booking.id)}&modal=1`;
    editBookingDialog.showModal();
}

function closeEditBooking() {
    editBookingDialog.close();
    editBookingFrame.src = "about:blank";
}

document.getElementById("closeEditBooking").addEventListener("click", closeEditBooking);

window.addEventListener("message", event => {
    if (event.origin !== window.location.origin) return;
    if (event.data?.type === "BOOKING_UPDATED") {
        closeEditBooking();
        showToast("Booking berhasil diperbarui.");
        loadBookings();
    }
    if (event.data?.type === "CLOSE_EDIT_BOOKING") {
        closeEditBooking();
    }
});

function renderPagination(totalPages) {
    pagination.replaceChildren();
    const previous = document.createElement("button");
    previous.textContent = "‹";
    previous.disabled = currentPage <= 1;
    previous.setAttribute("aria-label", "Halaman sebelumnya");
    previous.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            renderTable();
        }
    });
    pagination.appendChild(previous);
    for (let page = 1; page <= totalPages; page++) {
        const button = document.createElement("button");
        button.textContent = String(page);
        button.classList.toggle("active", page === currentPage);
        button.setAttribute("aria-label", `Halaman ${page}`);
        button.addEventListener("click", () => {
            currentPage = page;
            renderTable();
        });
        pagination.appendChild(button);
    }
    const next = document.createElement("button");
    next.textContent = "›";
    next.disabled = currentPage >= totalPages;
    next.setAttribute("aria-label", "Halaman berikutnya");
    next.addEventListener("click", () => {
        if (currentPage < totalPages) {
            currentPage++;
            renderTable();
        }
    });
    pagination.appendChild(next);
}

function showDetails(booking) {
    const rows = [ [ "Judul", booking.title ], [ "Status", booking.status ], [ "Ruangan", booking.room ], [ "Tipe rapat", booking.meeting_type ], [ "Tanggal", formatDate(booking.booking_date) ], [ "Waktu", `${formatTime(booking.start_time)}–${formatTime(booking.end_time)}` ], [ "Pihak", Array.isArray(booking.participants) ? booking.participants.join(", ") : "-" ], [ "Keperluan", booking.purpose ], [ "Tautan rapat", booking.meeting_link || "-" ], [ "Diajukan pada", booking.created_at ? new Date(booking.created_at).toLocaleString("id-ID") : "-" ] ];
    detailContent.replaceChildren();
    const grid = document.createElement("div");
    grid.className = "detail-grid";
    rows.forEach(([label, value]) => {
        grid.append(makeTextElement("div", "detail-label", label), makeTextElement("div", "detail-value", value || "-"));
    });
    detailContent.appendChild(grid);
    selectedBooking = booking;
    const editButton = document.getElementById("editBookingButton");
    if (editButton) editButton.hidden = false;
    detailDialog.showModal();
}

async function loadBookings() {
    loadingState.hidden = false;
    errorState.hidden = true;
    tableWrap.hidden = true;
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        loadingState.hidden = true;
        errorState.textContent = "Supabase belum terkonfigurasi. Periksa URL dan publishable key di supabase.js.";
        errorState.hidden = false;
        return;
    }
    try {
        const {data: authData, error: authError} = await supabaseClient.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) {
            window.location.replace("index.html");
            return;
        }
        const user = authData.user;
        const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Pengguna";
        document.getElementById("profileName").textContent = name;
        document.getElementById("profileEmail").textContent = user.email || "";
        document.getElementById("avatar").textContent = name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
        const {data: data, error: error} = await supabaseClient.from("bookings").select("id, user_id, title, room, meeting_type, booking_date, start_time, end_time, participants, purpose, meeting_link, attachment_path, breakout_rooms, rejection_reason, status, created_at").eq("user_id", user.id).order("created_at", {
            ascending: false
        });
        if (error) throw error;
        allBookings = data || [];
        loadingState.hidden = true;
        tableWrap.hidden = false;
        currentPage = 1;
        renderTable();
    } catch (error) {
        console.error("Gagal memuat booking:", error);
        loadingState.hidden = true;
        errorState.textContent = `Data booking gagal dimuat: ${error.message || "Terjadi kesalahan."} Pastikan tabel bookings dan kebijakan RLS sudah dibuat.`;
        errorState.hidden = false;
    }
}

[ searchInput, statusFilter, monthFilter ].forEach(input => {
    input.addEventListener("input", () => {
        currentPage = 1;
        renderTable();
    });
    input.addEventListener("change", () => {
        currentPage = 1;
        renderTable();
    });
});

document.getElementById("clearFilters").addEventListener("click", () => {
    searchInput.value = "";
    statusFilter.value = "";
    monthFilter.value = "";
    currentPage = 1;
    renderTable();
});

document.getElementById("editBookingButton").addEventListener("click", () => {
    if (!selectedBooking) return;
    const isEditable = selectedBooking.status === "Menunggu" || selectedBooking.status === "Ditolak" || selectedBooking.meeting_type === "Online" && selectedBooking.status === "Disetujui";
    if (!isEditable) {
        showToast("Booking tidak dapat diubah karena telah disetujui oleh Admin.");
        return;
    }
    window.location.href = `form-booking.html?edit=${encodeURIComponent(selectedBooking.id)}&from=user`;
});

document.getElementById("closeDetail").addEventListener("click", () => {
    detailDialog.close();
    selectedBooking = null;
});

document.getElementById("closeDetailBottom").addEventListener("click", () => {
    detailDialog.close();
    selectedBooking = null;
});

document.getElementById("profileButton").addEventListener("click", () => {
    const menu = document.getElementById("profileMenu");
    menu.hidden = !menu.hidden;
});

document.addEventListener("click", event => {
    const menu = document.getElementById("profileMenu");
    const button = document.getElementById("profileButton");
    if (!menu.contains(event.target) && !button.contains(event.target)) {
        menu.hidden = true;
    }
});

document.getElementById("profileInfoButton").addEventListener("click", () => {
    showToast("Akun: " + document.getElementById("profileEmail").textContent);
    document.getElementById("profileMenu").hidden = true;
});

document.getElementById("logoutButton").addEventListener("click", async () => {
    try {
        const {error: error} = await supabaseClient.auth.signOut();
        if (error) throw error;
        window.location.replace("index.html");
    } catch (error) {
        console.error(error);
        showToast("Logout gagal. Silakan coba kembali.");
    }
});

document.getElementById("mobileMenu").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});

async function initNotifications() {
    const button = document.getElementById("notificationButton");
    if (!button) return;
    const {data: {user: user}, error: userError} = await supabaseClient.auth.getUser();
    if (userError || !user) return;
    const panel = document.createElement("div");
    panel.id = "notificationPanel";
    panel.innerHTML = `\n        <div class="notification-header">\n            <strong>Notifikasi</strong>\n            <button type="button" id="markAllRead">\n                Tandai semua dibaca\n            </button>\n        </div>\n\n        <div id="notificationList">\n            <p class="notification-empty">Memuat notifikasi...</p>\n        </div>\n    `;
    button.insertAdjacentElement("afterend", panel);
    const style = document.createElement("style");
    style.textContent = `\n        #notificationButton {\n            position: relative;\n        }\n\n        #notificationPanel {\n            display: none;\n            position: absolute;\n            top: 65px;\n            right: 25px;\n            width: 340px;\n            max-width: calc(100vw - 30px);\n            max-height: 420px;\n            overflow-y: auto;\n            background: #fff;\n            border: 1px solid #e5e7eb;\n            border-radius: 12px;\n            box-shadow: 0 8px 28px rgba(0,0,0,.13);\n            z-index: 9999;\n            color: #222;\n        }\n\n        #notificationPanel.show {\n            display: block;\n        }\n\n        .notification-header {\n            display: flex;\n            justify-content: space-between;\n            align-items: center;\n            padding: 15px;\n            border-bottom: 1px solid #eee;\n        }\n\n        .notification-header button {\n            border: 0;\n            background: none;\n            color: #2563eb;\n            cursor: pointer;\n            font-size: 12px;\n        }\n\n        .notification-item {\n            padding: 13px 15px;\n            border-bottom: 1px solid #f0f0f0;\n            cursor: pointer;\n        }\n\n        .notification-item:hover {\n            background: #f8fafc;\n        }\n\n        .notification-item.unread {\n            background: #eff6ff;\n        }\n\n        .notification-item strong {\n            display: block;\n            font-size: 13px;\n            margin-bottom: 5px;\n        }\n\n        .notification-item p {\n            margin: 0;\n            font-size: 12px;\n            line-height: 1.5;\n            color: #555;\n        }\n\n        .notification-item small {\n            display: block;\n            margin-top: 7px;\n            color: #888;\n            font-size: 11px;\n        }\n\n        .notification-empty {\n            padding: 20px;\n            text-align: center;\n            color: #888;\n            font-size: 13px;\n        }\n\n        .notification-badge {\n            position: absolute;\n            top: -5px;\n            right: -5px;\n            min-width: 17px;\n            height: 17px;\n            padding: 0 4px;\n            border-radius: 20px;\n            background: #ef4444;\n            color: white;\n            font-size: 10px;\n            display: flex;\n            align-items: center;\n            justify-content: center;\n        }\n    `;
    document.head.appendChild(style);
    let badge = button.querySelector(".notification-badge");
    if (!badge) {
        badge = document.createElement("span");
        badge.className = "notification-badge";
        button.appendChild(badge);
    }
    function escapeNotificationText(value) {
        const element = document.createElement("div");
        element.textContent = value ?? "";
        return element.innerHTML;
    }
    async function loadNotifications() {
        const {data: data, error: error} = await supabaseClient.from("notifications").select("*").eq("recipient_id", user.id).order("created_at", {
            ascending: false
        }).limit(30);
        if (error) {
            console.error("Gagal mengambil notifikasi:", error);
            document.getElementById("notificationList").innerHTML = `<p class="notification-empty">Notifikasi gagal dimuat.</p>`;
            return;
        }
        const unreadCount = data.filter(item => !item.is_read).length;
        badge.textContent = unreadCount > 99 ? "99+" : unreadCount;
        badge.style.display = unreadCount ? "flex" : "none";
        const list = document.getElementById("notificationList");
        if (!data.length) {
            list.innerHTML = `<p class="notification-empty">Belum ada notifikasi.</p>`;
            return;
        }
        list.innerHTML = data.map(item => `\n            <div\n                class="notification-item ${item.is_read ? "" : "unread"}"\n                data-id="${item.id}"\n            >\n                <strong>${escapeNotificationText(item.title)}</strong>\n                <p>${escapeNotificationText(item.message)}</p>\n                <small>\n                    ${new Date(item.created_at).toLocaleString("id-ID")}\n                </small>\n            </div>\n        `).join("");
        list.querySelectorAll(".notification-item").forEach(item => {
            item.addEventListener("click", async () => {
                const id = item.dataset.id;
                const {error: error} = await supabaseClient.from("notifications").update({
                    is_read: true
                }).eq("id", id).eq("recipient_id", user.id);
                if (error) {
                    console.error(error);
                    showToast("Gagal memperbarui notifikasi.");
                    return;
                }
                await loadNotifications();
            });
        });
    }
    button.addEventListener("click", event => {
        event.stopPropagation();
        panel.classList.toggle("show");
        loadNotifications();
    });
    panel.addEventListener("click", event => {
        event.stopPropagation();
    });
    document.addEventListener("click", () => {
        panel.classList.remove("show");
    });
    document.getElementById("markAllRead").addEventListener("click", async () => {
        const {error: error} = await supabaseClient.from("notifications").update({
            is_read: true
        }).eq("recipient_id", user.id).eq("is_read", false);
        if (error) {
            console.error(error);
            showToast("Gagal menandai notifikasi.");
            return;
        }
        await loadNotifications();
    });
    supabaseClient.channel("user-notifications-" + user.id).on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: "recipient_id=eq." + user.id
    }, loadNotifications).subscribe();
    await loadNotifications();
}

initNotifications();

loadBookings();
