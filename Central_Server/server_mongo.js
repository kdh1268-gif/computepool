const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { User, Log, connectDB } = require('./db');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Cookie Parser for Admin Auth
const cookieParser = require('cookie-parser');
app.use(cookieParser());

// Custom Admin Auth Middleware
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'computepool2026!';
const SECRET_COOKIE_VALUE = 'cp_boss_authorized_token_2026'; // Simple hardcoded token

const adminAuthMiddleware = (req, res, next) => {
    if (req.cookies.admin_auth === SECRET_COOKIE_VALUE) {
        next();
    } else {
        res.status(401).json({ success: false, message: 'Unauthorized' });
    }
};

const adminPageMiddleware = (req, res, next) => {
    // If accessing the login page directly or already authorized
    if (req.path === '/login.html') return next();
    
    if (req.cookies.admin_auth === SECRET_COOKIE_VALUE) {
        next();
    } else {
        res.redirect('/cp-boss-99/login.html');
    }
};

// Admin Login API
app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body;
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
        res.cookie('admin_auth', SECRET_COOKIE_VALUE, { httpOnly: true, maxAge: 1000 * 60 * 60 * 24 }); // 1 day
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
});

// Serve Admin Dashboard (Protected)
app.use('/cp-boss-99', adminPageMiddleware, express.static(path.join(__dirname, 'admin_dashboard')));

// Serve External Login Page for Google OAuth bypass
app.get('/login_external.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'login_external.html'));
});



connectDB(); // MongoDB 연결

async function writeLog(type, consumerId, hostId, details, amount = 0) {
    try {
        await Log.create({
            id: Date.now().toString(),
            type, consumerId, hostId, details, amount
        });
    } catch (err) {
        console.error("Log creation error:", err);
    }
}

async function ensureUser(userId, role="consumer") {
    try {
        let user = await User.findOne({ id: userId });
        if (!user) {
            user = await User.create({
                id: userId,
                role: role,
                gPoints: 0,
                penaltyDeposit: role === 'host' ? 50000 : 0
            });
        }
        return user;
    } catch (err) {
        console.error("Ensure User Error:", err);
        return null;
    }
}

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const connectedHosts = {};
const bannedIPs = new Set(); // 스푸핑 차단된 IP 목록

const GPU_TIER_TABLE = {
    'a100': { consumer: 2500, host: 1750 },
    '4090': { consumer: 900, host: 630 },
    '3090 ti': { consumer: 900, host: 630 },
    '4080': { consumer: 600, host: 420 },
    '3090': { consumer: 600, host: 420 },
    '4070 ti': { consumer: 600, host: 420 },
    '4070': { consumer: 400, host: 280 },
    '3080': { consumer: 400, host: 280 },
    '4060 ti': { consumer: 200, host: 140 },
    '4060': { consumer: 200, host: 140 },
    '3070': { consumer: 200, host: 140 },
    '3060': { consumer: 200, host: 140 },
    '2080 ti': { consumer: 200, host: 140 }
};

function getServerPrice(gpuName) {
    if (!gpuName) return { consumer: 200, host: 140 }; // 기본값
    const lower = gpuName.toLowerCase();
    
    // 특정 문자열(예: '3090 ti')이 먼저 매칭되도록 딕셔너리 순회
    for (const [key, val] of Object.entries(GPU_TIER_TABLE)) {
        if (lower.includes(key)) return val;
    }
    return { consumer: 200, host: 140 }; // 알 수 없는 GPU는 최하단 요금 적용
}

function broadcastActiveHosts() {
    const availableGpus = Object.values(connectedHosts).filter(h => h.status === 'available');
    io.to('consumers').emit('active_hosts_update', availableGpus);
    console.log(`[📡 BROADCAST] 가용 호스트 수: ${availableGpus.length}대 -> 'consumers' 그룹에 실시간 전송 완료.`);
}


