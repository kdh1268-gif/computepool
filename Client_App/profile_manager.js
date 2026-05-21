// ComputePool Profile Manager
// Inject profile modal into the DOM
(function initProfileManager() {
    if (!document.body) {
        document.addEventListener('DOMContentLoaded', initProfileManager);
        return;
    }
    
    if (document.getElementById('globalProfileModal')) return; // prevent duplicate

    // CSS Injection for Profile Modal
    const style = document.createElement('style');
    style.innerHTML = `
        .profile-modal-overlay {
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.6); backdrop-filter: blur(10px);
            display: none; justify-content: center; align-items: center; z-index: 9999;
            opacity: 0; transition: opacity 0.3s ease;
        }
        .profile-modal-overlay.show {
            display: flex; opacity: 1;
        }
        .profile-modal-content {
            background: #1f2937; border: 1px solid rgba(255,255,255,0.1);
            border-radius: 16px; padding: 30px; width: 100%; max-width: 500px;
            box-shadow: 0 20px 40px rgba(0,0,0,0.4); color: white;
            position: relative; max-height: 80vh; display: flex; flex-direction: column;
            font-family: 'Inter', sans-serif;
        }
        .profile-modal-close {
            position: absolute; top: 20px; right: 20px; background: none; border: none;
            color: #9ca3af; font-size: 1.5rem; cursor: pointer;
        }
        .profile-modal-close:hover { color: white; }
        
        .profile-header { text-align: center; margin-bottom: 25px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 20px; }
        .profile-header img { width: 80px; height: 80px; border-radius: 50%; border: 3px solid #10b981; margin-bottom: 10px; }
        .profile-header h2 { font-size: 1.5rem; margin-bottom: 5px; }
        .profile-header p { color: #9ca3af; font-size: 0.9rem; }
        
        .profile-stats { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 25px; }
        .stat-card { background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px; text-align: center; flex: 1; border: 1px solid rgba(255,255,255,0.05); }
        .stat-card h3 { font-size: 1.2rem; color: #10b981; margin-bottom: 5px; }
        .stat-card p { font-size: 0.8rem; color: #9ca3af; }
        
        .profile-logs { flex: 1; overflow-y: auto; padding-right: 10px; }
        .profile-logs::-webkit-scrollbar { width: 6px; }
        .profile-logs::-webkit-scrollbar-track { background: rgba(0,0,0,0.1); border-radius: 3px; }
        .profile-logs::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 3px; }
        
        .log-item { background: rgba(255,255,255,0.03); padding: 12px 15px; border-radius: 8px; margin-bottom: 10px; font-size: 0.85rem; border-left: 3px solid #10b981; }
        .log-item .time { color: #9ca3af; font-size: 0.75rem; margin-bottom: 3px; display: block; }
        .log-item.spend { border-left-color: #f59e0b; }
        .log-item.refund { border-left-color: #3b82f6; }
        .log-item.host { border-left-color: #8b5cf6; }
    `;
    document.head.appendChild(style);

    // HTML Injection
    const modalHTML = `
        <div class="profile-modal-overlay" id="globalProfileModal">
            <div class="profile-modal-content">
                <button class="profile-modal-close" onclick="closeProfileModal()"><i class="fa-solid fa-xmark"></i></button>
                
                <div class="profile-header">
                    <img id="pmAvatar" src="https://ui-avatars.com/api/?name=User" alt="Avatar">
                    <h2 id="pmName">사용자 이름</h2>
                    <p id="pmEmail">이메일 주소</p>
                </div>
                
                <div class="profile-stats">
                    <div class="stat-card">
                        <h3 id="pmPoints" style="color: #f59e0b;">0 G</h3>
                        <p>보유 포인트</p>
                    </div>
                    <div class="stat-card">
                        <h3 id="pmSpent">0 G</h3>
                        <p>누적 사용액</p>
                    </div>
                </div>
                
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 15px;">
                    <h3 style="font-size: 1rem; color: #9ca3af; margin:0;">최근 결제/활동 내역</h3>
                    <div>
                        <button onclick="openPaymentModal()" style="background:none; border:1px solid rgba(255,255,255,0.2); color:white; padding:5px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem; margin-right: 5px;">G-Point 충전하기</button>
                        <button onclick="gpuGridLogout()" style="background:none; border:1px solid rgba(239,68,68,0.5); color:#ef4444; padding:5px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem;">로그아웃</button>
                    </div>
                </div>
                
                <div class="profile-logs" id="pmLogs">
                    <div class="log-item">
                        <span class="time">로딩 중...</span>
                        서버에서 내역을 불러오고 있습니다.
                    </div>
                </div>
            </div>
        </div>
        
        <div class="profile-modal-overlay" id="paymentModal">
            <div class="profile-modal-content" style="max-width: 420px; text-align: left;">
                <button class="profile-modal-close" onclick="closePaymentModal()"><i class="fa-solid fa-xmark"></i></button>
                <h2 style="margin-bottom: 5px;">G-Point 결제</h2>
                <p style="color: #9ca3af; font-size: 0.9rem; margin-bottom: 20px;">AI 인프라를 사용하기 위한 포인트를 충전합니다.</p>
                
                <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px;">
                    <label class="payment-pkg" style="display: flex; align-items: center; justify-content: space-between; padding: 15px; border: 1px solid var(--accent); background: rgba(16,185,129,0.1); border-radius: 8px; cursor: pointer;">
                        <span style="font-weight: 600;">베이직 패키지 (인기)</span>
                        <span><input type="radio" name="chargeAmount" value="10000" checked onchange="toggleCustomInput()"> 10,000원</span>
                    </label>
                    <label class="payment-pkg" style="display: flex; align-items: center; justify-content: space-between; padding: 15px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); border-radius: 8px; cursor: pointer;">
                        <span style="font-weight: 600;">스탠다드 패키지</span>
                        <span><input type="radio" name="chargeAmount" value="30000" onchange="toggleCustomInput()"> 30,000원</span>
                    </label>
                    <label class="payment-pkg" style="display: flex; align-items: center; justify-content: space-between; padding: 15px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); border-radius: 8px; cursor: pointer;">
                        <span style="font-weight: 600;">프로 패키지</span>
                        <span><input type="radio" name="chargeAmount" value="50000" onchange="toggleCustomInput()"> 50,000원</span>
                    </label>
                    <label class="payment-pkg" style="display: flex; align-items: center; justify-content: space-between; padding: 15px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); border-radius: 8px; cursor: pointer;">
                        <span style="font-weight: 600;">엔터프라이즈</span>
                        <span><input type="radio" name="chargeAmount" value="100000" onchange="toggleCustomInput()"> 100,000원</span>
                    </label>
                    <label class="payment-pkg" style="display: flex; align-items: center; justify-content: space-between; padding: 15px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); border-radius: 8px; cursor: pointer;">
                        <span style="font-weight: 600;">수동 결제</span>
                        <span><input type="radio" name="chargeAmount" value="custom" onchange="toggleCustomInput()"> 금액 직접 입력</span>
                    </label>
                    <div id="customAmountDiv" style="display: none; margin-top: 10px; margin-bottom: 15px; position: relative; z-index: 99999; pointer-events: auto;">
                        <input type="number" id="customChargeAmount" placeholder="원하시는 결제 금액(원)을 입력하세요" onclick="event.stopPropagation();" style="width: 100%; padding: 14px; border-radius: 8px; box-sizing: border-box; border: 1px solid rgba(255,255,255,0.2); background: #111827; color: white; font-size: 1rem; position: relative; z-index: 99999;">
                    </div>
                </div>
                
                <h3 style="font-size: 1rem; margin-bottom: 10px;">결제 수단 선택</h3>
                <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 25px;">
                    <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                        <input type="radio" name="pgMethod" value="html5_inicis|card" checked>
                        <span>💳 신용/체크카드 (KG 이니시스)</span>
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                        <input type="radio" name="pgMethod" value="kakaopay|kakaopay">
                        <span>🟡 카카오페이</span>
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                        <input type="radio" name="pgMethod" value="tosspay|tosspay">
                        <span>🔵 토스페이</span>
                    </label>
                    <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                        <input type="radio" name="pgMethod" value="paypal|paypal">
                        <span>🌐 PayPal (해외 달러 결제)</span>
                    </label>
                </div>
                
                <button onclick="executePayment()" style="width: 100%; padding: 15px; border-radius: 8px; background: var(--accent); color: white; border: none; font-size: 1.1rem; font-weight: 600; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.opacity='0.9'" onmouseout="this.style.opacity='1'">결제 진행하기</button>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // Hydrate Profile Container
    function hydrateProfile() {
        const profileContainer = document.getElementById('globalUserProfile');
        if (!profileContainer) return false;
        if (profileContainer.hasAttribute('data-hydrated')) return true;

        const userDataString = localStorage.getItem('gpuGridUser');
        let user = null;
        if (userDataString) {
            try {
                user = JSON.parse(userDataString);
            } catch (e) {
                console.error("Invalid user data", e);
                localStorage.removeItem('gpuGridUser');
            }
        }

        if (user) {
            profileContainer.innerHTML = `
                <div style="display: flex; align-items: center; gap: 12px; cursor: pointer; padding: 6px 12px; border-radius: 30px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); transition: all 0.3s ease;" 
                     onmouseover="this.style.background='rgba(255,255,255,0.1)'; this.style.borderColor='var(--accent)';" 
                     onmouseout="this.style.background='rgba(255,255,255,0.05)'; this.style.borderColor='rgba(255,255,255,0.1)';"
                     onclick="openProfileModal()" title="내 프로필 및 활동내역 보기">
                    <div style="display: flex; flex-direction: column; text-align: right;">
                        <span style="font-size: 0.9rem; font-weight: 600; color: white;">${user.displayName || 'User'}</span>
                        <span style="font-size: 0.75rem; color: #9ca3af;">${user.email || ''}</span>
                    </div>
                    <img src="${user.photoURL || 'https://ui-avatars.com/api/?name=User'}" alt="Avatar" style="width: 36px; height: 36px; border-radius: 50%; border: 2px solid #10b981;">
                </div>
            `;
        } else {
            profileContainer.innerHTML = `
                <div style="cursor: pointer; padding: 8px 16px; border-radius: 8px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);" onclick="window.location.href='login.html'">
                    <span style="font-size: 0.9rem; font-weight: 500; color: white; text-decoration: underline;">로그인 필요</span>
                </div>
            `;
        }
        profileContainer.setAttribute('data-hydrated', 'true');
        return true;
    }

    if (!hydrateProfile()) {
        const timer = setInterval(() => {
            if (hydrateProfile()) clearInterval(timer);
        }, 500);
    }
})();

window.openProfileModal = async function() {
    const userDataString = localStorage.getItem('gpuGridUser');
    if (!userDataString) {
        alert("로그인이 필요합니다.");
        return;
    }
    
    const user = JSON.parse(userDataString);
    document.getElementById('pmAvatar').src = user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`;
    document.getElementById('pmName').innerText = user.displayName || "Unknown User";
    document.getElementById('pmEmail').innerText = user.email || "";
    
    document.getElementById('globalProfileModal').classList.add('show');
    
    try {
        const res = await fetch(`https://computepool.app/api/user/profile/${user.uid}`);
        const data = await res.json();
        
        if (data.success) {
            document.getElementById('pmPoints').innerText = (data.user.gPoints || 0).toLocaleString() + ' G';
            document.getElementById('pmSpent').innerText = (data.user.totalSpent || 0).toLocaleString() + ' G';
            
            const logsContainer = document.getElementById('pmLogs');
            logsContainer.innerHTML = '';
            
            if (data.logs.length === 0) {
                logsContainer.innerHTML = '<div class="log-item" style="text-align:center; color:#9ca3af;">최근 활동 내역이 없습니다.</div>';
            } else {
                data.logs.forEach(log => {
                    let logTypeClass = '';
                    if (log.action === 'USE_GPOINT' || log.action === 'RENTAL_START') logTypeClass = 'spend';
                    else if (log.action === 'REFUND_GPOINT') logTypeClass = 'refund';
                    else if (log.action.includes('HOST')) logTypeClass = 'host';
                    
                    const timeStr = new Date(log.timestamp).toLocaleString();
                    const html = `
                        <div class="log-item ${logTypeClass}">
                            <span class="time">${timeStr}</span>
                            <strong>[${log.action}]</strong> ${log.details}
                            ${log.amount ? `<span style="float:right; font-weight:bold; color:var(--text-primary);">${log.amount.toLocaleString()} G</span>` : ''}
                        </div>
                    `;
                    logsContainer.insertAdjacentHTML('beforeend', html);
                });
            }
        }
    } catch (err) {
        console.error(err);
        document.getElementById('pmLogs').innerHTML = '<div class="log-item" style="color:var(--danger);">서버 연결 실패. 중앙 서버를 확인하세요.</div>';
    }
}

window.closeProfileModal = function() {
    document.getElementById('globalProfileModal').classList.remove('show');
}

window.gpuGridLogout = function() {
    localStorage.removeItem('gpuGridUser');
    localStorage.removeItem('gPoints');
    alert("안전하게 로그아웃 되었습니다.");
    window.location.href = 'login.html';
};

window.openPaymentModal = function() {
    const userDataString = localStorage.getItem('gpuGridUser');
    if (!userDataString) {
        alert("로그인이 필요합니다.");
        window.location.href = 'login.html';
        return;
    }
    document.getElementById('paymentModal').classList.add('show');
}

window.closePaymentModal = function() {
    document.getElementById('paymentModal').classList.remove('show');
}

window.toggleCustomInput = function() {
    const radios = document.getElementsByName('chargeAmount');
    const customDiv = document.getElementById('customAmountDiv');
    const labels = document.querySelectorAll('.payment-pkg');
    
    let i = 0;
    for (const radio of radios) {
        if (radio.checked) {
            labels[i].style.borderColor = 'var(--accent)';
            labels[i].style.background = 'rgba(16,185,129,0.1)';
            if (radio.value === 'custom') {
                customDiv.style.display = 'block';
                document.getElementById('customChargeAmount').focus();
            } else {
                customDiv.style.display = 'none';
            }
        } else {
            labels[i].style.borderColor = 'rgba(255,255,255,0.1)';
            labels[i].style.background = 'rgba(255,255,255,0.05)';
        }
        i++;
    }
}

window.executePayment = async function() {
    const radios = document.getElementsByName('chargeAmount');
    let amount = 0;
    for (const radio of radios) {
        if (radio.checked) {
            if (radio.value === 'custom') {
                amount = parseInt(document.getElementById('customChargeAmount').value);
            } else {
                amount = parseInt(radio.value);
            }
            break;
        }
    }
    
    if (!amount || amount <= 0) {
        alert("정상적인 결제 금액을 선택하거나 입력해주세요.");
        return;
    }
    
    const user = JSON.parse(localStorage.getItem('gpuGridUser'));
    
    const pgRadios = document.getElementsByName('pgMethod');
    let selectedPg = "html5_inicis";
    let selectedPayMethod = "card";
    for (const radio of pgRadios) {
        if (radio.checked) {
            const parts = radio.value.split('|');
            selectedPg = parts[0];
            selectedPayMethod = parts[1];
            break;
        }
    }
    
    // 포트원(아임포트) PG 결제 연동
    const IMP = window.IMP;
    IMP.init("imp27036015"); 
    
    IMP.request_pay({
        pg: selectedPg,
        pay_method: selectedPayMethod,
        merchant_uid: "order_" + new Date().getTime(),
        name: "ComputePool G-Point 충전",
        amount: amount,
        buyer_email: user.email || "",
        buyer_name: user.displayName || "ComputePool 고객",
    }, async function (rsp) {
        if (rsp.success) {
            // PG사 결제 성공 시 중앙 관리 서버에 위변조 검증(S2S) 및 포인트 적립 요청
            try {
                const res = await fetch('https://computepool.app/api/payments/verify', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ imp_uid: rsp.imp_uid, merchant_uid: rsp.merchant_uid, consumerId: user.uid })
                });
                const data = await res.json();
                if (data.success) {
                    localStorage.setItem('gPoints', data.gPoints);
                    alert(`PG 결제가 정상적으로 검증 완료되었습니다! (${amount.toLocaleString()} G 충전됨)`);
                    closePaymentModal();
                    if (typeof updatePointsUI === 'function') updatePointsUI();
                    
                    if (document.getElementById('globalProfileModal').classList.contains('show')) {
                        openProfileModal();
                    }
                } else {
                    alert("결제 위변조 검증 실패: " + data.message);
                }
            } catch(e) {
                alert("결제 서버와 통신할 수 없습니다.");
            }
        } else {
            // 결제 취소 또는 실패
            alert("결제에 실패하거나 취소하셨습니다.\n" + rsp.error_msg);
        }
    });
}
