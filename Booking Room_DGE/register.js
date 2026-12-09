const registerForm = document.getElementById("registerForm");

const registerMessage = document.getElementById("registerMessage");

registerForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const fullName = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    registerMessage.className = "message";
    registerMessage.textContent = "";
    if (!fullName) {
        showMessage("Nama lengkap wajib diisi.", "error");
        return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage("Masukkan alamat email yang valid.", "error");
        return;
    }
    if (password.length < 8) {
        showMessage("Kata sandi harus terdiri dari minimal 8 karakter.", "error");
        return;
    }
    if (password !== confirmPassword) {
        showMessage("Konfirmasi kata sandi tidak cocok.", "error");
        return;
    }
    if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
        showMessage("Supabase belum terhubung. Periksa konfigurasi supabase.js.", "error");
        return;
    }
    const submitButton = registerForm.querySelector('button[type="submit"]');
    if (submitButton) {
        submitButton.disabled = true;
    }
    try {
        showMessage("Sedang membuat akun...", "success");
        const {data: data, error: error} = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: fullName
                }
            }
        });
        if (error) {
            throw error;
        }
        if (data.user && data.user.identities?.length === 0) {
            showMessage("Email ini mungkin sudah terdaftar. Coba login atau gunakan fitur lupa kata sandi.", "error");
            return;
        }
        if (data.session) {
            showMessage("Registrasi berhasil! Akun kamu sudah dibuat. Silakan login.", "success");
        } else {
            showMessage("Registrasi berhasil. Periksa email untuk verifikasi akun sebelum login.", "success");
        }
        registerForm.reset();
    } catch (error) {
        console.error("Kesalahan registrasi Supabase:", error);
        showMessage(error.message || "Registrasi gagal. Periksa koneksi dan konfigurasi Supabase.", "error");
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
        }
    }
});

function showMessage(message, type) {
    registerMessage.textContent = message;
    registerMessage.className = `message show ${type}`;
}
