/**
 * ComputePool - Consumer Logic (Independent & Fully Integrated)
 * Replaces the old profile_manager.js with secure, completely renewed logic.
 */

// ==========================================
// i18n Translation Dictionary & Engine
// ==========================================
const I18N_DICTIONARY = {
    ko: {
        wallet_label: "G-Point",
        charge_btn: "충전",
        hero_title: "Global AI Computing Market",
        hero_subtitle: "전 세계의 고성능 GPU를 실시간으로 임대하여 가장 빠르고 안전하게 작업하세요.",
        filter_gpu_label: "GPU 사양",
        filter_gpu_all: "모든 GPU",
        filter_ping_label: "네트워크 지연 (Ping)",
        filter_ping_all: "제한 없음",
        filter_ping_50: "50ms 이하 (매우 쾌적)",
        filter_ping_100: "100ms 이하",
        filter_btn: "적용",
        live_hosts_title: "실시간 가용 호스트",
        select_payment_method: "결제 수단 선택",
        pay_method_card: "💳 신용/체크카드 (KG 이니시스)",
        pay_method_kakao: "🟡 카카오페이",
        pay_method_toss: "🔵 토스페이",
        pay_method_paypal: "🔵 PayPal (해외 결제)",
        pay_method_stripe: "💳 Stripe (글로벌 신용카드)",
        no_hosts: "현재 대기 중인 가용 호스트가 없습니다.",
        rental_start: "렌탈 시작",
        renting: "렌탈 중",
        status_waiting: "대기중",
        vram: "VRAM",
        network_delay: "네트워크 지연",
        verified: "Deep Trace 검증됨",
        qos_monitoring: "QoS 감시 중",
        execution_env: "실행 환경 템플릿",
        btn_charge_submit: "결제 진행하기",
        charge_modal_title: "G-Point 충전",
        charge_modal_desc: "ComputePool 인프라를 사용하기 위한 포인트를 충전합니다.",
        charge_pkg_basic: "베이직 패키지",
        charge_pkg_popular: "인기",
        charge_pkg_standard: "스탠다드 패키지",
        charge_pkg_pro: "프로 패키지",
        charge_pkg_enterprise: "엔터프라이즈",
        charge_pkg_custom: "수동 결제",
        charge_custom_placeholder: "원하시는 결제 금액(원)을 입력하세요",
        charge_custom_label: "금액 직접 입력",
        active_session: "활성 렌탈 세션",
        assigned_gpu: "할당된 GPU",
        used_points: "사용 G-Point",
        jupyter_enter: "Jupyter Lab 입장",
        comfyui_enter: "ComfyUI 입장",
        webui_enter: "Stable Diffusion WebUI 입장",
        local_enter: "로컬 직접 입장 (개발용)",
        terminate_rental: "렌탈 종료",
        ssh_vscode_title: "VS Code & SSH 원격 직접 접속 개통됨",
        ssh_vscode_desc: "보안 SSH 터널이 수요자 PC의 localhost:2222 포트로 바인딩되었습니다. 아래 복사 버튼을 눌러 터미널 또는 VS Code Remote-SSH에서 즉시 샌드박스 내부로 진입하세요.",
        ssh_copy: "복사",
        ssh_password: "비밀번호",
        ssh_vscode_guide: "VS Code 접속: Host 명을 root@localhost:2222 로 지정해 원클릭 Remote 진입이 가능합니다.",
        dns_tip: "💡 랩 입장 시 DNS 에러(NXDOMAIN)가 발생하면 PC의 DNS를 1.1.1.1(Cloudflare) 또는 8.8.8.8로 변경하거나 [로컬 직접 입장]을 이용해 주세요.",
        charge_min_alert: "최소 100원 이상 충전해야 합니다.",
        charge_verify_success: "결제가 성공적으로 검증되었습니다! {amount} G-Point 충전 완료.",
        charge_verify_fail: "결제 검증 실패: {message}",
        charge_verify_err: "서버 통신 오류로 결제 검증에 실패했습니다.",
        charge_cancel_fail: "결제 취소 또는 실패: {message}",
        rent_confirm: "{gpu}을(를) 시간당 {price} G에 렌탈하시겠습니까?\n템플릿: {template}\n(수수료 포함 최종 결제 금액: {price} G)",
        rent_fail: "렌탈 실패: {message}",
        rent_cancel_refund: "⚠️ 호스트 측 응답 지연 또는 에러로 렌탈 매칭이 취소되었습니다. 포인트가 안전하게 자동 환불되었습니다.",
        rent_connect_success: "🎉 {template} 컨테이너 준비가 완료되었습니다! 접속 버튼이 활성화되었습니다.",
        rent_early_terminate_confirm: "렌탈을 조기 종료하시겠습니까?\n사용하지 않은 남은 대여 시간 분량은 실시간 포인트로 즉시 환불 조치됩니다.",
        rent_early_terminate_success: "세션이 정상적으로 조기 종료되었으며, 포인트 환불이 처리되었습니다.",
        rent_early_terminate_fail: "세션 종료 처리 중 오류 발생: {message}",
        rent_early_terminate_conn_err: "서버 연결 실패로 세션을 조기 종료할 수 없습니다.",
        rent_conn_fail: "서버 통신 실패로 렌탈을 시작할 수 없습니다.",
        rescue_modal_title: "호스트 연결이 끊어졌습니다",
        rescue_modal_desc: "호스트가 공유를 중단하여 세션이 종료되었습니다.\n아래 옵션을 선택해주세요.",
        rescue_modal_timer: "{seconds}초 후 자동으로 다른 호스트를 검색합니다",
        rescue_btn_reconnect_title: "다른 호스트 연결",
        rescue_btn_reconnect_desc: "동급 GPU를 가진 대기 중인 호스트를 즉시 검색합니다",
        rescue_btn_refund_title: "포인트 전액 환불",
        rescue_btn_refund_desc: "사용하지 않은 잔여 포인트를 100% 돌려받습니다",
        rescue_reconnect_search: "호스트 검색 중...",
        rescue_reconnect_fail: "⚠️ 현재 대기 중인 동급 호스트가 없습니다. 포인트가 전액 환불되었습니다.",
        rescue_refund_processing: "환불 처리 중...",
        rescue_refund_success: "✅ {amount} G-Point가 전액 환불되었습니다.",
        rescue_refund_fallback: "환불 처리가 완료되었습니다. (이미 자동 환불 처리된 경우일 수 있습니다.)",
        rescue_refund_err: "⚠️ 환불 요청 중 오류가 발생했습니다. 포인트는 서버에서 자동 환불 처리됩니다.",
        ssh_copy_success: "📋 SSH 접속 명령어가 클립보드에 복사되었습니다! 터미널 또는 VS Code Remote-SSH 설정에 사용하세요.",
        insufficient_points: "포인트가 부족합니다. 먼저 G-Point를 충전해주세요.",
        no_address_alert: "Jupyter Lab 인스턴스가 아직 기동 중이거나 주소가 배정되지 않았습니다. 잠시만 대기해 주세요."
    },
    en: {
        wallet_label: "G-Point",
        charge_btn: "Top-up",
        hero_title: "Global AI Computing Market",
        hero_subtitle: "Rent high-performance GPUs globally in real-time. Work faster and safer.",
        filter_gpu_label: "GPU Spec",
        filter_gpu_all: "All GPUs",
        filter_ping_label: "Network Latency (Ping)",
        filter_ping_all: "No Limit",
        filter_ping_50: "Under 50ms (Very Fast)",
        filter_ping_100: "Under 100ms",
        filter_btn: "Apply",
        live_hosts_title: "Real-time Available Hosts",
        select_payment_method: "Select Payment Method",
        pay_method_card: "💳 Credit/Debit Card (KG Inicis)",
        pay_method_kakao: "🟡 KakaoPay",
        pay_method_toss: "TossPay",
        pay_method_paypal: "🔵 PayPal (Global Payment)",
        pay_method_stripe: "💳 Stripe (Global Credit Card)",
        no_hosts: "There are no available hosts waiting.",
        rental_start: "Start Rental",
        renting: "Renting",
        status_waiting: "Waiting",
        vram: "VRAM",
        network_delay: "Network Latency",
        verified: "Deep Trace Verified",
        qos_monitoring: "QoS Monitored",
        execution_env: "Execution Environment Template",
        btn_charge_submit: "Proceed to Payment",
        charge_modal_title: "Top-up G-Point",
        charge_modal_desc: "Top-up points to use ComputePool infrastructure.",
        charge_pkg_basic: "Basic Package",
        charge_pkg_popular: "Popular",
        charge_pkg_standard: "Standard Package",
        charge_pkg_pro: "Pro Package",
        charge_pkg_enterprise: "Enterprise",
        charge_pkg_custom: "Manual Payment",
        charge_custom_placeholder: "Enter the amount in KRW",
        charge_custom_label: "Enter Custom Amount",
        active_session: "Active Rental Session",
        assigned_gpu: "Assigned GPU",
        used_points: "Used G-Point",
        jupyter_enter: "Enter Jupyter Lab",
        comfyui_enter: "Enter ComfyUI",
        webui_enter: "Enter Stable Diffusion WebUI",
        local_enter: "Local Direct Entry (Dev)",
        terminate_rental: "Terminate Rental",
        ssh_vscode_title: "VS Code & SSH Direct Remote Connection Open",
        ssh_vscode_desc: "A secure SSH tunnel is bound to port 2222 on your local PC. Copy the command below to access the sandbox via terminal or VS Code Remote-SSH.",
        ssh_copy: "Copy",
        ssh_password: "Password",
        ssh_vscode_guide: "VS Code Connect: Specify the host name as root@localhost:2222 for one-click Remote entry.",
        dns_tip: "💡 If you face a DNS error (NXDOMAIN), change your DNS to 1.1.1.1 (Cloudflare) or 8.8.8.8, or use [Local Direct Entry].",
        charge_min_alert: "Min. top-up is 100 KRW.",
        charge_verify_success: "Payment verified successfully! {amount} G-Point topped up.",
        charge_verify_fail: "Verification failed: {message}",
        charge_verify_err: "Failed to verify due to server communication error.",
        charge_cancel_fail: "Payment cancelled or failed: {message}",
        rent_confirm: "Would you like to rent {gpu} at {price} G/hr?\nTemplate: {template}\n(Final charge amount: {price} G)",
        rent_fail: "Rental failed: {message}",
        rent_cancel_refund: "⚠️ Rental matching cancelled due to host delay/error. Points fully refunded.",
        rent_connect_success: "🎉 {template} container is ready! The entry button is now active.",
        rent_early_terminate_confirm: "Would you like to terminate your rental session early?\nUnused time will be refunded instantly to your balance.",
        rent_early_terminate_success: "Session terminated successfully. Refund processed.",
        rent_early_terminate_fail: "Failed to terminate session: {message}",
        rent_early_terminate_conn_err: "Failed to terminate due to server disconnection.",
        rent_conn_fail: "Failed to start rental due to server communication error.",
        rescue_modal_title: "Host Disconnected",
        rescue_modal_desc: "The host has stopped sharing and the session is terminated.\nPlease select an option below.",
        rescue_modal_timer: "Automatically searching for another host in {seconds}s",
        rescue_btn_reconnect_title: "Connect to Another Host",
        rescue_btn_reconnect_desc: "Instantly search for available hosts with equivalent GPUs",
        rescue_btn_refund_title: "Refund Total Points",
        rescue_btn_refund_desc: "Get 100% of unused remaining points back to your wallet",
        rescue_reconnect_search: "Searching for hosts...",
        rescue_reconnect_fail: "⚠️ No available hosts with equivalent spec. Points fully refunded.",
        rescue_refund_processing: "Processing refund...",
        rescue_refund_success: "✅ {amount} G-Point fully refunded.",
        rescue_refund_fallback: "Refund complete. (It might have already been auto-refunded.)",
        rescue_refund_err: "⚠️ Refund request failed. Points will be automatically refunded by server.",
        ssh_copy_success: "📋 SSH connection command copied to clipboard! Use it in terminal or VS Code.",
        insufficient_points: "Insufficient points. Please top-up G-Point first.",
        no_address_alert: "Jupyter Lab instance is still launching or the address has not been assigned yet. Please wait a moment."
    }
};