io.on('connection', async (socket) => {
    const ip = socket.handshake.headers['x-forwarded-for'] || socket.handshake.address;
    if (bannedIPs.has(ip)) {
        console.log(`[차단됨] 블랙리스트 IP 접속 차단: ${ip}`);
        return socket.disconnect(true);
    }

    console.log(`[+] 새 접속자 연결됨: ${socket.id} (IP: ${ip})`);

    socket.on('register_consumer', (data) => {
        socket.join('consumers');
        if (data.consumerId) {
            socket.join(`consumer_${data.consumerId}`);
            socket.consumerId = data.consumerId;
        }
        console.log(`[📡 CONSUMER JOIN] 수요자(${data.consumerId || 'unknown'}) 소켓 연결됨 -> consumers 룸 조인.`);
        const availableGpus = Object.values(connectedHosts).filter(h => h.status === 'available');
        socket.emit('active_hosts_update', availableGpus);
    });

    socket.on('register_host', async (data) => {
        const user = await ensureUser(data.hostId, "host");
        // [Step 9] DB 기반 영구 하드웨어/IP 밴(연좌제) 검증
        const isHardwareBanned = await User.findOne({
            isBanned: true,
            $or: [
                { lastIp: ip },
                { lastGpuUuid: data.gpuUuid && data.gpuUuid !== 'UNKNOWN_GPU_UUID' ? data.gpuUuid : 'NEVER_MATCH' },
                { lastHwId: data.hwId && data.hwId !== 'UNKNOWN' ? data.hwId : 'NEVER_MATCH' }
            ]
        });

        if (isHardwareBanned && !user.isBanned) {
            console.log(`[연쇄 차단] 밴 처리된 하드웨어/IP(${ip}, ${data.hwId}, ${data.gpuUuid})로 우회 접속 시도 적발. 즉시 동반 차단.`);
            await User.findOneAndUpdate({ id: data.hostId }, { $set: { isBanned: true, gPoints: 0 } });
            user.isBanned = true;
        }

        if (user && user.isBanned) {
            socket.emit('banned', { message: "보안 정책(다중계정 우회, 스푸핑 등) 위반 이력이 있는 하드웨어/IP입니다. 서비스 이용이 영구적으로 제한됩니다." });
            return socket.disconnect(true);
        }

        Object.keys(connectedHosts).forEach(key => {
            if (connectedHosts[key].hostId === data.hostId) {
                delete connectedHosts[key];
            }
        });
        
        // [Step 7 & 8] 하드웨어(메인보드/GPU) 고유 번호 기반 다중 실행(돈복사) 차단
        if (data.hwId && data.hwId !== 'UNKNOWN_UUID' && data.hwId !== 'ERROR_UUID') {
            const isDuplicateHardware = Object.values(connectedHosts).find(h => h.hwId === data.hwId || h.gpuUuid === data.gpuUuid);
            if (isDuplicateHardware) {
                console.log(`[차단됨] 하드웨어 중복(돈복사 어뷰징) 시도 적발: ${data.hostId} (hwId: ${data.hwId}, gpuUuid: ${data.gpuUuid})`);
                socket.emit('banned', { message: "동일한 PC(메인보드 또는 그래픽카드)로 여러 개의 호스트를 구동할 수 없습니다. (다중 실행 차단)" });
                return socket.disconnect(true);
            }
        }
        
        // 1. 방어벽 1단계: 클라이언트가 보낸 data.price 무시하고 서버가 강제 책정
        const verifiedPrice = getServerPrice(data.gpuName);

        // Geolocation IP-based fallback if region is not provided or set to UNKNOWN
        let detectedRegion = data.region;
        if (!detectedRegion || detectedRegion === 'UNKNOWN') {
            if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('172.16.') || ip.startsWith('10.0.')) {
                detectedRegion = 'KR';
            } else {
                // Mock external IP routing Geolocation based on character distribution or parity of the IP
                const lastChar = ip.charCodeAt(ip.length - 1);
                if (lastChar % 3 === 0) {
                    detectedRegion = 'US';
                } else if (lastChar % 3 === 1) {
                    detectedRegion = 'DE';
                } else {
                    detectedRegion = 'KR';
                }
            }
        }

        connectedHosts[socket.id] = {
            socketId: socket.id,
            hostId: data.hostId,
            gpuUuid: data.gpuUuid || 'UNKNOWN_GPU_UUID', // GPU 고유 바코드
            gpuName: data.gpuName,
            vram: data.vram,
            price: verifiedPrice, // { consumer, host }
            ip: ip, // 접속 IP 저장
            hwId: data.hwId || 'UNKNOWN', // 하드웨어 고유 번호
            region: detectedRegion, // 저장된 리전 정보
            status: 'available',
            tunnelUrl: null,
            lastPing: Date.now()
        };
        
        await User.findOneAndUpdate(
            { id: data.hostId },
            { $set: { 
                lastGpuName: data.gpuName, 
                lastVram: data.vram, 
                lastGpuUuid: data.gpuUuid || 'UNKNOWN_GPU_UUID',
                lastHwId: data.hwId || 'UNKNOWN',
                lastIp: ip
            } }
        );
        console.log(`[+] 호스트 등록 완료: ${data.hostId} (${data.gpuName}) - 호스트단가: ${verifiedPrice.host}원 / 수요자단가: ${verifiedPrice.consumer}원`);
        socket.emit('host_registered_success');
        broadcastActiveHosts();
    });

    // 방어벽 3단계: 교차 검증 중계기 (Consumer -> Server -> Host)
    socket.on('request_cross_validation', (data) => {
        console.log(`[🔎 CROSS VALIDATION] 수요자(${data.consumerId})가 호스트(${data.hostId})의 하드웨어 실시간 교차 검증을 요청했습니다.`);
        let hostSocketId = null;
        for (const [sid, host] of Object.entries(connectedHosts)) {
            if (host.hostId === data.hostId) {
                hostSocketId = sid;
                break;
            }
        }
        if (hostSocketId && io.sockets.sockets.get(hostSocketId)) {
            const nonce = Math.random().toString(36).substring(2, 15);
            io.sockets.sockets.get(hostSocketId).emit('verify_hardware', { consumerId: data.consumerId, nonce: nonce });
        }
    });

    // 호스트의 교차 검증 응답 릴레이 (Host -> Server -> Consumer)
    socket.on('hardware_verified', (data) => {
        console.log(`[🔎 CROSS VALIDATION] 호스트 응답 도착 - GPU: ${data.gpuName}, 수요자에게 전달합니다.`);
        io.emit('cross_validation_result', data);
    });

    // 방어벽 2단계: 수요자 앱의 스푸핑 적발 신고 처리
    socket.on('report_spoofing', async (data) => {
        console.log(`[🚨 FRAUD ALERT] GPU 스푸핑 적발! 신고자: ${data.consumerId}, 대상 호스트: ${data.hostId}`);
        
        let hostSocketId = null;
        for (const [sid, host] of Object.entries(connectedHosts)) {
            if (host.hostId === data.hostId) {
                hostSocketId = sid;
                break;
            }
        }
        
        // 1. 무관용 영구 정지 및 전액 몰수 처리
        await User.findOneAndUpdate({ id: data.hostId }, { $set: { isBanned: true, gPoints: 0 } });
        await writeLog("SPOOFING_BAN", data.hostId, null, "GPU 스푸핑 적발 (전액 몰수 및 영구정지)", 0);
        
        // 2. 소켓 및 IP 블랙리스트 처리
        if (hostSocketId && io.sockets.sockets.get(hostSocketId)) {
            const hostSocket = io.sockets.sockets.get(hostSocketId);
            const hostIp = hostSocket.handshake.headers['x-forwarded-for'] || hostSocket.handshake.address;
            bannedIPs.add(hostIp); // IP 밴
            
            hostSocket.emit('banned', { message: "[보안 경고] GPU 위조가 적발되어 계정이 영구 정지되었으며 자산이 몰수되었습니다." });
            hostSocket.disconnect(true);
            delete connectedHosts[hostSocketId];
        }
    });

    // [Plan B] 수요자의 QoS 저하 의심 신고 처리
    socket.on('report_qos_suspicion', async (data) => {
        console.log(`[⚠️ QoS SUSPICION] 수요자가 호스트(${data.hostId})의 렌탈 속도 저하를 신고했습니다! 딥 스캔 요망.`);
        await writeLog("QOS_SUSPICION_REPORT", data.hostId, null, "수요자 체감 속도 저하 신고 접수 (관리자 딥스캔 필요)", 0);
        // 여기서 관리자 패널로 실시간 알림을 보낼 수도 있습니다.
    });

    // 방어벽 3단계: SLA(품질보증) 위반 감시 및 패널티 (연좌제 포함 3-Out)
    socket.on('report_sla_violation', async (data) => {
        console.log(`[⚠️ SLA ALERT] 호스트(${data.hostId})의 GPU 부정 사용(게임/렌더링 등) 적발. 위반 프로세스 수: ${data.processes}`);
        
        let hostSocketId = null;
        for (const [sid, host] of Object.entries(connectedHosts)) {
            if (host.hostId === data.hostId) {
                hostSocketId = sid;
                break;
            }
        }
        
        const user = await User.findOne({ id: data.hostId });
        if (!user) return;

        const newStrikes = (user.slaStrikes || 0) + 1;
        await User.findOneAndUpdate({ id: data.hostId }, { $set: { slaStrikes: newStrikes } });

        if (newStrikes === 1) {
            // 1차 경고
            await writeLog("SLA_WARNING", data.hostId, null, "GPU 부정 사용 1차 경고", 0);
            if (hostSocketId && io.sockets.sockets.get(hostSocketId)) {
                io.sockets.sockets.get(hostSocketId).emit('sla_warning', { 
                    message: "현재 GPU 렌탈 중입니다. 고사양 프로그램(게임, 렌더링 등) 실행이 감지되었습니다. 1분 이내에 종료하지 않으면 렌탈이 강제 취소되며 위약금이 발생합니다."
                });
            }
        } else if (newStrikes === 2) {
            // 2차 위약금 및 강제 취소
            const penaltyAmount = user.penaltyDeposit > 0 ? 50000 : 0; // 예시 위약금
            await User.findOneAndUpdate({ id: data.hostId }, { $inc: { penaltyDeposit: -penaltyAmount } });
            await writeLog("SLA_PENALTY", data.hostId, null, "GPU 부정 사용 2차 적발 (렌탈 강제 취소 및 위약금 차감)", -penaltyAmount);
            
            if (hostSocketId && io.sockets.sockets.get(hostSocketId)) {
                const hostSocket = io.sockets.sockets.get(hostSocketId);
                const host = connectedHosts[hostSocketId];
                
                // 수요자 환불
                if (host.currentConsumer) {
                    await User.findOneAndUpdate({ id: host.currentConsumer }, { $inc: { gPoints: host.rentalAmount } });
                    await writeLog("REFUND_GPOINT", host.currentConsumer, host.hostId, "호스트 SLA 위반으로 인한 렌탈 강제 종료 환불", host.rentalAmount);
                }
                
                hostSocket.emit('force_disconnect', { reason: "SLA 위반(2차)으로 렌탈이 강제 종료되었으며 위약금이 부과되었습니다." });
                hostSocket.disconnect(true);
                delete connectedHosts[hostSocketId];
            }
        } else if (newStrikes >= 3) {
            // 3차 영구 정지 (연좌제 포함)
            await User.findOneAndUpdate({ id: data.hostId }, { $set: { isBanned: true, gPoints: 0 } });
            await writeLog("SLA_BAN", data.hostId, null, "GPU 부정 사용 3아웃 영구 정지", 0);
            
            if (hostSocketId && io.sockets.sockets.get(hostSocketId)) {
                const hostSocket = io.sockets.sockets.get(hostSocketId);
                const hostIp = hostSocket.handshake.headers['x-forwarded-for'] || hostSocket.handshake.address;
                bannedIPs.add(hostIp);
                hostSocket.emit('banned', { message: "SLA 위반 3회 누적으로 계정이 영구 정지되었습니다." });
                hostSocket.disconnect(true);
                delete connectedHosts[hostSocketId];
            }
        }
    });

    socket.on('tunnel_ready', (data) => {
        if (connectedHosts[socket.id]) {
            connectedHosts[socket.id].tunnelUrl = data.url;
            connectedHosts[socket.id].sshUrl = data.sshUrl || null;
            connectedHosts[socket.id].extraUrls = data.extraUrls || {};
            connectedHosts[socket.id].status = 'rented';
            connectedHosts[socket.id].sessionStartTime = Date.now(); // 실제 터널 개통 시점부터 시작하도록 설정!
            console.log(`[!] 텔레포트 개통 완료 (${connectedHosts[socket.id].hostId}): Web URL: ${data.url}, SSH URL: ${data.sshUrl}`);
            broadcastActiveHosts();
            
            if (connectedHosts[socket.id].currentConsumer) {
                io.to(`consumer_${connectedHosts[socket.id].currentConsumer}`).emit('rental_tunnel_ready', {
                    hostId: connectedHosts[socket.id].hostId,
                    url: data.url,
                    sshUrl: data.sshUrl,
                    extraUrls: data.extraUrls || {}
                });
            }
        }
    });

    socket.on('tunnel_error', async (data) => {
        const host = connectedHosts[socket.id];
        if (host) {
            console.log(`[🚨 TUNNEL ERROR] 호스트(${host.hostId}) 가상 샌드박스 또는 터널 구동 실패: ${data.message}`);
            
            // 수요자 포인트 즉시 100% 자동 환불 처리 (결제 롤백)
            if (host.currentConsumer && host.rentalAmount && host.price) {
                const hours = Math.round(host.rentalAmount / host.price.host);
                const refundAmount = hours * host.price.consumer;
                
                await User.findOneAndUpdate({ id: host.currentConsumer }, { $inc: { gPoints: refundAmount } });
                await writeLog("REFUND_GPOINT", host.currentConsumer, host.hostId, `샌드박스 구동 에러 자동 100% 환불: ${data.message}`, refundAmount);
                console.log(`[!] 가동 실패로 수요자(${host.currentConsumer})에게 G-Point ${refundAmount}점 자동 전액 환불 완료.`);
            }
            
            // 호스트 상태를 즉시 대기(available) 상태로 롤백
            host.status = 'available';
            host.currentConsumer = null;
            host.tunnelUrl = null;
            host.rentalAmount = 0;
            
            broadcastActiveHosts();
        }
    });

    async function handleHostDisconnection(socketId, reason) {
        const host = connectedHosts[socketId];
        if(host) {
            console.log(`[-] 호스트(${host.hostId}) 연결 종료: ${reason}`);
            if (host.status === 'rented' || host.status === 'starting') {
                if (host.currentConsumer) {
                    // 수요자에게 호스트 연결 종료 소켓 이벤트 강제 전송 (실시간 UI 해제 + 구제 모달 데이터)
                    io.to(`consumer_${host.currentConsumer}`).emit('host_disconnected', {
                        hostId: host.hostId,
                        gpuName: host.gpuName || 'Unknown',
                        refundAmount: host.rentalAmount || 0,
                        template: host.template || 'jupyter'
                    });
                    
                    if (host.rentalAmount) {
                        await User.findOneAndUpdate({ id: host.currentConsumer }, { $inc: { gPoints: host.rentalAmount } });
                        await writeLog("REFUND_GPOINT", host.currentConsumer, host.hostId, "호스트 연결 끊김으로 인한 자동 환불", host.rentalAmount);
                        console.log(`[!] 수요자(${host.currentConsumer})에게 환불 완료.`);
                    }
                }
            }
            await writeLog("HOST_FORCE_STOP", null, host.hostId, `Host disconnected: ${reason}`, 0);
            delete connectedHosts[socketId];
            broadcastActiveHosts();
        }
    }

    socket.on('report_idle_timeout', async (data) => {
        const host = connectedHosts[socket.id];
        if (host && host.status === 'rented' && host.currentConsumer) {
            const consumerId = host.currentConsumer;
            const sessionStartTime = host.sessionStartTime || Date.now() - 60000;
            
            // 경과 시간 계산 (분 단위)
            const elapsedMinutes = (Date.now() - sessionStartTime) / (1000 * 60);
            
            // 분당 단가로 정밀 일할 계산 (Pro-rata)
            const consumerPrice = host.price.consumer;
            const hostPayout = host.price.host;
            const totalPaidAmount = host.totalAmountPaid || (consumerPrice * (host.rentalAmount / hostPayout));
            
            const pricePerMinute = consumerPrice / 60;
            const actualSpent = Math.ceil(elapsedMinutes * pricePerMinute);
            let refundAmount = totalPaidAmount - actualSpent;
            if (refundAmount < 0) refundAmount = 0;
            
            console.log(`[🚨 IDLE AUTO-STOP] 호스트(${host.hostId}) 장시간 유휴 감지! 수요자(${consumerId}) 환불 처리 시작.`);
            console.log(`  - 경과시간: ${elapsedMinutes.toFixed(2)}분`);
            console.log(`  - 지불액: ${totalPaidAmount}G, 사용액: ${actualSpent}G, 환불액: ${refundAmount}G`);
            
            // 1. 수요자 포인트 환불
            if (refundAmount > 0) {
                await User.findOneAndUpdate({ id: consumerId }, { $inc: { gPoints: refundAmount } });
                await writeLog("REFUND_IDLE", consumerId, host.hostId, `장시간 유휴 자동 종료 환불 (경과시간: ${elapsedMinutes.toFixed(1)}분)`, refundAmount);
            }
            
            // 2. 호스트 부분 정산 반영 (실제 사용 시간만큼만 지급)
            const actualHostPayout = Math.ceil(elapsedMinutes * (hostPayout / 60));
            await writeLog("RENTAL_EARLY_TERMINATE", consumerId, host.hostId, `유휴 자동 종료 호스트 일할 정산`, actualHostPayout);
            
            // 3. 호스트 측에 강제 회수 소켓 송출 (도커 및 터널 폭파 유도)
            io.to(host.socketId).emit('consumer_terminated');
            
            // 4. 수요자 측에 알림
            io.to(`consumer_${consumerId}`).emit('idle_terminated', {
                hostId: host.hostId,
                elapsedMinutes: elapsedMinutes,
                refundAmount: refundAmount
            });
            
            // 5. 호스트 상태 원복
            host.status = 'available';
            host.currentConsumer = null;
            host.tunnelUrl = null;
            host.rentalAmount = 0;
            host.sessionStartTime = null;
            host.totalAmountPaid = null;
            
            broadcastActiveHosts();
        }
    });

    socket.on('stop_sharing', () => handleHostDisconnection(socket.id, '공유 강제 중단'));
    socket.on('disconnect', () => handleHostDisconnection(socket.id, '네트워크 오프라인'));
});

