const bookingParams = new URLSearchParams(window.location.search);

const bookingFrom = bookingParams.get("from");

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

const roomGrid = document.getElementById("roomGrid");

const selectedSummary = document.getElementById("selectedSummary");

const selectedCount = document.getElementById("selectedCount");

const continueButton = document.getElementById("continueButton");

const toast = document.getElementById("toast");

const roomNames = [ "0. DGE", "1.0. DEV 1", "1.1. GERBONG 1", "1.2. GERBONG 2", "1.3. GERBONG 7", "1.4. DEV 1 - EKSTERNAL 1", "1.5. DEV 1 - EKSTERNAL 2", "1.6. DEV 1 - EKSTERNAL 3", "2.0. DEV 2", "2.1. GERBONG 3", "2.2. GERBONG 4", "2.3. GERBONG 5", "2.4. GERBONG 6", "2.5. GERBONG ANAPLAN", "2.6. DEV 2 - EKSTERNAL 1", "2.7. DEV 2 - EKSTERNAL 2", "2.8. DEV 2 - EKSTERNAL 3", "3.0. OPS", "3.1. SUPPORT", "3.2. SYSTEM & SECURITY", "3.3. OPS - EKSTERNAL 1", "3.4. OPS - EKSTERNAL 2", "3.5. OPS - EKSTERNAL 3", "4.0. STD", "4.1. SEKTOR PUBLIK", "4.2. SEKTOR PLN", "4.3. AI & DATA", "4.4. STD - EKSTERNAL 1", "4.5. STD - EKSTERNAL 2", "4.6. STD - EKSTERNAL 3", "5.1. EKSTERNAL - NIHIWATU", "5.2. EKSTERNAL - MENGANTI", "5.3. EKSTERNAL - SERUNI", "5.4. EKSTERNAL - SADRANAN", "5.5. EKSTERNAL - WALAKIRI", "6.1. INTERVIEW 1", "6.2. INTERVIEW 2", "6.3. INTERVIEW 3" ];

let selectedRooms = Number(sessionStorage.getItem("breakoutRooms")) || 0;

let toastTimer;

function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3e3);
}

function renderRoomOptions() {
    roomGrid.replaceChildren();
    for (let number = 1; number <= roomNames.length; number++) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "room-option";
        option.setAttribute("aria-pressed", String(selectedRooms === number));
        const roomNumber = document.createElement("span");
        roomNumber.className = "room-number";
        roomNumber.textContent = roomNames[number - 1];
        const caption = document.createElement("span");
        caption.className = "room-caption";
        caption.textContent = "Breakout Room";
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "breakoutRooms";
        radio.className = "room-radio";
        radio.value = number;
        radio.checked = selectedRooms === number;
        radio.tabIndex = -1;
        radio.setAttribute("aria-label", roomNames[number - 1]);
        option.append(roomNumber, caption, radio);
        option.addEventListener("click", () => {
            selectedRooms = number;
            sessionStorage.setItem("breakoutRooms", String(number));
            sessionStorage.setItem("breakoutRoomName", roomNames[number - 1]);
            updateSelection();
        });
        roomGrid.appendChild(option);
    }
}

function updateSelection() {
    const options = roomGrid.querySelectorAll(".room-option");
    options.forEach((option, index) => {
        const isSelected = index + 1 === selectedRooms;
        option.classList.toggle("selected", isSelected);
        option.setAttribute("aria-pressed", String(isSelected));
        option.querySelector("input").checked = isSelected;
    });
    if (selectedRooms >= 1 && selectedRooms <= roomNames.length) {
        selectedSummary.textContent = `Dipilih: ${roomNames[selectedRooms - 1]}`;
        selectedCount.textContent = roomNames[selectedRooms - 1];
        continueButton.disabled = false;
    } else {
        selectedSummary.textContent = "Pilih breakout room.";
        selectedCount.textContent = "Belum dipilih";
        continueButton.disabled = true;
    }
}

continueButton.addEventListener("click", () => {
    if (selectedRooms < 1 || selectedRooms > roomNames.length) {
        showToast("Silakan pilih breakout room terlebih dahulu.");
        return;
    }
    sessionStorage.setItem("breakoutRooms", String(selectedRooms));
    sessionStorage.setItem("breakoutRoomName", roomNames[selectedRooms - 1]);
    sessionStorage.setItem("bookingType", "Online");
    window.location.href = "form-booking.html";
});

document.getElementById("backButton").addEventListener("click", () => {
    window.location.href = isAdminBooking ? "booking-baru.html?from=admin" : "booking-baru.html?from=user";
});

document.getElementById("mobileMenu").addEventListener("click", () => {
    const activeSidebar = isAdminBooking ? adminSidebar : userSidebar;
    if (activeSidebar) {
        activeSidebar.classList.toggle("open");
    }
});

document.getElementById("profileButton").addEventListener("click", () => {
    const menu = document.getElementById("profileMenu");
    menu.hidden = !menu.hidden;
});

document.addEventListener("click", event => {
    const menu = document.getElementById("profileMenu");
    const button = document.getElementById("profileButton");
    if (menu && button && !menu.contains(event.target) && !button.contains(event.target)) {
        menu.hidden = true;
    }
});

document.getElementById("profileInfoButton").addEventListener("click", () => {
    const email = document.getElementById("profileEmail").textContent;
    showToast(`Akun: ${email}`);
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
        console.error("Logout gagal:", error);
        showToast("Tidak dapat logout. Silakan coba lagi.");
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
        console.error("Gagal memuat profil:", error);
        showToast("Informasi akun tidak dapat dimuat.");
    }
}

if (sessionStorage.getItem("bookingType") !== "Online") {
    sessionStorage.setItem("bookingType", "Online");
}

renderRoomOptions();

updateSelection();

loadProfile();