let currentLang = localStorage.getItem('cp_language') || 'ko';

function getTranslation(key, params = {}) {
    const dict = I18N_DICTIONARY[currentLang];
    if (!dict || !dict[key]) return key;
    let text = dict[key];
    for (const [k, v] of Object.entries(params)) {
        text = text.replace(`{${k}}`, v);
    }
    return text;
}

window.changeLanguage = function(lang) {
    currentLang = lang;
    localStorage.setItem('cp_language', lang);
    const select = document.getElementById('lang-selector');
    if (select) select.value = lang;
    applyTranslations(lang);
    renderGpuList();
};

function applyTranslations(lang) {
    const dict = I18N_DICTIONARY[lang];
    if (!dict) return;
    
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[key]) {
            const icon = el.querySelector('i');
            if (icon) {
                const iconOuter = icon.outerHTML;
                el.innerHTML = `${iconOuter} ${dict[key]}`;
            } else {
                el.innerText = dict[key];
            }
        }
    });
    
    // Placeholder updates
    const customAmountInput = document.getElementById('customChargeAmount');
    if (customAmountInput) {
        customAmountInput.placeholder = dict.charge_custom_placeholder;
    }
}

// Initialize PortOne with the confirmed Merchant ID
const PORTONE_MID = "imp27036015";
if (typeof IMP !== 'undefined') {
    IMP.init(PORTONE_MID);
} else {
    console.error("PortOne SDK not loaded.");
}