// 수요자 명시적 환불 확인 API (호스트 이탈 후 구제 모달에서 환불 선택 시)
app.post('/api/market/refund', async (req, res) => {
    const { consumerId, hostId } = req.body;
    if (!consumerId) return res.json({ success: false, message: "consumerId 필요" });
    
    try {
        const user = await User.findOne({ id: consumerId });
        if (!user) return res.json({ success: false, message: "사용자를 찾을 수 없습니다." });
        
        // 이미 handleHostDisconnection에서 자동 환불 처리됨
        // 이 API는 수요자가 명시적으로 환불을 선택했음을 확인하는 용도
        await writeLog("REFUND_CONFIRMED", consumerId, hostId || 'unknown', "수요자가 명시적으로 환불을 선택", 0);
        
        res.json({ 
            success: true, 
            message: "환불이 확인되었습니다.",
            refundedAmount: user.gPoints,
            currentBalance: user.gPoints
        });
    } catch (err) {
        console.error("Refund confirmation error:", err);
        res.json({ success: false, message: "환불 확인 처리 중 오류 발생" });
    }
});

app.get('/api/market/gpus', (req, res) => {
    const availableGpus = Object.values(connectedHosts).filter(h => h.status === 'available');
    res.json({ success: true, count: availableGpus.length, data: availableGpus });
});

