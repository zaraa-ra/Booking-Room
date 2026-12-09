const forgotPasswordForm = document.getElementById("forgotPasswordForm");

const forgotEmail = document.getElementById("forgotEmail");

const forgotMessage = document.getElementById("forgotPasswordMessage");

const sendResetButton = document.getElementById("sendResetButton");

forgotPasswordForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const email = forgotEmail.value.trim();
    forgotMessage.textContent = "";
    forgotMessage.className = "message";
    if (!forgotEmail.validity.valid || !email) {
        showMessage("Masukkan alamat email dengan format yang benar.", "error");
        return;
    }
    sendResetButton.disabled = true;
    sendResetButton.textContent = "Mengirim...";
    try {
        const {error: error} = await supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password.html`
        });
        if (error) throw error;
        showMessage("Jika email tersebut terdaftar, instruksi pemulihan akan dikirim. Silakan periksa kotak masuk atau folder spam.", "success");
    } catch (error) {
        showMessage("Permintaan belum berhasil diproses. Periksa koneksi dan konfigurasi Supabase, lalu coba lagi.", "error");
        console.error(error);
    } finally {
        sendResetButton.disabled = false;
        sendResetButton.textContent = "Kirim Tautan Pemulihan";
    }
});

function showMessage(message, type) {
    forgotMessage.textContent = message;
    forgotMessage.className = `message show ${type}`;
}
