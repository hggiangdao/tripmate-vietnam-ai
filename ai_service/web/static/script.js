let currentThreadId = localStorage.getItem("tripmate_vn_thread_id") || null;
let latestItineraryMarkdown = "";
let isBusy = false;

function formatVND(amount) {
    if (!amount && amount !== 0) return "Chưa rõ";
    return Number(amount).toLocaleString("vi-VN") + "đ";
}

function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function renderMarkdown(md) {
    if (typeof marked !== "undefined") {
        return marked.parse(md || "");
    }
    return escapeHtml(md || "").replace(/\n/g, "<br>");
}

function showError(msg) {
    const el = document.getElementById("errorBanner");
    el.textContent = msg;
    el.classList.remove("hidden");
}

function hideError() {
    const el = document.getElementById("errorBanner");
    el.classList.add("hidden");
    el.textContent = "";
}

function setBusy(busy, statusText = "Các AI Agent đang phân tích, kiểm tra thời tiết & khoảng cách...") {
    isBusy = busy;
    const sendBtn = document.getElementById("sendBtn");
    const sendLabel = document.getElementById("sendLabel");
    const sendSpinner = document.getElementById("sendSpinner");

    sendBtn.disabled = busy;
    sendLabel.classList.toggle("hidden", busy);
    sendSpinner.classList.toggle("hidden", !busy);

    document.querySelectorAll(".pkg-choose-btn").forEach((b) => {
        b.disabled = busy;
    });

    const existing = document.getElementById("typingRow");
    if (existing) existing.remove();

    if (busy) {
        const stream = document.getElementById("chatStream");
        const row = document.createElement("div");
        row.id = "typingRow";
        row.className = "msg-row assistant";
        row.innerHTML = `<div class="typing-box"><span class="spinner"></span><span>${escapeHtml(statusText)}</span></div>`;
        stream.appendChild(row);
        stream.scrollTop = stream.scrollHeight;
    }
}

function updateSidebar(data) {
    const req = data.requirements || {};
    document.getElementById("stOrigin").textContent = req.origin || "Chưa rõ";
    document.getElementById("stDuration").textContent = req.duration_days ? `${req.duration_days} ngày` : "Chưa rõ";
    document.getElementById("stBudget").textContent = req.budget_vnd ? formatVND(req.budget_vnd) : "Chưa rõ";
    document.getElementById("stTravelers").textContent = `${req.travelers || 2} người`;
    document.getElementById("threadLabel").textContent = `Phiên: ${data.thread_id || "-"}`;

    const tagsEl = document.getElementById("stInterests");
    tagsEl.innerHTML = "";
    (req.interests || []).forEach((tag) => {
        const chip = document.createElement("span");
        chip.className = "tag-chip";
        chip.textContent = `#${tag}`;
        tagsEl.appendChild(chip);
    });

    const selEl = document.getElementById("stSelectedPkg");
    if (data.selected_package) {
        selEl.textContent = `✅ Đã chọn: ${data.selected_package.tier_label} — ${data.selected_package.destination_name}`;
        selEl.classList.remove("hidden");
    } else {
        selEl.classList.add("hidden");
    }

    // Update 4-step progress stepper
    const stage = data.stage || "collecting_info";
    const steps = document.querySelectorAll("#stageStepper .step");
    steps.forEach((s) => s.classList.remove("active", "done"));

    if (stage === "collecting_info") {
        steps[0].classList.add("active");
    } else if (stage === "awaiting_package_choice") {
        steps[0].classList.add("done");
        steps[1].classList.add("done");
        steps[2].classList.add("active");
    } else if (stage === "itinerary_ready") {
        steps[0].classList.add("done");
        steps[1].classList.add("done");
        steps[2].classList.add("done");
        steps[3].classList.add("active");
    }

    // Show quick edit chips & top PDF button when itinerary is ready
    const quickEdits = document.getElementById("quickEdits");
    const pdfBtn = document.getElementById("exportPdfTopBtn");
    if (data.itinerary_markdown) {
        latestItineraryMarkdown = data.itinerary_markdown;
        quickEdits.classList.remove("hidden");
        pdfBtn.classList.remove("hidden");
    } else {
        quickEdits.classList.add("hidden");
        pdfBtn.classList.add("hidden");
    }
}