// GPU 이름으로 단가 조회 API 신설
app.get('/api/market/price', (req, res) => {
    const gpu = req.query.gpu;
    if(!gpu) return res.json({ success: false, message: "GPU 이름이 필요합니다." });
    const priceInfo = getServerPrice(gpu);
    res.json({ success: true, gpuName: gpu, price: priceInfo });
});

app.post('/api/market/rent', async (req, res) => {
    const { consumerId, requiredGpu, rentHours, isMigration, template } = req.body;
    
    let user = await ensureUser(consumerId, "consumer");
    if (user && user.isBanned) {
        return res.status(403).json({ success: false, message: "차단된 계정입니다." });
    }

    // [Step 7] 수요자 다중 대여 방지: 한 계정(또는 PC)당 1개의 호스트만 대여 가능
    const isAlreadyRenting = Object.values(connectedHosts).find(h => h.currentConsumer === consumerId && (h.status === 'rented' || h.status === 'starting'));
    if (isAlreadyRenting && !isMigration) {
        return res.status(400).json({ success: false, message: "이미 렌탈 중인 호스트가 있습니다. 다중 렌탈은 지원되지 않습니다." });
    }
    
    const host = Object.values(connectedHosts).find(h => 
        h.status === 'available' && 
        (!requiredGpu || h.gpuName.toLowerCase().includes(requiredGpu.toLowerCase()) || requiredGpu.toLowerCase().includes(h.gpuName.toLowerCase()))
    );
    if (!host) return res.status(404).json({ success: false, message: "요청하신 GPU 사양의 대기 중인 호스트가 없습니다." });

    const hours = parseInt(rentHours) || 1;
    const consumerPrice = host.price.consumer; // 수요자 단가 적용
    const hostPayout = host.price.host;       // 호스트 지급액
    const amount = hours * consumerPrice;

    if (user.gPoints < amount) return res.status(400).json({ success: false, message: "포인트가 부족합니다." });

    host.status = 'starting';
    host.currentConsumer = consumerId;
    host.rentalAmount = hostPayout * hours; // 호스트에게는 '호스트 지급액' 기준으로 정산됨
    host.template = template || 'jupyter';
    host.totalAmountPaid = amount; // 실제 수요자가 결제한 총 포인트
    host.sessionStartTime = Date.now(); // 터널 완료 전 백업용 대여 시작 시각

    const crypto = require('crypto');
    const rentToken = crypto.randomBytes(16).toString('hex');
    
    // 호스트에게 렌탈 시작을 알림 (이때 단가도 같이 넘겨서 프론트에서 계산하게 함)
    io.to(host.socketId).emit('start_rental_session', { rentHours, consumerId, token: rentToken, price: hostPayout, isMigration: isMigration || false, template: template || 'jupyter' });
    
    user = await User.findOneAndUpdate({ id: consumerId }, { $inc: { gPoints: -amount, totalSpent: amount } }, { new: true });
    await writeLog(isMigration ? "MIGRATION_START" : "RENTAL_START", consumerId, host.hostId, `Rented ${host.gpuName} for ${hours}h`, amount);
    
    broadcastActiveHosts();
    
    setTimeout(async () => {
        if (connectedHosts[host.socketId] && connectedHosts[host.socketId].status === 'starting') {
            await User.findOneAndUpdate({ id: consumerId }, { $inc: { gPoints: amount } });
            await writeLog("REFUND_GPOINT", consumerId, host.hostId, "응답 지연 환불", amount);
            connectedHosts[host.socketId].status = 'available';
            io.to(host.socketId).emit('consumer_terminated');
            broadcastActiveHosts();
        }
    }, 30000);

    res.json({ success: true, message: "샌드박스 생성 명령 전송.", hostId: host.hostId, token: rentToken, remainingPoints: user.gPoints, gpuUuid: host.gpuUuid });
});

