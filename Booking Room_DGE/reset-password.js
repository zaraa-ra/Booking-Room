const resetForm = document.getElementById("resetPasswordForm");

const resetResult = document.getElementById("resetResult");

let recoverySessionReady = false;

function showResetResult(message, type) {
    resetResult.textContent = message;
    resetResult.className = `message show ${type}`;
}

supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
        recoverySessionReady = true;
    }
});

resetForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    const password = document.getElementById("newPassword").value;
    const confirmation = document.getElementById("confirmNewPassword").value;
    if (password.length < 8) {
        showResetResult("Kata sandi harus terdiri dari minimal 8 karakter.", "error");
        return;
    }
    if (password !== confirmation) {
        showResetResult("Konfirmasi kata sandi tidak cocok.", "error");
        return;
    }
    try {
        const {data: data, error: sessionError} = await supabaseClient.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session || !recoverySessionReady) {
            showResetResult("Sesi pemulihan belum terverifikasi. Buka kembali tautan terbaru dari email pemulihan.", "error");
            return;
        }
        const {error: error} = await supabaseClient.auth.updateUser({
            password: password
        });
        if (error) throw error;
        showResetResult("Kata sandi berhasil diperbarui. Silakan login kembali.", "success");
        resetForm.reset();
        await supabaseClient.auth.signOut();
    } catch (error) {
        console.error(error);
        showResetResult("Kata sandi belum berhasil diperbarui. Tautan mungkin kedaluwarsa atau sesi tidak valid. Minta tautan pemulihan baru.", "error");
    }
});
