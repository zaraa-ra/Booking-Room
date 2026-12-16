const bookingParams = new URLSearchParams(window.location.search);

const editBookingId = bookingParams.get("edit");

const isEditMode = Boolean(editBookingId);

const isModalMode = bookingParams.get("modal") === "1";

const bookingFrom = bookingParams.get("from");

let editingBooking = null;

if (bookingFrom === "admin" || bookingFrom === "user") {
    sessionStorage.setItem("bookingOrigin", bookingFrom);
}

const bookingOrigin = sessionStorage.getItem("bookingOrigin") || "user";

const isAdminBooking = bookingOrigin === "admin";

const userSidebar = document.getElementById("userSidebar");

const adminSidebar = document.getElementById("adminSidebar");

if (userSidebar && adminSidebar) {
    userSidebar.style.display = isAdminBooking ? "none" : "";
    adminSidebar.style.display = isAdminBooking ? "" : "none";
}

const form = document.getElementById("bookingForm");

const formMessage = document.getElementById("formMessage");

const roomSelect = document.getElementById("room");

const dateInput = document.getElementById("bookingDate");

const startInput = document.getElementById("startTime");

const endInput = document.getElementById("endTime");

const meetingLinkField = document.getElementById("meetingLinkField");

const meetingLinkInput = document.getElementById("meetingLink");

const availabilityMessage = document.getElementById("availabilityMessage");

const participantInput = document.getElementById("participantInput");

const participants = [];

const attachmentInput = document.getElementById("attachment");

const fileInfo = document.getElementById("fileInfo");

const submitButton = document.getElementById("submitBooking");

const toast = document.getElementById("toast");

const breakoutRoomField = document.createElement("div");

breakoutRoomField.className = "field";

breakoutRoomField.id = "breakoutRoomField";

breakoutRoomField.hidden = true;

const breakoutRoomLabel = document.createElement("label");

breakoutRoomLabel.htmlFor = "breakoutRoomsSelect";

breakoutRoomLabel.textContent = "Breakout room";

const breakoutRoomsSelect = document.createElement("select");

breakoutRoomsSelect.id = "breakoutRoomsSelect";

breakoutRoomsSelect.name = "breakoutRooms";

breakoutRoomsSelect.innerHTML = '<option value="">Pilih breakout room</option>';

const roomNames = [ "0. DGE", "1.0. DEV 1", "1.1. GERBONG 1", "1.2. GERBONG 2", "1.3. GERBONG 7", "1.4. DEV 1 - EKSTERNAL 1", "1.5. DEV 1 - EKSTERNAL 2", "1.6. DEV 1 - EKSTERNAL 3", "2.0. DEV 2", "2.1. GERBONG 3", "2.2. GERBONG 4", "2.3. GERBONG 5", "2.4. GERBONG 6", "2.5. GERBONG ANAPLAN", "2.6. DEV 2 - EKSTERNAL 1", "2.7. DEV 2 - EKSTERNAL 2", "2.8. DEV 2 - EKSTERNAL 3", "3.0. OPS", "3.1. SUPPORT", "3.2. SYSTEM & SECURITY", "3.3. OPS - EKSTERNAL 1", "3.4. OPS - EKSTERNAL 2", "3.5. OPS - EKSTERNAL 3", "4.0. STD", "4.1. SEKTOR PUBLIK", "4.2. SEKTOR PLN", "4.3. AI & DATA", "4.4. STD - EKSTERNAL 1", "4.5. STD - EKSTERNAL 2", "4.6. STD - EKSTERNAL 3", "5.1. EKSTERNAL - NIHIWATU", "5.2. EKSTERNAL - MENGANTI", "5.3. EKSTERNAL - SERUNI", "5.4. EKSTERNAL - SADRANAN", "5.5. EKSTERNAL - WALAKIRI", "6.1. INTERVIEW 1", "6.2. INTERVIEW 2", "6.3. INTERVIEW 3" ];