app.get('/api/market/status/:hostId', (req, res) => {
    const host = Object.values(connectedHosts).find(h => h.hostId === req.params.hostId);
    if (!host) return res.status(404).json({ success: false });
    if (host.tunnelUrl) res.json({ success: true, ready: true, url: host.tunnelUrl, sshUrl: host.sshUrl || null, extraUrls: host.extraUrls || {}, template: host.template || 'jupyter' });
    else if (host.status === 'available') res.json({ success: true, ready: false, failed: true });
    else res.json({ success: true, ready: false });
});

app.post('/api/market/early_terminate', async (req, res) => {
    const { hostId, consumerId, refundValue } = req.body;
    if (consumerId && refundValue > 0) {
        await User.findOneAndUpdate({ id: consumerId }, { $inc: { gPoints: refundValue } });
        await writeLog("REFUND_EARLY", consumerId, hostId, "조기 종료 환불", refundValue);
    }

    const host = Object.values(connectedHosts).find(h => h.hostId === hostId);
    if (host) {
        io.to(host.socketId).emit('consumer_terminated');
        host.status = 'available';
        host.currentConsumer = null;
        host.tunnelUrl = null;
        host.rentalAmount = 0;
        broadcastActiveHosts();
    }
    res.json({ success: true, message: "조기 종료 처리 완료." });
});

