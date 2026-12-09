(() => {
    "use strict";
    const $ = id => document.getElementById(id);
    let bookings = [];
    let toastTimer;
    let bookingToReject = null;
    function openRejectionModal(booking) {
        bookingToReject = booking;
        text("rejectionBookingTitle", titleOf(booking));
        text("rejectionBookingMeta", `${booking.id ? "BR-" + String(booking.id).slice(0, 8) : "Booking"} · ${requesterOf(booking)} · ${scheduleOf(booking)}`);
        $("rejectionReason").value = "";
        $("rejectionReason").classList.remove("invalid");
        $("rejectionError").hidden = true;
        $("confirmRejection").disabled = false;
        $("confirmRejection").textContent = "Konfirmasi Penolakan";
        $("rejectionModal").hidden = false;
        $("rejectionReason").focus();
    }
    function closeRejectionModal() {
        $("rejectionModal").hidden = true;
        $("rejectionReason").classList.remove("invalid");
        $("rejectionError").hidden = true;
        bookingToReject = null;
    }
    function toast(message) {
        const el = $("toast");
        el.textContent = message;
        el.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
    }
    function text(id, value) {
        if ($(id)) $(id).textContent = value ?? "";
    }
    function statusOf(value) {
        const s = String(value || "").toLowerCase();
        if (s.includes("tolak") || s.includes("reject")) return "Ditolak";
        if (s.includes("setuju") || s.includes("approved")) return "Disetujui";
        if (s.includes("menunggu") || s.includes("pending")) return "Menunggu";
        if (s.includes("batal") || s.includes("cancel")) return "Dibatalkan";
        return value || "Menunggu";
    }
    function statusClass(value) {
        const s = statusOf(value);
        if (s === "Menunggu") return "pending";
        if (s === "Disetujui") return "approved";
        if (s === "Ditolak") return "rejected";
        return "other";
    }
    function dateKey(b) {
        return String(b.booking_date || b.date || "").slice(0, 10);
    }
    function roomOf(b) {
        return b.room || b.room_name || "Ruang belum ditentukan";
    }
    function titleOf(b) {
        return b.title || b.meeting_title || "Rapat tanpa judul";
    }
    function requesterOf(b) {
        return b.requester_name || b.full_name || b.user_name || b.user_email || b.email || b.profiles?.full_name || "Pemesan";
    }
    function timeOf(value) {
        return String(value || "").slice(0, 5).replace(":", ".");
    }
    function dateText(key) {
        if (!key) return "Tanggal belum ditentukan";
        const [y, m, d] = key.split("-").map(Number);
        return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }
    function scheduleOf(b) {
        return `${dateText(dateKey(b))} · ${timeOf(b.start_time) || "—"}–${timeOf(b.end_time) || "—"} WIB`;
    }
    function safe(value) {
        return String(value ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[c]));
    }
    function connection(state, message) {
        $("connectionDot").className = state;
        text("connectionText", message);
    }
    async function loadProfile() {
        if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
            window.location.replace("index.html");
            return false;
        }
        try {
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
            text("profileName", name);
            text("profileEmail", user.email || "");
            text("avatar", name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase());
            return true;
        } catch (error) {
            console.error("Verifikasi Admin gagal:", error);
            window.location.replace("index.html");
            return false;
        }
    }
    async function loadBookings() {
        if (typeof supabaseClient === "undefined" || !supabaseClient.from) {
            connection("offline", "Supabase belum terhubung");
            showLoadError("supabaseClient belum tersedia. Periksa supabase.js.");
            return;
        }
        connection("", "Menghubungkan ke Supabase...");
        try {
            const {data: data, error: error} = await supabaseClient.from("bookings").select("*").order("booking_date", {
                ascending: true
            }).order("start_time", {
                ascending: true
            });
            if (error) throw error;
            bookings = (data || []).map(b => ({
                ...b,
                status: statusOf(b.status)
            }));
            connection("online", "Terhubung ke Supabase");
            renderAll();
        } catch (error) {
            console.error("Gagal memuat bookings:", error);
            connection("offline", "Gagal memuat data");
            showLoadError(error.message || "Periksa koneksi dan izin SELECT tabel bookings.");
        }
    }
    function showLoadError(message) {
        $("pendingTableBody").innerHTML = `<tr><td colspan="6" class="empty">Data gagal dimuat: ${safe(message)}</td></tr>`;
        $("approvedTableBody").innerHTML = `<tr><td colspan="6" class="empty">Data booking belum tersedia.</td></tr>`;
        toast("Data booking gagal dimuat. Periksa Console browser.");
    }
    function renderSummary() {
        const now = new Date;
        text("monthLabel", `- ${now.toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric"
        })}`);
        text("todayLabel", now.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        }));
        text("totalBookings", bookings.length);
        text("pendingBookings", bookings.filter(b => statusOf(b.status) === "Menunggu").length);
        text("approvedBookings", bookings.filter(b => statusOf(b.status) === "Disetujui").length);
        text("rejectedBookings", bookings.filter(b => statusOf(b.status) === "Ditolak").length);
        text("totalCaption", `${bookings.length} pengajuan tercatat`);
    }
    function statusBadge(status) {
        const badge = document.createElement("span");
        badge.className = `status ${statusClass(status)}`;
        badge.textContent = statusOf(status);
        return badge;
    }
    function addCell(row, value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "—";
        row.appendChild(cell);
        return cell;
    }
    function renderPending() {
        const body = $("pendingTableBody");
        const query = ($("searchPending").value || "").trim().toLowerCase();
        const list = bookings.filter(b => statusOf(b.status) === "Menunggu").filter(b => [ requesterOf(b), titleOf(b), roomOf(b) ].join(" ").toLowerCase().includes(query)).sort((a, b) => {
            const dateA = new Date(a.created_at || `${dateKey(a)}T00:00:00`);
            const dateB = new Date(b.created_at || `${dateKey(b)}T00:00:00`);
            return dateB - dateA;
        });
        body.innerHTML = "";
        if (!list.length) {
            body.innerHTML = `<tr><td colspan="6" class="empty">${query ? "Tidak ada pengajuan yang cocok." : "Tidak ada pengajuan yang menunggu tinjauan."}</td></tr>`;
        }
        list.slice(0, 8).forEach(b => {
            const row = document.createElement("tr");
            const person = addCell(row, requesterOf(b));
            if (b.user_email || b.email) {
                person.innerHTML = `<b>${safe(requesterOf(b))}</b><br><span style="color:#7b8492">${safe(b.user_email || b.email)}</span>`;
            }
            addCell(row, titleOf(b));
            addCell(row, roomOf(b));
            addCell(row, scheduleOf(b));
            row.insertCell().appendChild(statusBadge(b.status));
            const actionCell = row.insertCell();
            const button = document.createElement("button");
            button.className = "action-button";
            button.textContent = "Tinjau";
            button.addEventListener("click", () => openBooking(b, false));
            actionCell.appendChild(button);
            body.appendChild(row);
        });
        text("pendingCaption", `Menampilkan ${Math.min(list.length, 8)} dari ${list.length} pengajuan menunggu`);
        text("pendingFootnote", list.length > 8 ? `Ada ${list.length - 8} pengajuan lainnya. Buka Pengajuan Masuk untuk melihat semuanya.` : "");
        const newest = list.slice().sort((a, b) => String(b.created_at || dateKey(b)).localeCompare(String(a.created_at || dateKey(a))))[0];
        $("latestNotice").hidden = !newest;
        if (newest) {
            text("noticeTitle", "Ada pengajuan yang membutuhkan tinjauan");
            text("noticeText", `${titleOf(newest)} · ${roomOf(newest)} · ${scheduleOf(newest)}`);
            $("noticeReviewButton").onclick = () => openBooking(newest, false);
        }
    }
    function renderApproved() {
        const body = $("approvedTableBody");
        const today = new Date;
        today.setHours(0, 0, 0, 0);
        const list = bookings.filter(b => {
            if (statusOf(b.status) !== "Disetujui" || !dateKey(b)) return false;
            const [y, m, d] = dateKey(b).split("-").map(Number);
            return new Date(y, m - 1, d) >= today;
        }).sort((a, b) => `${dateKey(a)}${a.start_time || ""}`.localeCompare(`${dateKey(b)}${b.start_time || ""}`));
        body.innerHTML = "";
        if (!list.length) {
            body.innerHTML = '<tr><td colspan="6" class="empty">Belum ada jadwal disetujui mendatang.</td></tr>';
        }
        list.slice(0, 8).forEach(b => {
            const row = document.createElement("tr");
            addCell(row, requesterOf(b));
            addCell(row, titleOf(b));
            addCell(row, roomOf(b));
            addCell(row, scheduleOf(b));
            row.insertCell().appendChild(statusBadge(b.status));
            const actionCell = row.insertCell();
            const button = document.createElement("button");
            button.className = "action-button";
            button.textContent = "Lihat detail";
            button.addEventListener("click", () => openBooking(b, true));
            actionCell.appendChild(button);
            body.appendChild(row);
        });
        text("approvedFootnote", list.length > 8 ? `Menampilkan 8 dari ${list.length} jadwal mendatang.` : `${list.length} jadwal disetujui mendatang.`);
    }
    function renderAll() {
        renderSummary();
        renderPending();
        renderApproved();
    }
    function openBooking(b, readOnly) {
        text("modalTitle", titleOf(b));
        text("modalSubtitle", `Pengajuan dari ${requesterOf(b)}`);
        const participants = Array.isArray(b.participants) ? b.participants.join(", ") : b.participants || "Tidak ada data";
        const details = [ [ "Pemesan", requesterOf(b) ], [ "Email", b.user_email || b.email || "Tidak tersedia" ], [ "Judul meeting", titleOf(b) ], [ "Ruangan", roomOf(b) ], [ "Tanggal dan waktu", scheduleOf(b) ], [ "Jenis rapat", b.meeting_type || "Tidak ditentukan" ], [ "Pihak", participants ], [ "Tujuan rapat", b.purpose || "Tidak ada keterangan" ], [ "Tautan rapat", b.meeting_link || "—" ], [ "Status", statusOf(b.status) ] ];
        const content = $("modalContent");
        content.innerHTML = "";
        details.forEach(([label, value]) => {
            const item = document.createElement("div");
            item.className = [ "Pihak", "Tujuan rapat", "Tautan rapat" ].includes(label) ? "detail-item wide" : "detail-item";
            const labelElement = document.createElement("span");
            labelElement.textContent = label;
            const valueElement = document.createElement("strong");
            valueElement.textContent = value;
            item.append(labelElement, valueElement);
            content.appendChild(item);
        });
        const actions = $("modalActions");
        actions.innerHTML = "";
        const close = document.createElement("button");
        close.className = "button outline";
        close.textContent = "Tutup";
        close.addEventListener("click", closeModal);
        actions.appendChild(close);
        if (!readOnly && statusOf(b.status) === "Menunggu") {
            const reject = document.createElement("button");
            reject.className = "button danger";
            reject.textContent = "Tolak pengajuan";
            reject.addEventListener("click", () => {
                closeModal();
                openRejectionModal(b);
            });
            const approve = document.createElement("button");
            approve.className = "button primary";
            approve.textContent = "Setujui pengajuan";
            approve.addEventListener("click", () => updateStatus(b, "Disetujui"));
            actions.append(reject, approve);
        }
        $("bookingModal").hidden = false;
    }
    function closeModal() {
        $("bookingModal").hidden = true;
    }
    async function updateStatus(booking, newStatus, rejectionReason = "") {
        if (!booking.id) {
            toast("Booking tidak memiliki ID. Periksa tabel bookings.");
            return;
        }
        const action = newStatus === "Disetujui" ? "menyetujui" : "menolak";
        if (!confirm(`Yakin ingin ${action} pengajuan "${titleOf(booking)}"?`)) {
            return;
        }
        try {
            const updateData = {
                status: newStatus
            };
            if (newStatus === "Ditolak") {
                updateData.rejection_reason = rejectionReason;
            }
            const {error: error} = await supabaseClient.from("bookings").update(updateData).eq("id", booking.id);
            if (error) throw error;
            closeModal();
            closeRejectionModal();
            toast(`Status booking berhasil diubah menjadi ${newStatus}.`);
            await loadBookings();
        } catch (error) {
            console.error("Gagal memperbarui status:", error);
            toast(`Gagal mengubah status: ${error.message || "Periksa izin UPDATE Supabase."}`);
        }
    }
    $("searchPending").addEventListener("input", renderPending);
    $("closeModal").addEventListener("click", closeModal);
    $("bookingModal").addEventListener("click", event => {
        if (event.target === $("bookingModal")) closeModal();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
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
            toast("Logout gagal. Silakan coba kembali.");
        }
    });
    $("mobileMenu").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });
    $("closeRejectionModal").addEventListener("click", closeRejectionModal);
    $("cancelRejection").addEventListener("click", closeRejectionModal);
    $("rejectionModal").addEventListener("click", event => {
        if (event.target === $("rejectionModal")) {
            closeRejectionModal();
        }
    });
    $("rejectionReason").addEventListener("input", () => {
        if ($("rejectionReason").value.trim()) {
            $("rejectionReason").classList.remove("invalid");
            $("rejectionError").hidden = true;
        }
    });
    $("confirmRejection").addEventListener("click", async () => {
        const reason = $("rejectionReason").value.trim();
        if (!reason) {
            $("rejectionReason").classList.add("invalid");
            $("rejectionError").hidden = false;
            $("rejectionReason").focus();
            return;
        }
        if (!bookingToReject) {
            toast("Data booking tidak ditemukan. Silakan buka pengajuan kembali.");
            return;
        }
        const booking = bookingToReject;
        const button = $("confirmRejection");
        button.disabled = true;
        button.textContent = "Menyimpan...";
        try {
            await saveRejection(booking, reason);
        } finally {
            button.disabled = false;
            button.textContent = "Konfirmasi Penolakan";
        }
    });
    async function saveRejection(booking, reason) {
        if (!booking.id) {
            toast("ID booking tidak ditemukan.");
            return;
        }
        try {
            const {error: error} = await supabaseClient.from("bookings").update({
                status: "Ditolak",
                rejection_reason: reason
            }).eq("id", booking.id);
            if (error) throw error;
            closeRejectionModal();
            toast("Pengajuan ditolak dan alasan berhasil disimpan.");
            await loadBookings();
        } catch (error) {
            console.error("Gagal menyimpan alasan penolakan:", error);
            toast(`Gagal menyimpan penolakan: ${error.message || "Periksa izin UPDATE Supabase."}`);
        }
    }
    (async function initAdminDashboard() {
        const isAdmin = await loadProfile();
        if (!isAdmin) {
            return;
        }
        await loadBookings();
    })();
})();

