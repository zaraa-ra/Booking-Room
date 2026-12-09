(() => {
    "use strict";
    const $ = id => document.getElementById(id);
    function showTodayDate() {
        const today = new Date;
        $("todayDate").textContent = today.toLocaleDateString("id-ID", {
            weekday: "long",
            day: "2-digit",
            month: "long",
            year: "numeric",
            timeZone: "Asia/Jakarta"
        });
    }
    function getToday() {
        return new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Jakarta",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date);
    }
    function formatTime(value) {
        if (!value) return "—";
        return String(value).slice(0, 5).replace(":", ".");
    }
    function formatMeetingTime(booking) {
        const start = formatTime(booking.start_time);
        const end = formatTime(booking.end_time);
        return `${start} – ${end} WIB`;
    }
    const breakoutRoomNames = [ "1. LANAP", "2. DEV 1", "2.1 IAM", "2.2 DIGITAL TWIN", "3.4 PSAK 71", "2.4 EMS", "2.5 GERBONG 1", "2.6 GERBONG", "2.7 DIGITAL SIGNATURE AGGREGATOR", "3. DEV 2", "3.1 EARSIP - ELARCH", "3.2 DASHBOARD KORPORAT", "3.3 WELCOME", "3.4 PNM", "3.5 GERBONG 3", "3.6 GERBONG 4", "3.7 GERBONG 5", "3.8 ANAPLAN", "3.9 ANAPLAN NP", "4. OPS", "4.1 OPS 2", "5. STD", "6. PLN", "7. EXTERNAL", "8.1 INTERVIEW 1", "8.2 INTERVIEW 2", "Room 20", "8.3 INTERVIEW 3" ];
    function formatBreakoutRooms(value) {
        if (value === null || value === undefined || value === "") {
            return "—";
        }
        const number = Number(value);
        if (Number.isInteger(number) && number >= 1 && number <= breakoutRoomNames.length) {
            return breakoutRoomNames[number - 1];
        }
        return "—";
    }
    async function checkAdmin() {
        if (typeof supabaseClient === "undefined" || !supabaseClient.auth) {
            throw new Error("Supabase belum terhubung. Periksa supabase.js.");
        }
        const {data: data, error: error} = await supabaseClient.auth.getUser();
        if (error || !data.user) {
            window.location.replace("index.html");
            return false;
        }
        const {data: profile, error: profileError} = await supabaseClient.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
        if (profileError) {
            throw new Error("Role admin gagal diperiksa: " + profileError.message);
        }
        if (profile?.role !== "admin") {
            window.location.replace("dashboard.html");
            return false;
        }
        return true;
    }
    async function loadSchedule() {
        const tbody = $("scheduleTableBody");
        const message = $("scheduleMessage");
        tbody.innerHTML = `\n            <tr>\n                <td colspan="5">Memuat jadwal meeting hari ini...</td>\n            </tr>\n        `;
        message.textContent = "Mengambil jadwal meeting hari ini yang telah disetujui.";
        try {
            const today = getToday();
            const {data: bookings, error: bookingError} = await supabaseClient.from("bookings").select("*").eq("booking_date", today).eq("meeting_type", "Online").order("start_time", {
                ascending: true
            });
            if (bookingError) throw bookingError;
            const approvedBookings = (bookings || []).filter(booking => {
                const status = String(booking.status || "").toLowerCase();
                return status.includes("setuju") || status.includes("approved");
            });
            tbody.innerHTML = "";
            if (approvedBookings.length === 0) {
                tbody.innerHTML = `\n                    <tr>\n                        <td colspan="5">\n                            Tidak ada jadwal meeting yang disetujui untuk hari ini.\n                        </td>\n                    </tr>\n                `;
                message.textContent = `Jadwal meeting hari ini (${today}): 0`;
                return;
            }
            const userIds = [ ...new Set(approvedBookings.map(booking => booking.user_id).filter(Boolean)) ];
            console.log("Data booking:", approvedBookings);
            console.log("Daftar user ID:", userIds);
            let nameByUserId = new Map;
            if (userIds.length > 0) {
                const {data: profiles, error: profileError} = await supabaseClient.from("profiles").select("id, full_name").in("id", userIds);
                if (profileError) throw profileError;
                console.log("Data profiles:", profiles);
                console.log("Error profiles:", profileError);
                console.log("Semua User ID booking:", userIds);
                console.table(profiles);
                console.table(approvedBookings.map(booking => ({
                    booking_id: booking.id,
                    user_id: booking.user_id,
                    nama_pemesan: nameByUserId.get(String(booking.user_id)) || "Nama tidak tersedia"
                })));
                nameByUserId = new Map((profiles || []).map(profile => [ String(profile.id), profile.full_name ]));
                console.log("Peta nama pemesan:", [ ...nameByUserId.entries() ]);
                console.table(approvedBookings.map(booking => ({
                    user_id: booking.user_id,
                    nama_pemesan: nameByUserId.get(String(booking.user_id)) || "Nama tidak tersedia"
                })));
            }
            approvedBookings.forEach(booking => {
                const row = document.createElement("tr");
                const requesterCell = document.createElement("td");
                requesterCell.textContent = nameByUserId.get(String(booking.user_id)) || "Nama tidak tersedia";
                const titleCell = document.createElement("td");
                titleCell.textContent = booking.title || booking.meeting_title || "Judul belum tersedia";
                const platformCell = document.createElement("td");
                platformCell.textContent = booking.room || booking.room_name || "Platform belum ditentukan";
                const breakoutCell = document.createElement("td");
                breakoutCell.textContent = formatBreakoutRooms(booking.breakout_rooms);
                const timeCell = document.createElement("td");
                timeCell.textContent = formatMeetingTime(booking);
                row.append(requesterCell, titleCell, platformCell, breakoutCell, timeCell);
                tbody.appendChild(row);
            });
        } catch (error) {
            console.error("Gagal memuat jadwal meeting:", error);
            tbody.innerHTML = `\n                <tr>\n                    <td colspan="5">Jadwal gagal dimuat.</td>\n                </tr>\n            `;
            message.textContent = "Terjadi kesalahan saat mengambil jadwal: " + error.message;
        }
    }
    async function init() {
        showTodayDate();
        try {
            const isAdmin = await checkAdmin();
            if (!isAdmin) return;
            await loadSchedule();
        } catch (error) {
            console.error(error);
            $("scheduleMessage").textContent = error.message;
            $("scheduleTableBody").innerHTML = `\n                <tr>\n                    <td colspan="5">Gagal memuat jadwal meeting.</td>\n                </tr>\n            `;
        }
    }
    $("refreshSchedule").addEventListener("click", loadSchedule);
    $("mobileMenu").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });
    init();
})();