app.post('/api/market/sync', async (req, res) => {
    const { hostId, consumerId, relativePath, fileData, isDelete } = req.body;
    const host = Object.values(connectedHosts).find(h => h.hostId === hostId);
    if (host && host.socketId) {
        io.to(host.socketId).emit('file_sync_receive', { consumerId, relativePath, fileData, isDelete });
    }
    res.json({ success: true });
});

app.post('/api/market/sync-down', async (req, res) => {
    io.emit('file_sync_down_receive', req.body);
    res.json({ success: true });
});

app.get('/api/admin/search', adminAuthMiddleware, async (req, res) => {
    const query = req.query.q;
    if (!query) return res.status(400).json({ success: false, message: "검색어를 입력하세요." });

    const users = await User.find({
        $or: [
            { id: query },
            { lastGpuUuid: query },
            { lastHwId: query }
        ]
    });

    res.json({ success: true, users });
});

app.get('/api/admin/data', adminAuthMiddleware, async (req, res) => {
    const hosts = Object.values(connectedHosts);
    const users = await User.find({});
    
    // 실제 결제(충전) 로그를 기반으로 누적 결제액 계산
    const chargeLogs = await Log.find({ type: "CHARGE_GPOINT" });
    let totalRevenue = 0;
    chargeLogs.forEach(l => totalRevenue += l.amount);

    // 실제 렌탈 로그 기반 플랫폼 총 마진 (30% 고정) 계산
    const rentalLogs = await Log.find({ type: { $in: ["RENTAL_START", "MIGRATION_START"] } });
    let totalMargin = 0;
    rentalLogs.forEach(l => totalMargin += (l.amount * 0.3));

    res.json({
        success: true,
        stats: { totalHosts: hosts.length, rentedHosts: hosts.filter(h => h.status === 'rented').length, totalRevenue, totalMargin },
        liveHosts: hosts.map(h => ({ socketId: h.socketId, hostId: h.hostId, gpuName: h.gpuName, status: h.status, vram: h.vram, url: h.tunnelUrl || "연결 대기", hwId: h.hwId, gpuUuid: h.gpuUuid })),
        database: { users: users.reduce((acc, u) => ({ ...acc, [u.id]: u }), {}), logs: await Log.find().sort({timestamp:-1}).limit(100) }
    });
});