async function initAdminNotifications() {
    const button = document.getElementById("notificationButton");
    if (!button) return;
    const {data: {user: user}, error: userError} = await supabaseClient.auth.getUser();
    if (userError || !user) return;
    const panel = document.createElement("div");
    panel.id = "notificationPanel";
    panel.innerHTML = `\n        <div class="notification-header">\n            <strong>Notifikasi</strong>\n            <button type="button" id="markAllRead">Tandai semua dibaca</button>\n        </div>\n        <div id="notificationList">\n            <p class="notification-empty">Memuat notifikasi...</p>\n        </div>\n    `;
    button.insertAdjacentElement("afterend", panel);
    const style = document.createElement("style");
    style.textContent = `\n        #notificationButton { position: relative; }\n        #notificationPanel {\n            display: none;\n            position: absolute;\n            top: 65px;\n            right: 25px;\n            width: 340px;\n            max-width: calc(100vw - 30px);\n            max-height: 420px;\n            overflow-y: auto;\n            background: #fff;\n            border: 1px solid #e5e7eb;\n            border-radius: 12px;\n            box-shadow: 0 8px 28px rgba(0,0,0,.13);\n            z-index: 9999;\n            color: #222;\n        }\n        #notificationPanel.show { display: block; }\n        .notification-header {\n            display: flex;\n            justify-content: space-between;\n            align-items: center;\n            padding: 15px;\n            border-bottom: 1px solid #eee;\n        }\n        .notification-header button {\n            border: 0;\n            background: none;\n            color: #2563eb;\n            cursor: pointer;\n            font-size: 12px;\n        }\n        .notification-item {\n            padding: 13px 15px;\n            border-bottom: 1px solid #f0f0f0;\n            cursor: pointer;\n        }\n        .notification-item:hover { background: #f8fafc; }\n        .notification-item.unread { background: #eff6ff; }\n        .notification-item strong {\n            display: block;\n            font-size: 13px;\n            margin-bottom: 5px;\n        }\n        .notification-item p {\n            margin: 0;\n            font-size: 12px;\n            line-height: 1.5;\n            color: #555;\n        }\n        .notification-item small {\n            display: block;\n            margin-top: 7px;\n            color: #888;\n            font-size: 11px;\n        }\n        .notification-empty {\n            padding: 20px;\n            text-align: center;\n            color: #888;\n            font-size: 13px;\n        }\n        .notification-badge {\n            position: absolute;\n            top: -5px;\n            right: -5px;\n            min-width: 17px;\n            height: 17px;\n            padding: 0 4px;\n            border-radius: 20px;\n            background: #ef4444;\n            color: white;\n            font-size: 10px;\n            display: flex;\n            align-items: center;\n            justify-content: center;\n        }\n    `;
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
        list.innerHTML = data.map(item => `\n            <div class="notification-item ${item.is_read ? "" : "unread"}"\n                 data-id="${item.id}">\n                <strong>${escapeNotificationText(item.title)}</strong>\n                <p>${escapeNotificationText(item.message)}</p>\n                <small>${new Date(item.created_at).toLocaleString("id-ID")}</small>\n            </div>\n        `).join("");
        list.querySelectorAll(".notification-item").forEach(item => {
            item.addEventListener("click", async () => {
                const {error: error} = await supabaseClient.from("notifications").update({
                    is_read: true
                }).eq("id", item.dataset.id).eq("recipient_id", user.id);
                if (error) {
                    console.error(error);
                    toast("Gagal memperbarui notifikasi.");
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
    panel.addEventListener("click", event => event.stopPropagation());
    document.addEventListener("click", () => {
        panel.classList.remove("show");
    });
    document.getElementById("markAllRead").addEventListener("click", async () => {
        const {error: error} = await supabaseClient.from("notifications").update({
            is_read: true
        }).eq("recipient_id", user.id).eq("is_read", false);
        if (error) {
            console.error(error);
            toast("Gagal menandai notifikasi.");
            return;
        }
        await loadNotifications();
    });
    supabaseClient.channel("admin-notifications-" + user.id).on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: "recipient_id=eq." + user.id
    }, loadNotifications).subscribe();
    await loadNotifications();
}

initAdminNotifications();