roomNames.forEach((roomName, index) => {
    breakoutRoomsSelect.add(new Option(roomName, String(index + 1)));
});

breakoutRoomField.append(breakoutRoomLabel, breakoutRoomsSelect);

document.querySelector(".type-select").parentElement.insertAdjacentElement("afterend", breakoutRoomField);

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = [ "pdf", "docx", "xlsx", "pptx" ];

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3e3);
}

function showFormMessage(message, success = false) {
    formMessage.textContent = message;
    formMessage.hidden = false;
    formMessage.classList.toggle("success", success);
    formMessage.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

function clearFormMessage() {
    formMessage.hidden = true;
    formMessage.textContent = "";
    formMessage.classList.remove("success");
}

function getMeetingType() {
    return document.querySelector('input[name="meetingType"]:checked').value;
}

function syncMeetingType() {
    const type = getMeetingType();
    const savedType = sessionStorage.getItem("bookingType");
    const roomLabel = document.getElementById("roomLabel");
    const offlineRooms = [ "Ruang Meeting AI Lab", "Ruang Meeting Lantai 12B", "Ruang Rapat Rokan Lt. 20, Tower Pertamax, Grha Pertamina", "Ruang Rapat Merdeka", "Ruang Meeting Utama", "Ruang Diskusi Digital" ];
    const onlinePlatforms = [ "Google Meet", "Zoom", "Microsoft Teams" ];
    const previousRoom = roomSelect.value;
    roomSelect.innerHTML = "";
    if (type === "Online") {
        roomLabel.innerHTML = 'Platform Rapat <span>*</span>';
        roomSelect.add(new Option("Pilih Platform Rapat", ""));
        onlinePlatforms.forEach(platform => {
            roomSelect.add(new Option(platform, platform));
        });
    } else {
        roomLabel.innerHTML = 'Ruang <span>*</span>';
        roomSelect.add(new Option("Pilih Ruangan", ""));
        offlineRooms.forEach(room => {
            roomSelect.add(new Option(room, room));
        });
    }
    const validOptions = type === "Online" ? onlinePlatforms : offlineRooms;
    if (validOptions.includes(previousRoom)) {
        roomSelect.value = previousRoom;
    } else {
        roomSelect.value = "";
    }
    meetingLinkField.hidden = type !== "Online";
    meetingLinkInput.required = type === "Online";
    breakoutRoomField.hidden = type !== "Online";
    breakoutRoomsSelect.required = type === "Online";
    meetingLinkInput.placeholder = type === "Online" ? "Masukkan tautan Google Meet, Zoom, atau Teams" : "";
    document.getElementById("offlineLabel").textContent = type === "Offline" ? "Offline / Tatap Muka (Dipilih)" : "Offline / Tatap Muka";
    document.getElementById("onlineLabel").textContent = type === "Online" ? "Online / Rapat Daring (Dipilih)" : "Online / Rapat Daring";
    if (savedType && savedType !== type) {
        sessionStorage.setItem("bookingType", type);
    }
    renderLockedMeetingType();
    checkAvailability();
}

function renderLockedMeetingType() {
    const radios = document.querySelectorAll('input[name="meetingType"]');
    radios.forEach(radio => {
        radio.disabled = true;
        const label = radio.closest("label");
        if (label) label.style.display = radio.checked ? "" : "none";
    });
    const typeSelect = document.querySelector(".type-select");
    if (!typeSelect || document.getElementById("meetingTypeHint")) return;
    const hint = document.createElement("p");
    hint.id = "meetingTypeHint";
    hint.className = "type-hint";
    if (editBookingId) {
        hint.textContent = "Tipe rapat tidak dapat diubah saat mengedit booking.";
    } else {
        hint.append("Tipe rapat dipilih pada langkah sebelumnya. ");
        const changeLink = document.createElement("a");
        const origin = sessionStorage.getItem("bookingOrigin") || "user";
        changeLink.href = `booking-baru.html?from=${origin}`;
        changeLink.textContent = "Ubah tipe rapat";
        hint.append(changeLink);
    }
    typeSelect.after(hint);
}

document.querySelectorAll('input[name="meetingType"]').forEach(radio => {
    radio.addEventListener("change", syncMeetingType);
});

function getSelectedFile() {
    return attachmentInput.files[0] || null;
}

function validateFile(file) {
    if (!file) return "";
    const extension = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
        return "Format lampiran harus PDF, DOCX, XLSX, atau PPTX.";
    }
    if (file.size > MAX_FILE_SIZE) {
        return "Ukuran lampiran melebihi batas 10 MB.";
    }
    return "";
}