app.post('/api/admin/user/update', adminAuthMiddleware, async (req, res) => {
    const { userId, gPoints, isBanned } = req.body;
    let updateData = {};
    if (gPoints !== undefined) updateData.gPoints = parseInt(gPoints);
    if (isBanned !== undefined) updateData.isBanned = isBanned === true;
    
    const oldUser = await User.findOne({ id: userId });
    const user = await User.findOneAndUpdate({ id: userId }, { $set: updateData }, { new: true });
    
    if (oldUser && gPoints !== undefined && oldUser.gPoints !== parseInt(gPoints)) {
        const diff = parseInt(gPoints) - oldUser.gPoints;
        await writeLog("ADMIN_EDIT_GPOINT", userId, null, `관리자 강제 포인트 수정`, diff);
    }
    
    if (!user) return res.status(404).json({ success: false });
    res.json({ success: true, user });
});

app.get('/api/admin/user/:uid/trace', adminAuthMiddleware, async (req, res) => {
    const { uid } = req.params;
    const user = await User.findOne({ id: uid });
    if(!user) return res.status(404).json({ success: false });

    const logs = await Log.find({ $or: [{ consumerId: uid }, { hostId: uid }] }).sort({ timestamp: -1 });

    let calculatedBalance = 0;
    logs.forEach(log => {
        if (log.consumerId === uid) {
            if (['CHARGE_GPOINT', 'REFUND_GPOINT', 'REFUND_EARLY', 'ADMIN_EDIT_GPOINT'].includes(log.type)) {
                calculatedBalance += log.amount;
            } else if (['RENTAL_START', 'MIGRATION_START'].includes(log.type)) {
                calculatedBalance -= log.amount;
            }
        }
    });

    const isAuditPassed = (calculatedBalance === user.gPoints);
    const discrepancy = user.gPoints - calculatedBalance;

    const liveHost = Object.values(connectedHosts).find(h => h.hostId === uid || h.currentConsumer === uid);
    let diagnosis = { status: 'OFFLINE' };
    
    if (liveHost) {
        if (liveHost.hostId === uid) {
            diagnosis = { 
                status: 'HOSTING', 
                socketId: liveHost.socketId, 
                url: liveHost.tunnelUrl,
                gpuName: liveHost.gpuName,
                vram: liveHost.vram,
                ip: liveHost.ip,
                hwId: liveHost.hwId,
                gpuUuid: liveHost.gpuUuid,
                matchedWith: liveHost.currentConsumer || '없음 (대기 중)'
            };
        } else {
            diagnosis = { 
                status: 'RENTING', 
                socketId: liveHost.socketId, 
                url: liveHost.tunnelUrl,
                matchedWith: liveHost.hostId
            };
        }
    }
    
    res.json({
        success: true,
        user,
        logs,
        audit: { isPassed: isAuditPassed, calculatedBalance, currentBalance: user.gPoints, discrepancy },
        diagnosis
    });
});

app.post('/api/admin/action/kick', adminAuthMiddleware, async (req, res) => {
    const { socketId, reason } = req.body;
    if (connectedHosts[socketId]) {
        const host = connectedHosts[socketId];
        io.to(socketId).emit('force_disconnect', { reason });
        io.sockets.sockets.get(socketId)?.disconnect(true);
        
        if (host.status === 'rented' && host.currentConsumer) {
             await User.findOneAndUpdate({ id: host.currentConsumer }, { $inc: { gPoints: host.rentalAmount } });
             await writeLog("REFUND_GPOINT", host.currentConsumer, host.hostId, `Admin KICK: ${reason}`, host.rentalAmount);
        }
        delete connectedHosts[socketId];
        broadcastActiveHosts();
        return res.json({ success: true, message: "Kicked successfully" });
    }
    res.status(404).json({ success: false, message: "Not a live connection" });
});

app.post('/api/user/refund', async (req, res) => {
    const { consumerId, amount, reason } = req.body;
    await ensureUser(consumerId, "consumer");
    const user = await User.findOneAndUpdate({ id: consumerId }, { $inc: { gPoints: parseInt(amount) } }, { new: true });
    await writeLog("REFUND_GPOINT", consumerId, null, reason || "Host disconnected", parseInt(amount));
    res.json({ success: true, gPoints: user.gPoints });
});

