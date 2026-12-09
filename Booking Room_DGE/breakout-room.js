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

const roomNames = [ "1. LANAP", "2. DEV 1", "2.1 IAM", "2.2 DIGITAL TWIN", "3.4 PSAK 71", "2.4 EMS", "2.5 GERBONG 1", "2.6 GERBONG", "2.7 DIGITAL SIGNATURE AGGREGATOR", "3. DEV 2", "3.1 EARSIP - ELARCH", "3.2 DASHBOARD KORPORAT", "3.3 WELCOME", "3.4 PNM", "3.5 GERBONG 3", "3.6 GERBONG 4", "3.7 GERBONG 5", "3.8 ANAPLAN", "3.9 ANAPLAN NP", "4. OPS", "4.1 OPS 2", "5. STD", "6. PLN", "7. EXTERNAL", "8.1 INTERVIEW 1", "8.2 INTERVIEW 2", "Room 20", "8.3 INTERVIEW 3" ];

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
        radio.setAttribute("aria-label", `${number} breakout room`);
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
    if (selectedRooms >= 1 && selectedRooms <= 28) {
        selectedSummary.textContent = `Dipilih: ${selectedRooms} breakout room di Zoom`;
        selectedCount.textContent = `${selectedRooms} breakout room`;
        continueButton.disabled = false;
    } else {
        selectedSummary.textContent = "Pilih jumlah breakout room.";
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
