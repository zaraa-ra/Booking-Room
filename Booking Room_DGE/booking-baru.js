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

const offlineCard = document.getElementById("offlineCard");

const onlineCard = document.getElementById("onlineCard");

const selectedTypeText = document.getElementById("selectedTypeText");

const continueButton = document.getElementById("continueButton");

const cancelButton = document.getElementById("cancelButton");

const toast = document.getElementById("toast");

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

function getSelectedType() {
    const selected = document.querySelector('input[name="bookingType"]:checked');
    return selected ? selected.value : null;
}

function updateSelectedType() {
    const type = getSelectedType();
    offlineCard.classList.toggle("selected", type === "Offline");
    onlineCard.classList.toggle("selected", type === "Online");
    selectedTypeText.textContent = type === "Online" ? "Online / Rapat Daring" : "Offline / Tatap Muka";
}

document.querySelectorAll('input[name="bookingType"]').forEach(input => {
    input.addEventListener("change", updateSelectedType);
});

continueButton.addEventListener("click", () => {
    const type = getSelectedType();
    if (!type) {
        showToast("Silakan pilih tipe booking terlebih dahulu.");
        return;
    }
    sessionStorage.setItem("bookingOrigin", bookingOrigin);
    sessionStorage.setItem("bookingType", type);
    if (type === "Online") {
        window.location.href = "breakout-room.html";
    } else {
        sessionStorage.removeItem("breakoutRooms");
        window.location.href = "form-booking.html";
    }
});

cancelButton.addEventListener("click", () => {
    const origin = sessionStorage.getItem("bookingOrigin");
    window.location.href = origin === "admin" ? "dashboard-admin.html" : "dashboard.html";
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
        console.error("Logout gagal:", error);
        showToast("Tidak dapat logout. Silakan coba lagi.");
    }
});

const mobileMenu = document.getElementById("mobileMenu");

if (mobileMenu) {
    mobileMenu.addEventListener("click", () => {
        const activeSidebar = isAdminBooking ? adminSidebar : userSidebar;
        if (activeSidebar) {
            activeSidebar.classList.toggle("open");
        }
    });
}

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

updateSelectedType();

loadProfile();
