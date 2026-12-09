const loginForm = document.getElementById("loginForm");

const forgotForm = document.getElementById("forgotForm");

const loginCard = document.getElementById("loginCard");

const forgotCard = document.getElementById("forgotCard");

const registerText = document.getElementById("registerText");

const loginMessage = document.getElementById("loginMessage");

const resetMessage = document.getElementById("resetMessage");

function showMessage(element, text, type = "error") {
    element.textContent = text;
    element.className = `message show ${type}`;
}

function clearMessage(element) {
    element.textContent = "";
    element.className = "message";
}

function isSupabaseReady() {
    return typeof supabaseClient !== "undefined" && supabaseClient.auth;
}

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const identifier = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    clearMessage(loginMessage);
    if (!identifier || !password) {
        showMessage(loginMessage, "Silakan isi email/username dan kata sandi terlebih dahulu.");
        return;
    }
    if (!isSupabaseReady()) {
        showMessage(loginMessage, "Supabase belum terhubung. Periksa file supabase.js.");
        return;
    }
    const submitButton = loginForm.querySelector('button[type="submit"], input[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    try {
        showMessage(loginMessage, "Sedang memproses login...", "success");
        let loginEmail = identifier;
        if (!identifier.includes("@")) {
            const {data: emailResult, error: lookupError} = await supabaseClient.rpc("get_email_by_username", {
                p_username: identifier
            });
            if (lookupError) throw lookupError;
            if (!emailResult) {
                throw new Error("USERNAME_NOT_FOUND");
            }
            loginEmail = emailResult;
        }
        const {data: data, error: error} = await supabaseClient.auth.signInWithPassword({
            email: loginEmail,
            password: password
        });
        if (error) throw error;
        if (!data.session || !data.user) {
            throw new Error("Sesi login tidak berhasil dibuat.");
        }
        const {data: profile, error: profileError} = await supabaseClient.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
        if (profileError) {
            console.error("Gagal memeriksa role:", profileError);
            await supabaseClient.auth.signOut();
            showMessage(loginMessage, "Role akun gagal diverifikasi. Silakan coba lagi.");
            return;
        }
        if (!profile) {
            await supabaseClient.auth.signOut();
            showMessage(loginMessage, "Profil akun belum ditemukan. Hubungi administrator.");
            return;
        }
        showMessage(loginMessage, "Login berhasil. Mengalihkan halaman...", "success");
        if (profile.role === "admin") {
            window.location.replace("dashboard-admin.html");
        } else if (profile.role === "user") {
            window.location.replace("dashboard.html");
        } else {
            await supabaseClient.auth.signOut();
            showMessage(loginMessage, "Role akun tidak valid. Hubungi administrator.");
        }
    } catch (error) {
        console.error("Login Supabase gagal:", error);
        let message = "Login gagal. Periksa email/username dan kata sandi.";
        if (error.message === "USERNAME_NOT_FOUND") {
            message = "Username tidak ditemukan.";
        } else if (error.message?.toLowerCase().includes("email not confirmed")) {
            message = "Email belum diverifikasi. Periksa inbox email kamu.";
        } else if (error.message?.toLowerCase().includes("fetch") || error.message?.toLowerCase().includes("network")) {
            message = "Tidak dapat terhubung ke Supabase. Periksa koneksi.";
        }
        showMessage(loginMessage, message, "error");
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
});

document.getElementById("forgotPasswordLink")?.addEventListener("click", function(event) {
    event.preventDefault();
    loginCard.hidden = true;
    forgotCard.hidden = false;
    registerText.hidden = true;
    clearMessage(loginMessage);
    clearMessage(resetMessage);
});

document.getElementById("backToLogin")?.addEventListener("click", function(event) {
    event.preventDefault();
    forgotCard.hidden = true;
    loginCard.hidden = false;
    registerText.hidden = false;
    clearMessage(resetMessage);
});

forgotForm?.addEventListener("submit", async function(event) {
    event.preventDefault();
    const email = document.getElementById("resetEmail").value.trim();
    clearMessage(resetMessage);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage(resetMessage, "Masukkan alamat email dengan format yang valid.");
        return;
    }
    if (!isSupabaseReady()) {
        showMessage(resetMessage, "Supabase belum terhubung. Periksa file supabase.js.");
        return;
    }
    const submitButton = forgotForm.querySelector('button[type="submit"], input[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    try {
        showMessage(resetMessage, "Sedang mengirim instruksi pemulihan...", "success");
        const {error: error} = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password.html`
        });
        if (error) throw error;
        showMessage(resetMessage, "Jika email terdaftar, instruksi pemulihan akan dikirim. Periksa inbox dan folder Spam.", "success");
    } catch (error) {
        console.error("Permintaan reset gagal:", error);
        showMessage(resetMessage, "Permintaan belum berhasil diproses. Periksa koneksi dan konfigurasi Supabase, lalu coba lagi.");
    } finally {
        if (submitButton) submitButton.disabled = false;
    }
});

document.getElementById("registerLink")?.addEventListener("click", function(event) {
    event.preventDefault();
    window.location.href = "register.html";
});