// [STEP 4: PG 결제 검증 S2S API]
// 클라이언트에서 결제가 완료되면 imp_uid를 서버로 보내고, 서버가 포트원에 직접 영수증을 확인합니다.
app.post('/api/payments/verify', async (req, res) => {
    const { imp_uid, merchant_uid, consumerId } = req.body;
    try {
        // 1. 포트원(아임포트) 액세스 토큰 발급
        const PORTONE_API_KEY = "3475820257452863"; 
        const PORTONE_API_SECRET = "YRj6KpYNyz4NX8xFCBCnGT7Gm6zbZ7Ll32kiOXVcd4cFMGprCoMQUcsyDhhqvqSfDO6Q5o716L0m8UPX";
        
        const tokenRes = await fetch('https://api.iamport.kr/users/getToken', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imp_key: PORTONE_API_KEY, imp_secret: PORTONE_API_SECRET })
        });
        const tokenData = await tokenRes.json();
        
        if (tokenData.code !== 0) {
            console.error(`[PG Verify] 토큰 발급 실패:`, tokenData);
            return res.status(401).json({ success: false, message: "포트원 토큰 발급 실패" });
        }
        
        const access_token = tokenData.response.access_token;

        // 2. merchant_uid로 결제 정보 조회 (find 엔드포인트 사용)
        //    주의: /payments/{imp_uid}는 포트원 API 호환성 문제로 404를 반환하므로
        //    /payments/find/{merchant_uid}를 사용하여 안정적으로 조회
        let paymentInfo = null;
        
        if (merchant_uid) {
            const paymentRes = await fetch(`https://api.iamport.kr/payments/find/${merchant_uid}`, {
                headers: { 'Authorization': access_token }
            });
            const paymentData = await paymentRes.json();
            console.log(`[PG Verify] merchant_uid: ${merchant_uid}, code: ${paymentData.code}, imp_uid: ${paymentData.response?.imp_uid || 'N/A'}`);
            
            if (paymentData.code === 0 && paymentData.response) {
                paymentInfo = paymentData.response;
            }
        }
        
        // merchant_uid 조회 실패 시 imp_uid로 폴백 시도
        if (!paymentInfo && imp_uid) {
            const paymentRes = await fetch(`https://api.iamport.kr/payments/${imp_uid}`, {
                headers: { 'Authorization': access_token }
            });
            const paymentData = await paymentRes.json();
            console.log(`[PG Verify] fallback imp_uid: ${imp_uid}, code: ${paymentData.code}`);
            
            if (paymentData.code === 0 && paymentData.response) {
                paymentInfo = paymentData.response;
            }
        }

        if (!paymentInfo) {
            console.error(`[PG Verify] 결제 정보 조회 실패: merchant_uid=${merchant_uid}, imp_uid=${imp_uid}`);
            return res.status(400).json({ success: false, message: "결제 정보를 조회할 수 없습니다. 잠시 후 다시 시도해주세요." });
        }

        // 3. 결제 상태 검증
        console.log(`[PG Verify] ✅ status: ${paymentInfo.status}, amount: ${paymentInfo.amount}, method: ${paymentInfo.pay_method}`);
        
        if (paymentInfo.status === 'paid') {
            const amountPaid = paymentInfo.amount;
            
            // 4. 결제 금액만큼 G-Point 충전 (DB 반영)
            await ensureUser(consumerId, "consumer");
            const user = await User.findOneAndUpdate(
                { id: consumerId }, 
                { $inc: { gPoints: amountPaid } }, 
                { new: true }
            );
            
            // 5. 로깅
            await writeLog("CHARGE_GPOINT", consumerId, null, `[PG결제] ${paymentInfo.pay_method} - ${paymentInfo.name}`, amountPaid);
            
            return res.json({ success: true, message: "결제 검증 및 충전 완료", gPoints: user.gPoints });
        } else {
            console.warn(`[PG Verify] 결제 미완료 상태: status=${paymentInfo.status}`);
            return res.status(400).json({ success: false, message: `결제 상태가 '${paymentInfo.status}'입니다. 결제가 완료되지 않았습니다.` });
        }

    } catch (err) {
        console.error("Payment Verification Error:", err);
        res.status(500).json({ success: false, message: "결제 서버 통신 에러" });
    }
});

app.get('/api/user/profile/:uid', async (req, res) => {
    const uid = req.params.uid;
    const user = await ensureUser(uid, "consumer");
    if(!user) return res.json({ success: true, user: { gPoints: 0, totalSpent: 0, role: "consumer" }, logs: [] });
    
    const logs = await Log.find({ $or: [{ consumerId: uid }, { hostId: uid }] }).sort({ timestamp: -1 }).limit(20);
    res.json({ success: true, user, logs });
});

app.get('/api/host/stats/:uid', async (req, res) => {
    try {
        const uid = req.params.uid;
        const user = await ensureUser(uid, "host");
        
        const startOfToday = new Date();
        startOfToday.setHours(0,0,0,0);
        
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0,0,0,0);

        // 수익 정산은 RENTAL_COMPLETE와 RENTAL_EARLY_TERMINATE 기록 기반으로 합산
        const logs = await Log.find({ hostId: uid, type: { $in: ['RENTAL_COMPLETE', 'RENTAL_EARLY_TERMINATE'] } });
        
        let todayRevenue = 0;
        let monthRevenue = 0;
        
        logs.forEach(log => {
            if (log.timestamp >= startOfToday) {
                todayRevenue += (log.amount || 0);
            }
            if (log.timestamp >= startOfMonth) {
                monthRevenue += (log.amount || 0);
            }
        });

        const trustScore = user.trustScore !== undefined ? user.trustScore : 100;
        let trustGrade = 'SS';
        if (trustScore < 100) trustGrade = 'S';
        if (trustScore < 90) trustGrade = 'A';
        if (trustScore < 80) trustGrade = 'B';
        if (trustScore < 60) trustGrade = 'C';

        res.json({
            success: true,
            todayRevenue,
            monthRevenue,
            trustScore,
            trustGrade
        });
    } catch (err) {
        console.error("Host Stats Error:", err);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`===========================================`);
    console.log(`🚀 ComputePool 중앙 관리 서버 가동 (Port: ${PORT}) - Mongoose 연동`);
    console.log(`===========================================`);
    if (process.send) {
        process.send('ready');
        console.log(`[PM2] Sent 'ready' signal to master process.`);
    }
});

process.on('SIGINT', () => {
    console.log('[🚨 SHUTDOWN] SIGINT signal received. Closing servers gracefully...');
    server.close(() => {
        console.log('[🚨 SHUTDOWN] HTTP/Socket.IO Server closed.');
        const mongoose = require('mongoose');
        mongoose.connection.close(false, () => {
            console.log('[🚨 SHUTDOWN] MongoDB connection closed. Exiting process.');
            process.exit(0);
        });
    });
});