// Global State
let currentUser = {
    uid: "unknown_user",
    email: "customer@computepool.app",
    displayName: "ComputePool 고객",
    gPoint: 0
};

// Parse localStorage login session
const storedUser = localStorage.getItem('gpuGridUser');
if (storedUser) {
    try {
        const parsed = JSON.parse(storedUser);
        currentUser.uid = parsed.uid || currentUser.uid;
        currentUser.email = parsed.email || currentUser.email;
        currentUser.displayName = parsed.displayName || currentUser.displayName;
    } catch (e) {
        console.error("Failed to parse gpuGridUser:", e);
    }
}

// Live Hosts Data
let LIVE_HOSTS = [];
let pollingInterval = null;
let sessionTimerInterval = null;
let sessionSeconds = 0;

// Initialize Socket.IO
const socket = typeof io !== 'undefined' ? io('https://computepool.app') : null;

if (socket) {
    socket.on('connect', () => {
        socket.emit('register_consumer', { consumerId: currentUser.uid });
        console.log(`[📡 SOCKET] Connected and registered consumer: ${currentUser.uid}`);
    });
    
    socket.on('active_hosts_update', (hosts) => {
        console.log("[📡 SOCKET] Live active hosts received:", hosts);
        aggregateAndSetHosts(hosts);
    });

    socket.on('host_disconnected', (data) => {
        console.log(`[🚨 SESSION FORCE CLOSED] 호스트(${data.hostId})의 연결이 끊어졌습니다.`);
        stopSessionTimer();
        if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
        }
        
        // SSH 리스너 안전 중지 및 안내 패널 숨김
        if (window.electronAPI && window.electronAPI.stopSshListener) {
            window.electronAPI.stopSshListener();
        }
        const sshGuide = document.getElementById("ssh-guide-panel");
        if (sshGuide) {
            sshGuide.style.display = "none";
        }
        
        // 활성 세션 패널 숨김 및 UI 리셋
        document.getElementById("active-session-panel").style.display = "none";
        
        const localBtn = document.getElementById("jupyter-local-btn");
        if (localBtn) {
            localBtn.disabled = true;
            localBtn.onclick = null;
        }
        const dnsTip = document.getElementById("dns-tip");
        if (dnsTip) {
            dnsTip.style.display = "none";
        }
        
        // 마지막 세션 정보 저장 (구제 모달에서 사용)
        window._lastDisconnectedSession = {
            hostId: data.hostId,
            gpuName: data.gpuName || document.getElementById("session-gpu-name")?.innerText || 'Unknown',
            refundAmount: data.refundAmount || 0,
            template: data.template || selectedTemplate || 'jupyter'
        };
        
        // 구제 모달 표시
        showRescueModal();
    });
}

// Helper to consolidate/aggregate GPU listings by model
function aggregateAndSetHosts(hosts) {
    const aggregated = {};
    hosts.forEach(h => {
        const key = h.gpuName;
        if (!aggregated[key]) {
            aggregated[key] = { 
                ...h, 
                count: 1, 
                id: h.hostId || h.socketId 
            };
        } else {
            aggregated[key].count += 1;
        }
    });
    
    LIVE_HOSTS = Object.values(aggregated);
    renderGpuList();
}

// Fetch user profile from database
async function syncUserProfile() {
    if (!currentUser.uid || currentUser.uid === "unknown_user") return;
    try {
        const response = await fetch(`https://computepool.app/api/user/profile/${currentUser.uid}`);
        const data = await response.json();
        if (data.success && data.user) {
            currentUser.gPoint = data.user.gPoints || 0;
            updateGPointUI();
            console.log(`[💳 ACCOUNT] Synced G-Point: ${currentUser.gPoint} G`);
        }
    } catch (err) {
        console.error("Failed to sync user profile:", err);
    }
}

// Fetch initial GPUs via REST API (Hybrid Loading)
async function fetchInitialGpus() {
    try {
        const response = await fetch("https://computepool.app/api/market/gpus");
        const resData = await response.json();
        if (resData.success && Array.isArray(resData.data)) {
            console.log("[🌐 API] Initial GPU list loaded:", resData.data);
            aggregateAndSetHosts(resData.data);
        }
    } catch (err) {
        console.error("Failed to fetch initial GPUs:", err);
    }
}

// Initialize Page
document.addEventListener("DOMContentLoaded", async () => {
    // Set profile picture if photoURL is in localStorage
    if (storedUser) {
        try {
            const parsed = JSON.parse(storedUser);
            if (parsed.photoURL) {
                document.getElementById("nav-profile-img").src = parsed.photoURL;
            }
        } catch (e) {}
    }
    
    // Apply initial language from localStorage or default
    changeLanguage(currentLang);
    
    await syncUserProfile();
    await fetchInitialGpus();
});

// Update G-Point UI
function updateGPointUI() {
    document.getElementById("gpoint-balance").innerText = currentUser.gPoint.toLocaleString() + " G";
}