function buildPackagesHtml(packages) {
    if (!packages || !packages.length) return "";
    const cards = packages
        .map((p) => {
            const prosHtml = (p.pros || []).map((x) => `<li>${escapeHtml(x)}</li>`).join("");
            const consHtml = (p.cons || []).map((x) => `<li>${escapeHtml(x)}</li>`).join("");
            const recBadge = p.recommended ? `<span class="rec-badge">⭐ Đề xuất</span>` : "";

            return `
            <div class="pkg-card tier-${escapeHtml(p.tier)}">
                <div class="pkg-head">
                    <span class="tier-badge">${escapeHtml(p.tier_label)}</span>
                    ${recBadge}
                </div>
                <div class="pkg-dest">${escapeHtml(p.destination_name)}</div>
                <div class="pkg-tagline">${escapeHtml(p.reason || p.tagline)}</div>
                <div class="pkg-price">
                    <strong>~${formatVND(p.estimated_total_vnd)}</strong>
                    <small>~${formatVND(p.per_person_vnd)}/người • ${escapeHtml(p.budget_status)}</small>
                </div>
                <div class="pkg-weather">${escapeHtml(p.weather_badge)}</div>
                <div class="pkg-meta">
                    <div>🚐 <strong>Di chuyển:</strong> ${escapeHtml(p.transport_mode)} (${escapeHtml(p.travel_time)})</div>
                    <div>🏨 <strong>Lưu trú:</strong> ${escapeHtml(p.accommodation_type)}</div>
                </div>
                <div>
                    <small style="color:#86efac;font-weight:700;">Ưu điểm:</small>
                    <ul class="pkg-list">${prosHtml}</ul>
                </div>
                <div>
                    <small style="color:#fca5a5;font-weight:700;">Lưu ý:</small>
                    <ul class="pkg-list cons">${consHtml}</ul>
                </div>
                <button class="pkg-choose-btn" onclick="selectPackage('${escapeHtml(p.tier)}')">
                    Chọn ${escapeHtml(p.tier_label)} → Lập lịch trình
                </button>
            </div>`;
        })
        .join("");

    return `<div class="packages-grid">${cards}</div>`;
}

function buildCostSummaryHtml(pkg) {
    if (!pkg || !pkg.cost_breakdown || !pkg.cost_breakdown.length) return "";
    const icons = ["🚐", "🏨", "🍜", "🎟️"];
    const itemsHtml = pkg.cost_breakdown
        .map(
            (item, idx) => `
            <div class="cost-tile">
                <span class="cost-label">${icons[idx] || "📌"} ${escapeHtml(item.category)}</span>
                <strong>${formatVND(item.amount_vnd)}</strong>
                <small>${escapeHtml(item.note)}</small>
            </div>`
        )
        .join("");

    return `
    <div class="cost-strip">
        <div class="cost-strip-header">
            <div>
                <span class="cost-strip-badge">${escapeHtml(pkg.tier_label)} • ${escapeHtml(pkg.destination_name)}</span>
                <h4>💰 Tổng chi phí dự kiến: <span>${formatVND(pkg.estimated_total_vnd)}</span></h4>
            </div>
            <div class="cost-strip-sub">
                <strong>~${formatVND(pkg.per_person_vnd)} / người</strong>
                <small>${escapeHtml(pkg.budget_status)}</small>
            </div>
        </div>
        <div class="cost-tiles-grid">${itemsHtml}</div>
    </div>`;
}

function appendMessage(msg) {
    const welcome = document.getElementById("welcomeCard");
    if (welcome) welcome.classList.add("hidden");

    const stream = document.getElementById("chatStream");
    const row = document.createElement("div");
    row.className = `msg-row ${msg.role}`;

    if (msg.role === "user") {
        row.innerHTML = `<div class="msg-bubble chat-md">${renderMarkdown(msg.content)}</div>`;
        stream.appendChild(row);
        stream.scrollTop = stream.scrollHeight;
        return;
    }

    // Assistant message
    let traceHtml = "";
    if (msg.agent_trace && msg.agent_trace.length) {
        traceHtml = `<div class="agent-trace">${msg.agent_trace
            .map((t) => `<span class="trace-pill">${escapeHtml(t)}</span>`)
            .join("")}</div>`;
    }

    const isItinerary = msg.stage === "itinerary_ready";
    let bodyHtml = "";

    if (isItinerary) {
        const costStripHtml = buildCostSummaryHtml(msg.selected_package);
        bodyHtml = `
        <div class="itinerary-card">
            <div class="itinerary-toolbar">
                <button onclick="copyMarkdown(this)">📋 Copy lịch trình</button>
                <button class="primary" onclick="downloadLatestPDF()">📄 Tải PDF</button>
            </div>
            ${costStripHtml}
            <div class="md-body">${renderMarkdown(msg.content)}</div>
        </div>`;
    } else {
        let filteredHtml = "";
        if (msg.filtered_out && msg.filtered_out.length) {
            const items = msg.filtered_out
                .map((f) => `<strong>${escapeHtml(f.name)}</strong> (${escapeHtml(f.reason)})`)
                .join(" • ");
            filteredHtml = `<div class="filtered-banner">⚠️ <strong>Đã tự động lọc bỏ:</strong> ${items}</div>`;
        }
        const pkgsHtml = buildPackagesHtml(msg.packages || []);
        bodyHtml = `
        <div class="msg-bubble">
            <div class="chat-md">${renderMarkdown(msg.content)}</div>
            ${filteredHtml}
        </div>
        ${pkgsHtml}`;
    }

    row.innerHTML = `${traceHtml}${bodyHtml}`;
    stream.appendChild(row);
    stream.scrollTop = stream.scrollHeight;
}