function updateFileInfo() {
    const file = getSelectedFile();
    if (!file) {
        fileInfo.hidden = true;
        fileInfo.textContent = "";
        return;
    }
    const error = validateFile(file);
    fileInfo.hidden = false;
    fileInfo.textContent = error ? error : `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} MB`;
    fileInfo.style.color = error ? "#b52f36" : "#34445c";
}

attachmentInput.addEventListener("change", () => {
    updateFileInfo();
    clearFormMessage();
});

const uploadBox = document.getElementById("uploadBox");

uploadBox.addEventListener("dragover", event => {
    event.preventDefault();
    uploadBox.classList.add("drag-over");
});

uploadBox.addEventListener("dragleave", () => {
    uploadBox.classList.remove("drag-over");
});

uploadBox.addEventListener("drop", event => {
    event.preventDefault();
    uploadBox.classList.remove("drag-over");
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const transfer = new DataTransfer;
    transfer.items.add(file);
    attachmentInput.files = transfer.files;
    updateFileInfo();
    clearFormMessage();
});

function setAvailability(type, message) {
    availabilityMessage.className = `availability-message ${type}`;
    availabilityMessage.innerHTML = "";
    const title = document.createElement("strong");
    const detail = document.createElement("small");
    if (type === "available") {
        title.textContent = "✓ Ruangan dapat diperiksa";
    }
    detail.textContent = message;
    availabilityMessage.append(title, detail);
}

function checkAvailability() {
    const room = roomSelect.value;
    const date = dateInput.value;
    const start = startInput.value;
    const end = endInput.value;
    if (!room || !date || !start || !end) {
        setAvailability("available", "Pilih ruangan, tanggal, jam mulai, dan jam selesai.");
        return;
    }
    if (start >= end) {
        setAvailability("unavailable", "Jam selesai harus lebih akhir daripada jam mulai.");
        return;
    }
    const selectedDate = new Date(`${date}T00:00:00`);
    const today = new Date;
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
        setAvailability("unavailable", "Tanggal booking tidak boleh di masa lalu.");
        return;
    }
    setAvailability("warning", "Waktu dan tanggal valid. Ketersediaan aktual akan dipastikan saat terhubung ke database.");
}

[ roomSelect, dateInput, startInput, endInput ].forEach(element => {
    element.addEventListener("change", checkAvailability);
});

function setMinimumDate() {
    const now = new Date;
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const today = `${year}-${month}-${day}`;
    dateInput.min = today;
    dateInput.value = today;
}

function loadBookingType() {
    const savedType = editingBooking?.meeting_type || sessionStorage.getItem("bookingType");
    if (!editBookingId && savedType !== "Offline" && savedType !== "Online") {
        const origin = sessionStorage.getItem("bookingOrigin") || "user";
        window.location.replace(`booking-baru.html?from=${origin}`);
        return;
    }
    if (savedType === "Offline" || savedType === "Online") {
        const radio = document.querySelector(`input[name="meetingType"][value="${savedType}"]`);
        if (radio) radio.checked = true;
    }
    syncMeetingType();
    if (!editBookingId && savedType === "Online") {
        breakoutRoomsSelect.value = sessionStorage.getItem("breakoutRooms") || "";
    }
}