// Render GPU List with Filter support
window.renderGpuList = function() {
    const container = document.getElementById("gpu-list-container");
    container.innerHTML = "";
    
    const gpuFilter = document.getElementById("filter-gpu")?.value || "all";
    
    const filteredHosts = LIVE_HOSTS.filter(gpu => {
        if (gpuFilter !== "all") {
            return gpu.gpuName.toLowerCase().includes(gpuFilter.toLowerCase());
        }
        return true;
    });
    
    if (filteredHosts.length === 0) {
        container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">${getTranslation('no_hosts')}</div>`;
        return;
    }
    
    filteredHosts.forEach(gpu => {
        const verifiedBadge = `<span class="sec-badge verified"><i class="fa-solid fa-shield-halved"></i> ${getTranslation('verified')}</span>`;
        const qosBadge = `<span class="sec-badge qos"><i class="fa-solid fa-eye"></i> ${getTranslation('qos_monitoring')}</span>`;
        
        const unitText = currentLang === 'ko' ? `대기중: ${gpu.count}대` : `Waiting: ${gpu.count}`;
        const countBadge = gpu.count > 1 
            ? `<span style="background: var(--accent); color: #000; padding: 2px 8px; border-radius: 12px; font-size: 0.8rem; font-weight: 800; margin-left: 10px;">${unitText}</span>`
            : `<span style="background: rgba(16,185,129,0.2); color: var(--success); padding: 2px 8px; border-radius: 12px; font-size: 0.8rem; font-weight: 800; margin-left: 10px;">${currentLang === 'ko' ? '대기중: 1대' : 'Waiting: 1'}</span>`;
            
        let price = 200;
        if (gpu.price && typeof gpu.price.consumer === 'number') {
            price = gpu.price.consumer;
        } else if (typeof gpu.pricePerHour === 'number') {
            price = gpu.pricePerHour;
        } else if (typeof gpu.consumerPrice === 'number') {
            price = gpu.consumerPrice;
        }
        
        let flag = "🌐";
        let pingStr = "150ms";
        const regionCode = (gpu.region || "KR").toUpperCase();
        if (regionCode === "KR") {
            flag = "🇰🇷";
            pingStr = currentLang === "ko" ? "10ms 이하" : "Under 10ms";
        } else if (regionCode === "US") {
            flag = "🇺🇸";
            pingStr = "120ms";
        } else if (regionCode === "DE") {
            flag = "🇩🇪";
            pingStr = "220ms";
        }
        const regionDisplay = `${flag} ${regionCode} (${pingStr})`;
        
        const cardHTML = `
            <div class="gpu-card">
                <div class="gpu-header">
                    <div>
                        <div class="gpu-name" style="display: flex; align-items: center;">${gpu.gpuName} ${countBadge}</div>
                        <div class="gpu-host"><i class="fa-solid fa-server"></i> Host: ${gpu.id ? gpu.id.substring(0,8) : 'Unknown'}...</div>
                    </div>
                    <div class="gpu-price">${price.toLocaleString()} G/hr</div>
                </div>
                
                <div class="security-badges">
                    ${verifiedBadge}
                    ${qosBadge}
                </div>
                
                <div class="gpu-specs">
                    <div class="spec-item">
                        <span class="spec-label">${getTranslation('vram')}</span>
                        <span class="spec-val">${gpu.vram || 'Unknown'}</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label">${getTranslation('network_delay')}</span>
                        <span class="spec-val" style="color: var(--success);"><i class="fa-solid fa-wifi"></i> ${regionDisplay}</span>
                    </div>
                </div>
                
                <div class="template-selector-wrapper" style="margin-bottom: 15px; text-align: left;">
                    <label style="font-size: 0.75rem; color: var(--text-secondary); display: block; margin-bottom: 6px; font-weight: 600; letter-spacing: 0.05em;"><i class="fa-solid fa-cubes" style="color: var(--accent); margin-right: 4px;"></i> ${getTranslation('execution_env')}</label>
                    <select id="template-${gpu.id}" style="width: 100%; background: rgba(30, 41, 59, 0.8); color: var(--text-primary); border: 1px solid rgba(255, 255, 255, 0.1); padding: 10px 14px; border-radius: 10px; font-family: inherit; font-size: 0.85rem; outline: none; cursor: pointer; transition: all 0.3s ease; box-shadow: inset 0 2px 4px rgba(0,0,0,0.2); font-weight: 500;">
                        <option value="jupyter">🐍 Jupyter Lab (PyTorch, CUDA 12)</option>
                        <option value="comfyui">🎨 ComfyUI (Stable Diffusion GUI)</option>
                        <option value="webui">🖼️ SD WebUI (Gradio Interface)</option>
                    </select>
                </div>
                
                <button class="btn-primary w-100" onclick="rentGpu('${gpu.id}')"><i class="fa-solid fa-play"></i> ${getTranslation('rental_start')}</button>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', cardHTML);
    });
};

// ==========================================
// Payment Modal & Logic
// ==========================================

window.openChargeModal = function() {
    document.getElementById("charge-modal").classList.add("show");
};

window.closeChargeModal = function() {
    document.getElementById("charge-modal").classList.remove("show");
};

// Toggle Custom Amount Input
window.toggleCustomInput = function() {
    const radios = document.getElementsByName("chargeAmount");
    const customDiv = document.getElementById("customAmountDiv");
    const pkgs = document.querySelectorAll(".payment-pkg");
    
    let isCustom = false;
    
    radios.forEach((radio, index) => {
        if (radio.checked) {
            pkgs[index].classList.add("active");
            if (radio.value === "custom") {
                isCustom = true;
            }
        } else {
            pkgs[index].classList.remove("active");
        }
    });
    
    if (isCustom) {
        customDiv.style.display = "block";
        setTimeout(() => {
            const input = document.getElementById("customChargeAmount");
            input.focus();
        }, 50);
    } else {
        customDiv.style.display = "none";
    }
};

// Execute Payment
window.executePayment = async function() {
    let amount = 0;
    const radios = document.getElementsByName("chargeAmount");
    for (const radio of radios) {
        if (radio.checked) {
            amount = radio.value === "custom" 
                ? parseInt(document.getElementById("customChargeAmount").value)
                : parseInt(radio.value);
            break;
        }
    }
    
    if (!amount || amount < 100) {
        alert(getTranslation('charge_min_alert'));
        return;
    }
    
    let pgMethod = "";
    const methodRadios = document.getElementsByName("pgMethod");
    for (const radio of methodRadios) {
        if (radio.checked) {
            pgMethod = radio.value;
            break;
        }
    }
    
    const [pg, pay_method] = pgMethod.split('|');
    const merchant_uid = "cp_order_" + new Date().getTime();
    
    IMP.request_pay({
        pg: pg,
        pay_method: pay_method,
        merchant_uid: merchant_uid,
        name: "ComputePool G-Point top-up",
        amount: amount,
        buyer_email: currentUser.email,
        buyer_name: currentUser.displayName,
    }, async function (rsp) {
        if (rsp.success) {
            try {
                const API_URL = "https://computepool.app/api/payments/verify";
                
                const res = await fetch(API_URL, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ 
                        imp_uid: rsp.imp_uid, 
                        merchant_uid: rsp.merchant_uid, 
                        consumerId: currentUser.uid 
                    })
                });
                
                const result = await res.json();
                
                if (result.success) {
                    alert(getTranslation('charge_verify_success', { amount: amount }));
                    currentUser.gPoint = result.gPoints || (currentUser.gPoint + amount);
                    updateGPointUI();
                    closeChargeModal();
                } else {
                    alert(getTranslation('charge_verify_fail', { message: result.message }));
                }
            } catch (err) {
                console.error(err);
                alert(getTranslation('charge_verify_err'));
            }
        } else {
            alert(getTranslation('charge_cancel_fail', { message: rsp.error_msg }));
        }
    });
};

// ==========================================
// Session Timer & Rental Logic
// ==========================================

function startSessionTimer() {
    if (sessionTimerInterval) clearInterval(sessionTimerInterval);
    sessionSeconds = 0;
    document.getElementById("session-timer").innerText = "00:00:00";
    
    sessionTimerInterval = setInterval(() => {
        sessionSeconds++;
        const hrs = String(Math.floor(sessionSeconds / 3600)).padStart(2, '0');
        const mins = String(Math.floor((sessionSeconds % 3600) / 60)).padStart(2, '0');
        const secs = String(sessionSeconds % 60).padStart(2, '0');
        document.getElementById("session-timer").innerText = `${hrs}:${mins}:${secs}`;
    }, 1000);
}

function stopSessionTimer() {
    if (sessionTimerInterval) {
        clearInterval(sessionTimerInterval);
        sessionTimerInterval = null;
    }
}

// Real Rental Transaction Flow
window.rentGpu = async function(id) {
    const gpu = LIVE_HOSTS.find(g => g.id === id);
    if (!gpu) return;
    
    const templateSelect = document.getElementById(`template-${id}`);
    const selectedTemplate = templateSelect ? templateSelect.value : "jupyter";
    
    let price = 200;
    if (gpu.price && typeof gpu.price.consumer === 'number') {
        price = gpu.price.consumer;
    } else if (typeof gpu.pricePerHour === 'number') {
        price = gpu.pricePerHour;
    } else if (typeof gpu.consumerPrice === 'number') {
        price = gpu.consumerPrice;
    }
    
    if (currentUser.gPoint < price) {
        alert(getTranslation('insufficient_points'));
        openChargeModal();
        return;
    }
    
    if (!confirm(getTranslation('rent_confirm', { gpu: gpu.gpuName, price: price.toLocaleString(), template: selectedTemplate.toUpperCase() }))) {
        return;
    }

    const rentBtn = document.querySelector(`.gpu-card button[onclick="rentGpu('${id}')"]`);
    const originalBtnHTML = rentBtn ? rentBtn.innerHTML : null;

    try {
        if (rentBtn) {
            rentBtn.disabled = true;
            rentBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 매칭 중...`;
        }

        const res = await fetch("https://computepool.app/api/market/rent", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                consumerId: currentUser.uid,
                requiredGpu: gpu.gpuName,
                rentHours: 1,
                template: selectedTemplate
            })
        });

        const data = await res.json();
        
        if (!data.success) {
            alert(getTranslation('rent_fail', { message: data.message }));
            if (rentBtn) {
                rentBtn.disabled = false;
                rentBtn.innerHTML = originalBtnHTML || `<i class="fa-solid fa-play"></i> ${getTranslation('rental_start')}`;
            }
            return;
        }

        // Successfully matched, points deducted. Update G-Point Navbar balance.
        await syncUserProfile();

        // Restore button state
        if (rentBtn) {
            rentBtn.disabled = false;
            rentBtn.innerHTML = originalBtnHTML || `<i class="fa-solid fa-play"></i> 렌탈 시작`;
        }

        // Show active session panel
        document.getElementById("active-session-panel").style.display = "block";
        document.getElementById("session-gpu-name").innerText = gpu.gpuName;
        document.getElementById("session-cost").innerText = price.toLocaleString();
        
        // Start Session Timer
        startSessionTimer();
        
        const matchedHostId = data.hostId;
        const rentToken = data.token;
        
        const jupyterBtn = document.getElementById("jupyter-btn");
        jupyterBtn.disabled = true;
        jupyterBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 컨테이너 생성 중...`;
        jupyterBtn.onclick = null;

        // Clear previous polling
        if (pollingInterval) clearInterval(pollingInterval);

        // Start status polling
        pollingInterval = setInterval(async () => {
            try {
                const statusRes = await fetch(`https://computepool.app/api/market/status/${matchedHostId}`);
                const statusData = await statusRes.json();
                
                if (statusData.success) {
                    if (statusData.ready && statusData.url) {
                        clearInterval(pollingInterval);
                        pollingInterval = null;
                        
                        const tunnelUrl = statusData.url;
                        const finalTemplate = statusData.template || selectedTemplate;
                        
                        // Enable Portal Button depending on template
                        jupyterBtn.disabled = false;
                        if (finalTemplate === "jupyter") {
                            jupyterBtn.innerHTML = `<i class="fa-brands fa-python"></i> Jupyter Lab 입장`;
                            jupyterBtn.onclick = () => {
                                const targetUrl = `${tunnelUrl}/?token=${rentToken}`;
                                console.log("[Jupyter Entry] Target URL:", targetUrl);
                                if (window.electronAPI && window.electronAPI.openExternal) {
                                    window.electronAPI.openExternal(targetUrl)
                                    .catch(() => window.open(targetUrl, "_blank"));
                                } else {
                                    window.open(targetUrl, "_blank");
                                }
                            };
                        } else if (finalTemplate === "comfyui") {
                            jupyterBtn.innerHTML = `<i class="fa-solid fa-palette"></i> ComfyUI 입장`;
                            jupyterBtn.onclick = () => {
                                console.log("[ComfyUI Entry] Target URL:", tunnelUrl);
                                if (window.electronAPI && window.electronAPI.openExternal) {
                                    window.electronAPI.openExternal(tunnelUrl)
                                    .catch(() => window.open(tunnelUrl, "_blank"));
                                } else {
                                    window.open(tunnelUrl, "_blank");
                                }
                            };
                        } else if (finalTemplate === "webui") {
                            jupyterBtn.innerHTML = `<i class="fa-solid fa-image"></i> Stable Diffusion WebUI 입장`;
                            jupyterBtn.onclick = () => {
                                console.log("[SD WebUI Entry] Target URL:", tunnelUrl);
                                if (window.electronAPI && window.electronAPI.openExternal) {
                                    window.electronAPI.openExternal(tunnelUrl)
                                    .catch(() => window.open(tunnelUrl, "_blank"));
                                } else {
                                    window.open(tunnelUrl, "_blank");
                                }
                            };
                        }
                        
                        // Enable Local Direct Entry (1PC/LAN Debug Route)
                        const localBtn = document.getElementById("jupyter-local-btn");
                        if (localBtn) {
                            localBtn.disabled = false;
                            localBtn.onclick = () => {
                                let localUrl = `http://127.0.0.1:8888/?token=${rentToken}`;
                                if (finalTemplate === "comfyui") {
                                    localUrl = "http://127.0.0.1:8188";
                                } else if (finalTemplate === "webui") {
                                    localUrl = "http://127.0.0.1:7860";
                                }
                                console.log("[Local Entry] Target URL:", localUrl);
                                if (window.electronAPI && window.electronAPI.openExternal) {
                                    window.electronAPI.openExternal(localUrl)
                                    .catch(() => window.open(localUrl, "_blank"));
                                } else {
                                    window.open(localUrl, "_blank");
                                }
                            };
                        }

                        // Display DNS Tip
                        const dnsTip = document.getElementById("dns-tip");
                        if (dnsTip) {
                            dnsTip.style.display = "block";
                        }
                        
                        // SSH TCP 터널 기동 처리
                        if (statusData.sshUrl) {
                            console.log(`[📡 SSH 리스너] 외부 TCP 터널 감지: ${statusData.sshUrl}`);
                            if (window.electronAPI && window.electronAPI.startSshListener) {
                                window.electronAPI.startSshListener(statusData.sshUrl)
                                .then(res => {
                                    if (res && res.success) {
                                        console.log("[📡 SSH 리스너] 로컬 우회 리스너(2222)가 성공적으로 바인딩되었습니다.");
                                        const sshGuide = document.getElementById("ssh-guide-panel");
                                        if (sshGuide) {
                                            sshGuide.style.display = "block";
                                        }
                                    }
                                })
                                .catch(err => {
                                    console.error("[📡 SSH 리스너] 리스너 기동 실패:", err);
                                });
                            }
                        }
                        
                        alert(getTranslation('rent_connect_success', { template: finalTemplate.toUpperCase() }));
                    } else if (statusData.failed) {
                        clearInterval(pollingInterval);
                        pollingInterval = null;
                        stopSessionTimer();
                        alert(getTranslation('rent_cancel_refund'));
                        document.getElementById("active-session-panel").style.display = "none";
                        
                        // Disable and hide local button and tip
                        const localBtn = document.getElementById("jupyter-local-btn");
                        if (localBtn) {
                            localBtn.disabled = true;
                            localBtn.onclick = null;
                        }
                        const dnsTip = document.getElementById("dns-tip");
                        if (dnsTip) {
                            dnsTip.style.display = "none";
                        }
                        
                        const sshGuide = document.getElementById("ssh-guide-panel");
                        if (sshGuide) {
                            sshGuide.style.display = "none";
                        }
                        
                        if (window.electronAPI && window.electronAPI.stopSshListener) {
                            window.electronAPI.stopSshListener();
                        }
                        
                        await syncUserProfile();
                    }
                }
            } catch (err) {
                console.error("Polling error:", err);
            }
        }, 3000);

        // Bind early termination handler
        window.terminateSession = async function() {
            if (confirm(getTranslation('rent_early_terminate_confirm'))) {
                if (pollingInterval) {
                    clearInterval(pollingInterval);
                    pollingInterval = null;
                }
                stopSessionTimer();
                
                if (window.electronAPI && window.electronAPI.stopSshListener) {
                    window.electronAPI.stopSshListener();
                }
                
                try {
                    const termRes = await fetch("https://computepool.app/api/market/early_terminate", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            hostId: matchedHostId,
                            consumerId: currentUser.uid,
                            refundValue: price // Give back points corresponding to unused hours
                        })
                    });
                    const termData = await termRes.json();
                    if (termData.success) {
                        document.getElementById("active-session-panel").style.display = "none";
                        
                        // Disable and hide local button and tip
                        const localBtn = document.getElementById("jupyter-local-btn");
                        if (localBtn) {
                            localBtn.disabled = true;
                            localBtn.onclick = null;
                        }
                        const dnsTip = document.getElementById("dns-tip");
                        if (dnsTip) {
                            dnsTip.style.display = "none";
                        }
                        
                        const sshGuide = document.getElementById("ssh-guide-panel");
                        if (sshGuide) {
                            sshGuide.style.display = "none";
                        }
                        
                        alert(getTranslation('rent_early_terminate_success'));
                        await syncUserProfile();
                    } else {
                        alert(getTranslation('rent_early_terminate_fail', { message: termData.message }));
                    }
                } catch (err) {
                    console.error("Termination error:", err);
                    alert(getTranslation('rent_early_terminate_conn_err'));
                }
            }
        };

    } catch (err) {
        console.error("Rent request error:", err);
        alert(getTranslation('rent_conn_fail'));
        if (rentBtn) {
            rentBtn.disabled = false;
            rentBtn.innerHTML = originalBtnHTML || `<i class="fa-solid fa-play"></i> ${getTranslation('rental_start')}`;
        }
    }
};