async function callChatAPI({ message = "", selectedTier = null, statusText = null }) {
    hideError();
    if (isBusy) return;

    const displayMsg = message.trim();
    if (displayMsg) {
        appendMessage({ role: "user", content: displayMsg });
    }

    setBusy(
        true,
        statusText ||
            (selectedTier
                ? "Agent 4 đang tìm khách sạn & quán ăn thực tế qua Tavily và lập lịch trình chi tiết..."
                : "Các AI Agent đang xử lý yêu cầu của bạn...")
    );

    try {
        const resp = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: displayMsg,
                thread_id: currentThreadId,
                selected_package_tier: selectedTier,
            }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.success) {
            throw new Error(data.error || "Không thể xử lý yêu cầu.");
        }

        currentThreadId = data.thread_id;
        localStorage.setItem("tripmate_vn_thread_id", currentThreadId);

        setBusy(false);

        // Nếu vừa bấm nút chọn gói (không gõ text), hiển thị bong bóng user tương ứng
        if (selectedTier && !displayMsg && data.selected_package) {
            appendMessage({
                role: "user",
                content: `Mình chọn **${data.selected_package.tier_label} — ${data.selected_package.destination_name}**!`,
            });
        }

        const latestAssistant =
            (data.messages || []).slice().reverse().find((m) => m.role === "assistant") || {
                role: "assistant",
                content: data.reply,
                stage: data.stage,
                packages: data.stage === "awaiting_package_choice" ? data.packages : [],
                filtered_out: data.stage === "awaiting_package_choice" ? data.filtered_out : [],
                agent_trace: data.agent_trace || [],
            };

        appendMessage(latestAssistant);
        updateSidebar(data);
    } catch (err) {
        setBusy(false);
        showError(err.message || "Lỗi kết nối máy chủ.");
    }
}

function sendChatMessage() {
    const input = document.getElementById("chatInput");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    callChatAPI({ message: text });
}

function sendQuickPrompt(text) {
    callChatAPI({ message: text });
}

function selectPackage(tier) {
    callChatAPI({
        selectedTier: tier,
        statusText: "Agent 4 đang tìm khách sạn, quán ăn thực tế (Tavily) & lập lịch trình từng ngày...",
    });
}

async function resetTrip() {
    hideError();
    if (isBusy) return;
    try {
        const resp = await fetch("/api/session/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ thread_id: currentThreadId }),
        });
        const data = await resp.json();
        currentThreadId = data.thread_id;
        localStorage.setItem("tripmate_vn_thread_id", currentThreadId);
        latestItineraryMarkdown = "";

        const stream = document.getElementById("chatStream");
        Array.from(stream.children).forEach((el) => {
            if (el.id !== "welcomeCard") el.remove();
        });
        const welcome = document.getElementById("welcomeCard");
        if (welcome) welcome.classList.remove("hidden");

        updateSidebar(data);
    } catch (err) {
        showError("Không thể tạo phiên mới: " + err.message);
    }
}

function copyMarkdown(btn) {
    if (!latestItineraryMarkdown) return;
    navigator.clipboard
        .writeText(latestItineraryMarkdown)
        .then(() => {
            const old = btn.textContent;
            btn.textContent = "✅ Đã copy!";
            setTimeout(() => (btn.textContent = old), 1500);
        })
        .catch(() => showError("Không thể copy vào clipboard."));
}

function downloadLatestPDF() {
    if (!latestItineraryMarkdown) {
        showError("Chưa có lịch trình để xuất PDF.");
        return;
    }
    const host = document.getElementById("pdfExportContainer");
    host.innerHTML = `<div class="md-body" style="background:#fff;color:#111827;padding:24px;font-family:Inter,sans-serif;">${renderMarkdown(
        latestItineraryMarkdown
    )}</div>`;

    const options = {
        margin: 0.45,
        filename: "ke-hoach-du-lich-tripmate-vn.pdf",
        image: { type: "jpeg", quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
    };

    html2pdf().set(options).from(host.firstElementChild).save();
}

async function restoreSessionOnLoad() {
    if (!currentThreadId) return;
    try {
        const resp = await fetch(`/api/session/${encodeURIComponent(currentThreadId)}`);
        const data = await resp.json();
        if (data.success && data.found && data.messages && data.messages.length) {
            data.messages.forEach((m) => appendMessage(m));
            updateSidebar(data);
        } else {
            document.getElementById("threadLabel").textContent = `Phiên: ${currentThreadId}`;
        }
    } catch (_) {
        // Ignore restore errors on cold load
    }
}

document.getElementById("chatInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage();
    }
});

restoreSessionOnLoad();
