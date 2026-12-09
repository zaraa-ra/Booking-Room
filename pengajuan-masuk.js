(() => {
    "use strict";
    const $ = id => document.getElementById(id);
    let bookings = [];
    let activeStatus = "Semua";
    let currentPage = 1;
    let selectedBooking = null;
    let toastTimer;
    let realtimeChannel = null;
    let realtimeReloadTimer = null;
    const PAGE_SIZE = 8;
    function toast(message) {
        const el = $("toast");
        el.textContent = message;
        el.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
    }
    function statusOf(value) {
        const s = String(value || "").toLowerCase();
        if (s.includes("tolak") || s.includes("reject")) return "Ditolak";
        if (s.includes("setuju") || s.includes("approved")) return "Disetujui";
        if (s.includes("menunggu") || s.includes("pending")) return "Menunggu";
        if (s.includes("batal") || s.includes("cancel")) return "Dibatalkan";
        return value || "Menunggu";
    }
    function titleOf(b) {
        return b.title || b.meeting_title || "Rapat tanpa judul";
    }
    function roomOf(b) {
        return b.room || b.room_name || "Ruang belum ditentukan";
    }
    function emailOf(b) {
        return b.user_email || b.email || "";
    }
    function requesterOf(b) {
        return emailOf(b) || "Email tidak tersedia";
    }
    function dateKey(b) {
        return String(b.booking_date || b.date || "").slice(0, 10);
    }
    function dateText(value) {
        if (!value) return "Tanggal belum ditentukan";
        const parts = value.split("-").map(Number);
        if (parts.length !== 3 || parts.some(Number.isNaN)) {
            return value;
        }
        const [year, month, day] = parts;
        return new Date(year, month - 1, day).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }
    function timeOf(value) {
        return String(value || "").slice(0, 5).replace(":", ".");
    }
    function scheduleOf(b) {
        return `${dateText(dateKey(b))} · ${timeOf(b.start_time) || "—"}–${timeOf(b.end_time) || "—"} WIB`;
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
    function makeStatus(status) {
        const normalized = statusOf(status);
        const classes = {
            Menunggu: "pending",
            Disetujui: "approved",
            Ditolak: "rejected"
        };
        return `<span class="status ${classes[normalized] || "other"}">${escapeHTML(normalized)}</span>`;
    }
    async function checkAdmin() {
        if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
            toast("Supabase belum terhubung. Periksa supabase.js.");
            return false;
        }
        const {data: data, error: error} = await supabaseClient.auth.getUser();
        if (error || !data.user) {
            window.location.replace("index.html");
            return false;
        }
        const user = data.user;
        const {data: profile, error: profileError} = await supabaseClient.from("profiles").select("role").eq("id", user.id).maybeSingle();
        if (profileError) {
            console.error("Gagal memeriksa role:", profileError);
            toast("Role akun gagal diperiksa. Periksa izin SELECT profiles.");
            return false;
        }
        if (profile?.role !== "admin") {
            window.location.replace("dashboard.html");
            return false;
        }
        const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Admin";
        $("profileName").textContent = name;
        $("profileEmail").textContent = user.email || "";
        $("avatar").textContent = name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
        return true;
    }
    async function loadBookings() {
        $("bookingTableBody").innerHTML = '<tr><td colspan="6" class="empty">Memuat data pengajuan...</td></tr>';
        try {
            const {data: data, error: error} = await supabaseClient.from("bookings").select("*").order("created_at", {
                ascending: false
            });
            if (error) throw error;
            const {data: emailRows, error: emailError} = await supabaseClient.rpc("admin_booking_emails");
            if (emailError) throw emailError;
            const emailByBookingId = new Map((emailRows || []).map(row => [ row.booking_id, row.email ]));
            bookings = (data || []).map(booking => ({
                ...booking,
                user_email: emailByBookingId.get(booking.id) || "",
                status: statusOf(booking.status)
            }));
            currentPage = 1;
            render();
        } catch (error) {
            console.error("Gagal memuat pengajuan:", error);
            $("bookingTableBody").innerHTML = `<tr><td colspan="6" class="empty">Data gagal dimuat: ${escapeHTML(error.message || "Periksa koneksi dan izin Supabase.")}</td></tr>`;
            $("tableInfo").textContent = "Gagal memuat data";
            toast("Gagal mengambil data booking dari Supabase.");
        }
    }
    function getFilteredBookings() {
        const query = $("searchInput").value.trim().toLowerCase();
        return bookings.filter(booking => {
            const statusMatch = activeStatus === "Semua" || statusOf(booking.status) === activeStatus;
            const searchText = [ requesterOf(booking), emailOf(booking), titleOf(booking), roomOf(booking) ].join(" ").toLowerCase();
            return statusMatch && searchText.includes(query);
        });
    }
    function renderCounts() {
        $("countSemua").textContent = bookings.length;
        $("countMenunggu").textContent = bookings.filter(b => statusOf(b.status) === "Menunggu").length;
        $("countDisetujui").textContent = bookings.filter(b => statusOf(b.status) === "Disetujui").length;
        $("countDitolak").textContent = bookings.filter(b => statusOf(b.status) === "Ditolak").length;
    }
    function render() {
        renderCounts();
        const filtered = getFilteredBookings();
        const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        if (currentPage > totalPages) {
            currentPage = totalPages;
        }
        const start = (currentPage - 1) * PAGE_SIZE;
        const pageItems = filtered.slice(start, start + PAGE_SIZE);
        const body = $("bookingTableBody");
        body.innerHTML = "";
        if (!pageItems.length) {
            body.innerHTML = `\n                <tr>\n                    <td colspan="6" class="empty">\n                        ${bookings.length ? "Tidak ada pengajuan yang cocok dengan pencarian atau filter." : "Belum ada pengajuan booking."}\n                    </td>\n                </tr>\n            `;
        }
        pageItems.forEach(booking => {
            const row = document.createElement("tr");
            const person = document.createElement("td");
            const name = document.createElement("span");
            name.className = "person-name";
            name.textContent = requesterOf(booking);
            person.appendChild(name);
            if (emailOf(booking)) {
                const email = document.createElement("span");
                email.className = "person-email";
                email.textContent = emailOf(booking);
                person.appendChild(email);
            }
            row.appendChild(person);
            const title = document.createElement("td");
            title.textContent = titleOf(booking);
            row.appendChild(title);
            const room = document.createElement("td");
            room.textContent = roomOf(booking);
            row.appendChild(room);
            const schedule = document.createElement("td");
            schedule.textContent = scheduleOf(booking);
            row.appendChild(schedule);
            const status = document.createElement("td");
            status.innerHTML = makeStatus(booking.status);
            row.appendChild(status);
            const actionCell = document.createElement("td");
            const actionButton = document.createElement("button");
            actionButton.className = "action-button";
            const pending = statusOf(booking.status) === "Menunggu";
            actionButton.textContent = pending ? "Tinjau" : "Lihat detail";
            actionButton.addEventListener("click", () => {
                openDetail(booking);
            });
            actionCell.appendChild(actionButton);
            row.appendChild(actionCell);
            body.appendChild(row);
        });
        const first = filtered.length ? start + 1 : 0;
        const last = Math.min(start + PAGE_SIZE, filtered.length);
        $("tableInfo").textContent = `Menampilkan ${first}–${last} dari ${filtered.length} pengajuan`;
        $("prevPage").disabled = currentPage <= 1;
        $("nextPage").disabled = currentPage >= totalPages;
    }
    function detailItem(label, value, wide = false) {
        const item = document.createElement("div");
        item.className = `detail-item${wide ? " wide" : ""}`;
        const labelEl = document.createElement("span");
        labelEl.textContent = label;
        const valueEl = document.createElement("strong");
        valueEl.textContent = value || "—";
        item.append(labelEl, valueEl);
        return item;
    }
    function closeDetail() {
        $("detailModal").hidden = true;
        selectedBooking = null;
    }
    function openDetail(booking) {
        selectedBooking = booking;
        $("detailTitle").textContent = titleOf(booking);
        $("detailSubtitle").textContent = `Pengajuan dari ${requesterOf(booking)}`;
        const participants = Array.isArray(booking.participants) ? booking.participants.join(", ") : booking.participants || "Tidak ada data";
        const details = [ [ "Pemesan", requesterOf(booking) ], [ "Email", emailOf(booking) ], [ "Judul meeting", titleOf(booking) ], [ "Ruangan", roomOf(booking) ], [ "Tanggal dan waktu", scheduleOf(booking) ], [ "Jenis rapat", booking.meeting_type || "Tidak ditentukan" ], [ "Pihak", participants ], [ "Tujuan rapat", booking.purpose || "Tidak ada keterangan" ], [ "Tautan rapat", booking.meeting_link || "—" ], [ "Status", statusOf(booking.status) ], [ "Alasan penolakan", booking.rejection_reason || "—" ] ];
        const content = $("detailContent");
        content.innerHTML = "";
        details.forEach(([label, value]) => {
            const wide = [ "Pihak", "Tujuan rapat", "Tautan rapat", "Alasan penolakan" ].includes(label);
            content.appendChild(detailItem(label, value, wide));
        });
        const actions = $("detailActions");
        actions.innerHTML = "";
        const closeButton = document.createElement("button");
        closeButton.className = "button secondary";
        closeButton.textContent = "Tutup";
        closeButton.addEventListener("click", closeDetail);
        actions.appendChild(closeButton);
        if (statusOf(booking.status) === "Menunggu") {
            const rejectButton = document.createElement("button");
            rejectButton.className = "button danger";
            rejectButton.textContent = "Tolak";
            rejectButton.addEventListener("click", () => {
                closeDetail();
                openReject(booking);
            });
            const approveButton = document.createElement("button");
            approveButton.className = "button primary";
            approveButton.textContent = "Setujui";
            approveButton.addEventListener("click", () => {
                updateStatus(booking, "Disetujui");
            });
            actions.append(rejectButton, approveButton);
        }
        $("detailModal").hidden = false;
    }
    function openReject(booking) {
        selectedBooking = booking;
        $("rejectSubtitle").textContent = `Pengajuan "${titleOf(booking)}" dari ${requesterOf(booking)}`;
        $("rejectionReason").value = "";
        $("rejectionError").hidden = true;
        $("rejectModal").hidden = false;
        $("rejectionReason").focus();
    }
    function closeReject() {
        $("rejectModal").hidden = true;
        selectedBooking = null;
    }
    async function updateStatus(booking, newStatus, reason = "") {
        if (!booking?.id) {
            toast("ID booking tidak ditemukan. Periksa tabel bookings.");
            return;
        }
        const question = newStatus === "Disetujui" ? `Setujui pengajuan "${titleOf(booking)}"?` : `Tolak pengajuan "${titleOf(booking)}"?`;
        if (!confirm(question)) return;
        const updateData = {
            status: newStatus
        };
        if (newStatus === "Ditolak") {
            updateData.rejection_reason = reason;
        }
        try {
            const {data: data, error: error} = await supabaseClient.from("bookings").update(updateData).eq("id", booking.id).select("id");
            if (error) throw error;
            if (!data?.length) {
                throw new Error("Tidak ada baris yang diperbarui. Periksa policy UPDATE Supabase.");
            }
            closeDetail();
            closeReject();
            toast(`Pengajuan berhasil ${newStatus === "Disetujui" ? "disetujui" : "ditolak"}.`);
            await loadBookings();
        } catch (error) {
            console.error("Gagal mengubah status booking:", error);
            toast(`Gagal menyimpan status: ${error.message || "Periksa izin UPDATE Supabase."}`);
        }
    }
    function subscribeBookingRealtime() {
        if (realtimeChannel) {
            supabaseClient.removeChannel(realtimeChannel);
        }
        realtimeChannel = supabaseClient.channel("admin-bookings-realtime").on("postgres_changes", {
            event: "*",
            schema: "public",
            table: "bookings"
        }, () => {
            clearTimeout(realtimeReloadTimer);
            realtimeReloadTimer = setTimeout(() => {
                loadBookings();
            }, 350);
        }).subscribe(status => {
            if (status === "CHANNEL_ERROR") {
                console.error("Realtime booking gagal tersambung. Periksa publikasi supabase_realtime.");
            }
        });
    }
    $("searchInput").addEventListener("input", () => {
        currentPage = 1;
        render();
    });
    document.querySelectorAll(".tab").forEach(button => {
        button.addEventListener("click", () => {
            activeStatus = button.dataset.status;
            currentPage = 1;
            document.querySelectorAll(".tab").forEach(tab => {
                tab.classList.toggle("active", tab === button);
            });
            render();
        });
    });
    $("prevPage").addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            render();
        }
    });
    $("nextPage").addEventListener("click", () => {
        const totalPages = Math.max(1, Math.ceil(getFilteredBookings().length / PAGE_SIZE));
        if (currentPage < totalPages) {
            currentPage++;
            render();
        }
    });
    $("closeDetail").addEventListener("click", closeDetail);
    $("closeDetailBottom").addEventListener("click", closeDetail);
    $("detailModal").addEventListener("click", event => {
        if (event.target === $("detailModal")) {
            closeDetail();
        }
    });
    $("closeReject").addEventListener("click", closeReject);
    $("cancelReject").addEventListener("click", closeReject);
    $("rejectModal").addEventListener("click", event => {
        if (event.target === $("rejectModal")) {
            closeReject();
        }
    });
    $("confirmReject").addEventListener("click", async () => {
        const reason = $("rejectionReason").value.trim();
        if (!reason) {
            $("rejectionError").hidden = false;
            $("rejectionReason").focus();
            return;
        }
        if (!selectedBooking) {
            toast("Pengajuan tidak ditemukan.");
            return;
        }
        const button = $("confirmReject");
        button.disabled = true;
        button.textContent = "Menyimpan...";
        try {
            await updateStatus(selectedBooking, "Ditolak", reason);
        } finally {
            button.disabled = false;
            button.textContent = "Konfirmasi Penolakan";
        }
    });
    $("profileButton").addEventListener("click", () => {
        $("profileMenu").hidden = !$("profileMenu").hidden;
    });
    document.addEventListener("click", event => {
        if (!$("profileMenu").contains(event.target) && !$("profileButton").contains(event.target)) {
            $("profileMenu").hidden = true;
        }
    });
    $("notificationButton").addEventListener("click", () => {
        toast("Belum ada notifikasi baru.");
    });
    $("mobileMenu").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });
    $("logoutButton").addEventListener("click", async () => {
        const {error: error} = await supabaseClient.auth.signOut();
        if (error) {
            toast("Logout gagal. Silakan coba kembali.");
            console.error(error);
            return;
        }
        window.location.replace("index.html");
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeDetail();
            closeReject();
        }
    });
    async function init() {
        $("todayLabel").textContent = (new Date).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
        const isAdmin = await checkAdmin();
        if (!isAdmin) return;
        await loadBookings();
        subscribeBookingRealtime();
    }
    init();
})();