window.openJupyter = function() {
    alert(getTranslation('no_address_alert'));
};

// ==========================================
// Rescue Modal Logic (Host Disconnection)
// ==========================================
let rescueCountdownInterval = null;
let rescueCountdownSeconds = 60;
const RESCUE_TOTAL_SECONDS = 60;
const RING_CIRCUMFERENCE = 2 * Math.PI * 45; // ~283

function showRescueModal() {
    const modal = document.getElementById("rescue-modal");
    if (!modal) return;
    
    // Reset state
    rescueCountdownSeconds = RESCUE_TOTAL_SECONDS;
    document.getElementById("rescue-countdown").innerText = rescueCountdownSeconds;
    
    const ring = document.getElementById("rescue-ring-progress");
    if (ring) {
        ring.style.strokeDashoffset = "0";
    }
    
    // Enable buttons
    const reconnectBtn = document.getElementById("rescue-btn-reconnect");
    const refundBtn = document.getElementById("rescue-btn-refund");
    if (reconnectBtn) {
        reconnectBtn.disabled = false;
        reconnectBtn.classList.remove("processing");
    }
    if (refundBtn) {
        refundBtn.disabled = false;
        refundBtn.classList.remove("processing");
    }
    
    // Show modal
    modal.classList.add("show");
    
    // Start countdown
    if (rescueCountdownInterval) clearInterval(rescueCountdownInterval);
    rescueCountdownInterval = setInterval(() => {
        rescueCountdownSeconds--;
        
        const countdownEl = document.getElementById("rescue-countdown");
        if (countdownEl) {
            countdownEl.innerText = rescueCountdownSeconds;
        }
        
        // Update SVG ring
        const progress = (RESCUE_TOTAL_SECONDS - rescueCountdownSeconds) / RESCUE_TOTAL_SECONDS;
        if (ring) {
            ring.style.strokeDashoffset = (progress * RING_CIRCUMFERENCE).toString();
        }
        
        if (rescueCountdownSeconds <= 0) {
            clearInterval(rescueCountdownInterval);
            rescueCountdownInterval = null;
            console.log("[🔄 AUTO-RECONNECT] 60초 타임아웃 — 자동으로 다른 호스트를 검색합니다.");
            handleRescueReconnect();
        }
    }, 1000);
}