document.getElementById("cancelBooking").addEventListener("click", () => {
    if (isModalMode) {
        window.parent.postMessage({
            type: "CLOSE_EDIT_BOOKING"
        }, window.location.origin);
        return;
    }
    if (editBookingId) {
        window.location.href = "booking-saya.html";
        return;
    }
    const origin = sessionStorage.getItem("bookingOrigin") || "user";
    const bookingType = sessionStorage.getItem("bookingType");
    if (bookingType === "Online") {
        window.location.href = origin === "admin" ? "breakout-room.html?from=admin" : "breakout-room.html?from=user";
    } else {
        window.location.href = origin === "admin" ? "booking-baru.html?from=admin" : "booking-baru.html?from=user";
    }
});

form.addEventListener("submit", async event => {
    event.preventDefault();
    clearFormMessage();
    addParticipant();
    if (!form.reportValidity()) return;
    if (getMeetingType() === "Online" && !meetingLinkInput.value.trim()) {
        showFormMessage("Masukkan tautan rapat online.");
        meetingLinkInput.focus();
        return;
    }
    const fileError = validateFile(getSelectedFile());
    if (editBookingId && getSelectedFile()) {
        showFormMessage("Penggantian lampiran belum tersedia karena integrasi penyimpanan file belum dikonfigurasi. Lampiran lama tetap dipertahankan.");
        return;
    }
    if (fileError) {
        showFormMessage(fileError);
        return;
    }
    if (startInput.value >= endInput.value) {
        showFormMessage("Jam selesai harus lebih akhir daripada jam mulai.");
        endInput.focus();
        return;
    }
    const selectedDate = new Date(`${dateInput.value}T00:00:00`);
    const today = new Date;
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
        showFormMessage("Tanggal booking tidak boleh di masa lalu.");
        dateInput.focus();
        return;
    }
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        showFormMessage("Konfigurasi Supabase belum tersedia. Booking belum disimpan.");
        return;
    }
    submitButton.disabled = true;
    submitButton.textContent = "Memproses...";
    try {
        const {data: userData, error: userError} = await supabaseClient.auth.getUser();
        if (userError) throw userError;
        if (!userData.user) {
            showFormMessage("Silakan login terlebih dahulu sebelum mengajukan booking.");
            window.location.href = "index.html";
            return;
        }
        const selectedBreakoutRoom = breakoutRoomsSelect.value;
        const meetingType = getMeetingType();
        const booking = {
            title: document.getElementById("meetingTitle").value.trim(),
            room: roomSelect.value,
            meeting_type: meetingType,
            booking_date: dateInput.value,
            start_time: startInput.value,
            end_time: endInput.value,
            breakout_rooms: meetingType === "Online" ? selectedBreakoutRoom ? Number(selectedBreakoutRoom) : null : null,
            participants: [ ...participants ],
            purpose: document.getElementById("purpose").value.trim(),
            meeting_link: meetingType === "Online" ? meetingLinkInput.value.trim() : null,
            attachment_path: editingBooking?.attachment_path || null
        };
        if (editBookingId) {
            const {data: updatedRows, error: updateError} = await supabaseClient.from("bookings").update(booking).eq("id", editBookingId).eq("user_id", userData.user.id).select("id");
            if (updateError) throw updateError;
            if (!updatedRows?.length) {
                throw new Error("Booking tidak berhasil diperbarui. Periksa izin UPDATE Supabase.");
            }
        } else {
            const newBooking = {
                ...booking,
                user_id: userData.user.id,
                status: meetingType === "Online" ? "Disetujui" : "Menunggu"
            };
            const {error: insertError} = await supabaseClient.from("bookings").insert(newBooking);
            if (insertError) throw insertError;
        }
        showFormMessage(editBookingId ? "Perubahan booking berhasil disimpan." : getMeetingType() === "Online" ? "Meeting online berhasil dibuat." : "Booking berhasil diajukan dan menunggu persetujuan Admin.", true);
        if (isEditMode && isModalMode) {
            submitButton.disabled = true;
            submitButton.textContent = "Berhasil Disimpan";
            window.parent.postMessage({
                type: "BOOKING_UPDATED"
            }, window.location.origin);
            return;
        }
        if (!editBookingId) {
            form.reset();
            participants.splice(0, participants.length);
            renderParticipants();
            setMinimumDate();
            syncMeetingType();
        }
        const openMyBookings = document.createElement("button");
        openMyBookings.type = "button";
        openMyBookings.className = "submit-button";
        openMyBookings.textContent = "Lihat Booking Saya";
        openMyBookings.addEventListener("click", () => {
            const origin = sessionStorage.getItem("bookingOrigin");
            window.location.href = editBookingId ? "booking-saya.html" : origin === "admin" ? "pengajuan-masuk.html" : "booking-saya.html";
        });
        formMessage.appendChild(document.createElement("br"));
        formMessage.appendChild(openMyBookings);
    } catch (error) {
        console.error("Gagal menyimpan booking:", error);
        showFormMessage(`Booking gagal disimpan: ${error.message || "Terjadi kesalahan yang tidak diketahui."}`);
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = editBookingId ? "Simpan Perubahan" : "Ajukan Booking";
    }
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
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        window.location.href = "index.html";
        return;
    }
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
    const activeSidebar = isAdminBooking ? adminSidebar : userSidebar;
    if (activeSidebar) {
        activeSidebar.classList.toggle("open");
    }
});