function closeRescueModal() {
    const modal = document.getElementById("rescue-modal");
    if (modal) {
        modal.classList.remove("show");
    }
    if (rescueCountdownInterval) {
        clearInterval(rescueCountdownInterval);
        rescueCountdownInterval = null;
    }
}

window.handleRescueReconnect = async function() {
    // Stop countdown
    if (rescueCountdownInterval) {
        clearInterval(rescueCountdownInterval);
        rescueCountdownInterval = null;
    }
    
    const reconnectBtn = document.getElementById("rescue-btn-reconnect");
    const refundBtn = document.getElementById("rescue-btn-refund");
    
    // Disable both buttons and show processing state
    if (reconnectBtn) {
        reconnectBtn.classList.add("processing");
        reconnectBtn.querySelector(".rescue-btn-title").innerText = "호스트 검색 중...";
    }
    if (refundBtn) {
        refundBtn.disabled = true;
    }
    
    const session = window._lastDisconnectedSession || {};
    const gpuName = session.gpuName || 'Unknown';
    
    console.log(`[🔄 RECONNECT] 동급 GPU(${gpuName})를 가진 새 호스트 검색 시작...`);
    
    try {
        const res = await fetch("https://computepool.app/api/market/rent", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                consumerId: currentUser.uid,
                requiredGpu: gpuName,
                rentHours: 1,
                isMigration: true,
                template: session.template || selectedTemplate || 'jupyter'
            })
        });
        
        const data = await res.json();
        
        if (data.success) {
            closeRescueModal();
            await syncUserProfile();
            
            // Show active session panel with new host
            document.getElementById("active-session-panel").style.display = "block";
            document.getElementById("session-gpu-name").innerText = gpuName;
            
            startSessionTimer();
            
            const matchedHostId = data.hostId;
            const rentToken = data.token;
            
            const jupyterBtn = document.getElementById("jupyter-btn");
            jupyterBtn.disabled = true;
            jupyterBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 컨테이너 생성 중...`;
            jupyterBtn.onclick = null;
            
            // Start status polling for new host
            if (pollingInterval) clearInterval(pollingInterval);
            const price = session.refundAmount || 200;
            pollingInterval = setInterval(async () => {
                try {
                    const statusRes = await fetch(`https://computepool.app/api/market/status/${matchedHostId}`);
                    const statusData = await statusRes.json();
                    
                    if (statusData.success) {
                        if (statusData.ready && statusData.url) {
                            clearInterval(pollingInterval);
                            pollingInterval = null;
                            
                            const tunnelUrl = statusData.url;
                            const finalTemplate = statusData.template || "jupyter";
                            
                            jupyterBtn.disabled = false;
                            if (finalTemplate === "jupyter") {
                                jupyterBtn.innerHTML = `<i class="fa-brands fa-python"></i> Jupyter Lab 입장`;
                                jupyterBtn.onclick = () => {
                                    const targetUrl = `${tunnelUrl}/?token=${rentToken}`;
                                    if (window.electronAPI && window.electronAPI.openExternal) {
                                        window.electronAPI.openExternal(targetUrl)
                                        .catch(() => window.open(targetUrl, "_blank"));
                                    } else {
                                        window.open(targetUrl, "_blank");
                                    }
                                };
                            } else if (finalTemplate === "comfyui") {
                                jupyterBtn.innerHTML = `<i class="fa-solid fa-palette"></i> ComfyUI 입장`;
                                jupyterBtn.onclick = () => {
                                    if (window.electronAPI && window.electronAPI.openExternal) {
                                        window.electronAPI.openExternal(tunnelUrl)
                                        .catch(() => window.open(tunnelUrl, "_blank"));
                                    } else {
                                        window.open(tunnelUrl, "_blank");
                                    }
                                };
                            } else if (finalTemplate === "webui") {
                                jupyterBtn.innerHTML = `<i class="fa-solid fa-image"></i> Stable Diffusion WebUI 입장`;
                                jupyterBtn.onclick = () => {
                                    if (window.electronAPI && window.electronAPI.openExternal) {
                                        window.electronAPI.openExternal(tunnelUrl)
                                        .catch(() => window.open(tunnelUrl, "_blank"));
                                    } else {
                                        window.open(tunnelUrl, "_blank");
                                    }
                                };
                            }
                            
                            const localBtn = document.getElementById("jupyter-local-btn");
                            if (localBtn) {
                                localBtn.disabled = false;
                                localBtn.onclick = () => {
                                    let localUrl = `http://127.0.0.1:8888/?token=${rentToken}`;
                                    if (finalTemplate === "comfyui") {
                                        localUrl = "http://127.0.0.1:8188";
                                    } else if (finalTemplate === "webui") {
                                        localUrl = "http://127.0.0.1:7860";
                                    }
                                    if (window.electronAPI && window.electronAPI.openExternal) {
                                        window.electronAPI.openExternal(localUrl)
                                        .catch(() => window.open(localUrl, "_blank"));
                                    } else {
                                        window.open(localUrl, "_blank");
                                    }
                                };
                            }
                            
                            const dnsTip = document.getElementById("dns-tip");
                            if (dnsTip) dnsTip.style.display = "block";
                            
                            // SSH TCP 터널 리리스너 재바인딩
                            if (statusData.sshUrl) {
                                console.log(`[📡 SSH 리스너] 재연결된 호스트의 외부 TCP 터널 감지: ${statusData.sshUrl}`);
                                if (window.electronAPI && window.electronAPI.startSshListener) {
                                    window.electronAPI.startSshListener(statusData.sshUrl)
                                    .then(res => {
                                        if (res && res.success) {
                                            console.log("[📡 SSH 리스너] 로컬 우회 리스너(2222)가 성공적으로 바인딩되었습니다.");
                                            const sshGuide = document.getElementById("ssh-guide-panel");
                                            if (sshGuide) {
                                                sshGuide.style.display = "block";
                                            }
                                        }
                                    })
                                    .catch(err => {
                                        console.error("[📡 SSH 리스너] 리스너 기동 실패:", err);
                                    });
                                }
                            }
                            
                            alert(getTranslation('rent_connect_success', { template: finalTemplate.toUpperCase() }));
                        } else if (statusData.failed) {
                            clearInterval(pollingInterval);
                            pollingInterval = null;
                            stopSessionTimer();
                            document.getElementById("active-session-panel").style.display = "none";
                            
                            const sshGuide = document.getElementById("ssh-guide-panel");
                            if (sshGuide) sshGuide.style.display = "none";
                            
                            if (window.electronAPI && window.electronAPI.stopSshListener) {
                                window.electronAPI.stopSshListener();
                            }
                            
                            alert(getTranslation('rent_cancel_refund'));
                            await syncUserProfile();
                        }
                    }
                } catch (err) {
                    console.error("Reconnect polling error:", err);
                }
            }, 3000);
            
            // Rebind terminateSession for new host
            window.terminateSession = async function() {
                if (confirm(getTranslation('rent_early_terminate_confirm'))) {
                    if (pollingInterval) { clearInterval(pollingInterval); pollingInterval = null; }
                    stopSessionTimer();
                    
                    if (window.electronAPI && window.electronAPI.stopSshListener) {
                        window.electronAPI.stopSshListener();
                    }
                    
                    try {
                        const termRes = await fetch("https://computepool.app/api/market/early_terminate", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ hostId: matchedHostId, consumerId: currentUser.uid, refundValue: price })
                        });
                        const termData = await termRes.json();
                        if (termData.success) {
                            document.getElementById("active-session-panel").style.display = "none";
                            
                            const sshGuide = document.getElementById("ssh-guide-panel");
                            if (sshGuide) sshGuide.style.display = "none";
                            
                            alert(getTranslation('rent_early_terminate_success'));
                            await syncUserProfile();
                        }
                    } catch (err) { console.error("Termination error:", err); }
                }
            };
            
        } else {
            // 매칭 실패 — 대기 호스트 없음
            closeRescueModal();
            alert(getTranslation('rescue_reconnect_fail'));
            await syncUserProfile();
        }
    } catch (err) {
        console.error("Reconnect error:", err);
        closeRescueModal();
        alert(getTranslation('rent_cancel_refund'));
        await syncUserProfile();
    }
};