document.getElementById("notificationButton").addEventListener("click", () => {
    showToast("Belum ada notifikasi baru.");
});

async function loadProfile() {
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        document.getElementById("profileName").textContent = "Pengguna";
        document.getElementById("profileEmail").textContent = "Mode demo";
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
        const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "Pengguna";
        document.getElementById("profileName").textContent = name;
        document.getElementById("profileEmail").textContent = user.email || "";
        document.getElementById("avatar").textContent = name.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
    } catch (error) {
        console.error("Profil tidak dapat dimuat:", error);
        showToast("Informasi akun tidak dapat dimuat.");
    }
}

async function loadBookingForEdit() {
    if (!editBookingId) return;
    try {
        const {data: authData, error: authError} = await supabaseClient.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) {
            window.location.replace("index.html");
            return;
        }
        const {data: data, error: error} = await supabaseClient.from("bookings").select("*").eq("id", editBookingId).eq("user_id", authData.user.id).single();
        if (error) throw error;
        editingBooking = data;
        const canEdit = data.status === "Menunggu" || data.status === "Ditolak" || data.meeting_type === "Online" && data.status === "Disetujui";
        if (!canEdit) {
            showFormMessage("Booking tidak dapat diubah karena telah disetujui oleh Admin.");
            submitButton.disabled = true;
            return;
        }
        const typeRadio = document.querySelector(`input[name="meetingType"][value="${data.meeting_type}"]`);
        if (typeRadio) {
            typeRadio.checked = true;
        }
        sessionStorage.setItem("bookingType", data.meeting_type);
        syncMeetingType();
        document.getElementById("meetingTitle").value = data.title || "";
        roomSelect.value = data.room || "";
        dateInput.value = data.booking_date || "";
        startInput.value = String(data.start_time || "").slice(0, 5);
        endInput.value = String(data.end_time || "").slice(0, 5);
        document.getElementById("purpose").value = data.purpose || "";
        meetingLinkInput.value = data.meeting_link || "";
        breakoutRoomsSelect.value = data.breakout_rooms ? String(data.breakout_rooms) : "";
        participants.splice(0, participants.length);
        if (Array.isArray(data.participants)) {
            participants.push(...data.participants);
        } else if (data.participants) {
            participants.push(String(data.participants));
        }
        participantInput.value = "";
        participantInput.required = participants.length === 0;
        renderParticipants();
        if (data.attachment_path) {
            fileInfo.hidden = false;
            fileInfo.textContent = `Lampiran saat ini: ${data.attachment_path}`;
        } else {
            fileInfo.hidden = true;
            fileInfo.textContent = "";
        }
        const heading = document.querySelector(".panel-heading h3");
        if (heading) {
            heading.textContent = "Edit Booking";
        }
        submitButton.textContent = "Simpan Perubahan";
        document.getElementById("cancelBooking").textContent = "Tutup";
        checkAvailability();
        console.log("Data booking berhasil dimuat:", data);
    } catch (error) {
        console.error("Gagal memuat booking:", error);
        showFormMessage(`Data booking gagal dimuat: ${error.message || "Silakan coba lagi."}`);
        submitButton.disabled = true;
    }
}

setMinimumDate();

loadBookingType();

loadProfile();

renderParticipants();

if (isEditMode) {
    loadBookingForEdit();
}

(() => {
    const calendarDays = document.getElementById("bookingCalendarDays");
    const monthLabel = document.getElementById("bookingCalendarMonth");
    const dateInput = document.getElementById("bookingDate");
    const roomInput = document.getElementById("room");
    const startInput = document.getElementById("startTime");
    const endInput = document.getElementById("endTime");
    const info = document.getElementById("bookingCalendarInfo");
    if (!calendarDays || !monthLabel || !dateInput) return;
    const rooms = [ "Ruang Meeting AI Lab", "Ruang Meeting Lantai 12B", "Ruang Rapat Rokan Lt. 20, Tower Pertamax, Grha Pertamina", "Ruang Rapat Merdeka", "Ruang Meeting Utama", "Ruang Diskusi Digital" ];
    const ACTIVE_STATUSES = [ "Disetujui", "Menunggu" ];
    const today = new Date;
    today.setHours(0, 0, 0, 0);
    let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    let selectedDate = dateInput.value || toKey(today);
    let bookings = [];
    function toKey(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }
    function fromKey(key) {
        const [y, m, d] = key.split("-").map(Number);
        return new Date(y, m - 1, d);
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
    function isActive(booking) {
        return ACTIVE_STATUSES.includes(normalizeStatus(booking.status));
    }
    function bookingsFor(key) {
        return bookings.filter(booking => String(booking.booking_date || "").slice(0, 10) === key && isActive(booking));
    }
    function getAvailability(key) {
        const dailyBookings = bookingsFor(key);
        const occupiedRooms = new Set(dailyBookings.map(booking => booking.room || booking.room_name).filter(Boolean));
        const full = rooms.every(room => occupiedRooms.has(room));
        return {
            full: full,
            label: full ? "Penuh" : "Tersedia",
            count: dailyBookings.length,
            occupied: occupiedRooms.size
        };
    }
    function renderCalendar() {
        const year = visibleMonth.getFullYear();
        const month = visibleMonth.getMonth();
        monthLabel.textContent = visibleMonth.toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric"
        });
        calendarDays.innerHTML = "";
        const firstDay = new Date(year, month, 1);
        const offset = (firstDay.getDay() + 6) % 7;
        const gridStart = new Date(year, month, 1 - offset);
        for (let i = 0; i < 42; i++) {
            const date = new Date(gridStart);
            date.setDate(gridStart.getDate() + i);
            const key = toKey(date);
            const availability = getAvailability(key);
            const button = document.createElement("button");
            button.type = "button";
            button.className = "booking-calendar-day";
            button.classList.add(availability.full ? "is-full" : "is-available");
            if (date.getMonth() !== month) {
                button.classList.add("other-month");
            }
            if (key === toKey(today)) {
                button.classList.add("is-today");
            }
            if (key === selectedDate) {
                button.classList.add("is-selected");
            }
            button.innerHTML = `\n                <span class="day-number">${date.getDate()}</span>\n                <span class="day-status">${availability.label}</span>\n            `;
            button.title = availability.full ? `Penuh — ${availability.count} booking aktif` : `Tersedia — ${availability.occupied} dari ${rooms.length} ruangan terpakai`;
            button.disabled = date < today;
            button.addEventListener("click", () => {
                selectedDate = key;
                dateInput.value = key;
                dateInput.dispatchEvent(new Event("change", {
                    bubbles: true
                }));
                renderCalendar();
            });
            calendarDays.appendChild(button);
        }
        updateCalendarInfo();
    }
    function updateCalendarInfo() {
        if (!info || !selectedDate) return;
        const availability = getAvailability(selectedDate);
        const readableDate = fromKey(selectedDate).toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
        if (availability.full) {
            info.textContent = `${readableDate}: tanggal penuh. Silakan pilih tanggal lain.`;
        } else {
            info.textContent = `${readableDate}: masih tersedia. ` + `${availability.occupied} dari ${rooms.length} ruangan memiliki booking aktif. ` + `Periksa kembali jam dan ruangan sebelum mengirim booking.`;
        }
    }
    async function loadCalendarBookings() {
        if (typeof supabaseClient === "undefined" || !supabaseClient.from) {
            console.error("supabaseClient belum tersedia.");
            if (info) {
                info.textContent = "Supabase belum terhubung. Periksa file supabase.js.";
            }
            return;
        }
        try {
            const {data: data, error: error} = await supabaseClient.from("bookings").select("room, booking_date, start_time, end_time, status");
            if (error) {
                console.error("Error Supabase kalender:", {
                    message: error.message,
                    code: error.code,
                    details: error.details,
                    hint: error.hint
                });
                throw error;
            }
            bookings = data || [];
            console.log("Data booking kalender berhasil dimuat:", bookings.length, "data");
            renderCalendar();
        } catch (error) {
            console.error("Gagal memuat kalender:", error);
            if (info) {
                info.textContent = `Kalender gagal dimuat: ${error.message || "Periksa koneksi Supabase dan izin akses tabel bookings."}`;
            }
            calendarDays.innerHTML = "";
        }
    }
    document.getElementById("calendarPrev")?.addEventListener("click", () => {
        visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
        renderCalendar();
    });
    document.getElementById("calendarNext")?.addEventListener("click", () => {
        visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
        renderCalendar();
    });
    document.getElementById("calendarTodayBtn")?.addEventListener("click", () => {
        visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        selectedDate = toKey(today);
        dateInput.value = selectedDate;
        renderCalendar();
    });
    dateInput.addEventListener("change", () => {
        if (!dateInput.value) return;
        selectedDate = dateInput.value;
        const date = fromKey(selectedDate);
        visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
        renderCalendar();
    });
    [ roomInput, startInput, endInput ].forEach(input => {
        input?.addEventListener("change", updateCalendarInfo);
    });
    dateInput.min = toKey(today);
    if (!dateInput.value) {
        dateInput.value = toKey(today);
    }
    selectedDate = dateInput.value;
    loadCalendarBookings();
})();

function renderParticipants() {
    const participantList = document.getElementById("participantList");
    if (!participantList) return;
    participantList.innerHTML = "";
    if (!Array.isArray(participants)) {
        return;
    }
    participants.forEach((participant, index) => {
        const item = document.createElement("div");
        item.className = "participant-item";
        const name = document.createElement("span");
        name.textContent = typeof participant === "string" ? participant : participant.name || participant.email || `Peserta ${index + 1}`;
        item.appendChild(name);
        participantList.appendChild(item);
    });
}

function addParticipant() {
    const participantInput = document.getElementById("participantInput");
    if (!participantInput) {
        console.error("Input peserta tidak ditemukan.");
        return;
    }
    const participantName = participantInput.value.trim();
    if (!participantName) {
        participantInput.focus();
        return;
    }
    participants.push(participantName);
    participantInput.value = "";
    participantInput.required = false;
    renderParticipants();
}