window.handleRescueRefund = async function() {
    // Stop countdown
    if (rescueCountdownInterval) {
        clearInterval(rescueCountdownInterval);
        rescueCountdownInterval = null;
    }
    
    const reconnectBtn = document.getElementById("rescue-btn-reconnect");
    const refundBtn = document.getElementById("rescue-btn-refund");
    
    if (refundBtn) {
        refundBtn.classList.add("processing");
        refundBtn.querySelector(".rescue-btn-title").innerText = getTranslation('rescue_refund_processing');
    }
    if (reconnectBtn) {
        reconnectBtn.disabled = true;
    }
    
    const session = window._lastDisconnectedSession || {};
    
    console.log(`[💰 REFUND] 호스트(${session.hostId}) 이탈에 따른 전액 환불 요청...`);
    
    try {
        const res = await fetch("https://computepool.app/api/market/refund", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                consumerId: currentUser.uid,
                hostId: session.hostId
            })
        });
        
        const data = await res.json();
        
        closeRescueModal();
        
        if (data.success) {
            alert(getTranslation('rescue_refund_success', { amount: data.refundedAmount ? data.refundedAmount.toLocaleString() : '' }));
        } else {
            alert(getTranslation('rescue_refund_fallback'));
        }
        
        await syncUserProfile();
    } catch (err) {
        console.error("Refund error:", err);
        closeRescueModal();
        alert(getTranslation('rescue_refund_err'));
        await syncUserProfile();
    }
};

window.copySshCommand = function() {
    const codeText = "ssh -p 2222 root@localhost";
    navigator.clipboard.writeText(codeText).then(() => {
        alert(getTranslation('ssh_copy_success'));
    }).catch(err => {
        console.error("복사 실패:", err);
    });
};

