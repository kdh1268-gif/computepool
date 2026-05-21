const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const dbPath = path.join(__dirname, 'db.json');
if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify({
        users: {}, 
        logs: []
    }, null, 2));
}

function getDB() {
    return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}

function saveDB(data) {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function writeLog(type, consumerId, hostId, details, amount = 0) {
    const db = getDB();
    db.logs.unshift({
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        type, consumerId, hostId, details, amount
    });
    // Keep last 1000 logs
    if (db.logs.length > 1000) db.logs.pop();
    saveDB(db);
}

function ensureUser(userId, role="consumer") {
    const db = getDB();
    if (!db.users[userId]) {
        db.users[userId] = {
            id: userId,
            role: role,
            gPoints: 0,
            totalSpent: 0,
            totalEarned: 0,
            penaltyDeposit: role === 'host' ? 50000 : 0,
            isBanned: false,
            createdAt: new Date().toISOString()
        };
        saveDB(db);
    }
    return db.users[userId];
}

const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" }
});

// 호스트(에이전트) 목록을 메모리에 저장
// 데이터 구조: { socketId: { hostId, gpuName, vram, price, status: 'available', tunnelUrl: null, lastPing: Date.now() } }
const connectedHosts = {};

io.on('connection', (socket) => {
    console.log(`[+] 새 호스트 연결됨: ${socket.id}`);

    // 1. 호스트가 앱을 켜서 중앙 서버에 자신의 스펙을 등록할 때
    socket.on('register_host', (data) => {
        // 기존에 같은 호스트 ID로 연결된 고스트 소켓이 있다면 청소 (중복 연결 방지)
        Object.keys(connectedHosts).forEach(key => {
            if (connectedHosts[key].hostId === data.hostId) {
                delete connectedHosts[key];
            }
        });

        connectedHosts[socket.id] = {
            socketId: socket.id,
            hostId: data.hostId,
            gpuName: data.gpuName,
            vram: data.vram,
            price: data.price || 200, // 기본 200원
            status: 'available', // 'available' (대기중), 'rented' (대여중)
            tunnelUrl: null,
            lastPing: Date.now()
        };
        
        // DB에 호스트 유저 등록/확인
        ensureUser(data.hostId, "host");
        
        console.log(`[+] 호스트 등록 완료: ${data.hostId} (${data.gpuName}) - ${data.vram}GB`);
    });

    // 2. 호스트가 도커를 성공적으로 켜고 접속 URL을 반환했을 때
    socket.on('tunnel_ready', (data) => {
        if (connectedHosts[socket.id]) {
            connectedHosts[socket.id].tunnelUrl = data.url;
            connectedHosts[socket.id].status = 'rented';
            console.log(`[!] 텔레포트(터널) 개통 완료 (${connectedHosts[socket.id].hostId}): ${data.url}`);
        }
    });

    function handleHostDisconnection(socketId, reason) {
        const host = connectedHosts[socketId];
        if(host) {
            console.log(`[-] 호스트(${host.hostId}) 연결 종료: ${reason}`);
            
            // 수요자가 렌탈 중이거나 시동 중이었다면 환불 처리
            if (host.status === 'rented' || host.status === 'starting') {
                if (host.currentConsumer && host.rentalAmount) {
                    const db = getDB();
                    if (db.users[host.currentConsumer]) {
                        db.users[host.currentConsumer].gPoints += host.rentalAmount;
                        saveDB(db);
                        writeLog("REFUND_GPOINT", host.currentConsumer, host.hostId, "호스트 연결 끊김으로 인한 자동 환불", host.rentalAmount);
                        console.log(`[!] 수요자(${host.currentConsumer})에게 ${host.rentalAmount} G-Point 자동 환불 완료.`);
                    }
                }
            }
            writeLog("HOST_FORCE_STOP", null, host.hostId, `Host disconnected: ${reason}`, 0);
            delete connectedHosts[socketId];
        }
    }

    // 3. 호스트가 오프라인이 되었을 때 (앱 종료 등)
    // 호스트 강제 종료 시 (공유 중단)
    socket.on('stop_sharing', () => {
        handleHostDisconnection(socket.id, '공유 강제 중단');
    });

    socket.on('disconnect', () => {
        handleHostDisconnection(socket.id, '네트워크 오프라인');
    });
});

// --- REST API (수요자 마켓플레이스용) ---

// API 1: 현재 온라인 상태인 매물(호스트) 목록 가져오기
app.get('/api/market/gpus', (req, res) => {
    // 'available' 상태인 호스트만 필터링해서 웹에 뿌려줌
    const availableGpus = Object.values(connectedHosts).filter(h => h.status === 'available');
    res.json({ success: true, count: availableGpus.length, data: availableGpus });
});

// API 2: 자동 매칭 및 렌탈 요청하기 (Phase 9 & 11)
app.post('/api/market/rent', async (req, res) => {
    const { consumerId, requiredGpu, rentHours, isMigration } = req.body;
    
    if (isMigration) {
        console.log(`\n🚨 [MIGRATION] 이탈 발생 감지! 소비자(${consumerId})의 데이터를 복구할 예비 노드를 최우선 탐색합니다...`);
    }

    ensureUser(consumerId, "consumer");
    const db = getDB();
    
    if (db.users[consumerId].isBanned) {
        return res.status(403).json({ success: false, message: "관리자에 의해 서비스 이용이 영구/임시 차단된 계정입니다." });
    }
    
    // 1. 매칭 알고리즘: 'available' 상태인 호스트 탐색
    const host = Object.values(connectedHosts).find(h => h.status === 'available');
    
    if (!host) {
        if (isMigration) {
            console.log(`❌ [MIGRATION FAIL] 현재 대기 중인 100% 안전 예비 호스트가 없습니다. 이관 실패.`);
        }
        return res.status(404).json({ success: false, message: "현재 대기 중인 호스트가 없습니다." });
    }

    // 서버 단독 정가 계산 (수요자가 보낸 포인트 무시)
    const hours = parseInt(rentHours) || 1;
    const amount = hours * host.price;

    if (db.users[consumerId].gPoints < amount) {
        return res.status(400).json({ success: false, message: "보유한 G-Point가 부족합니다." });
    }

    // 상태 즉시 잠금 (Race Condition 방지) 및 영수증 달기
    host.status = 'starting';
    host.currentConsumer = consumerId;
    host.rentalAmount = amount;

    if (isMigration) {
        console.log(`✅ [MIGRATION SUCCESS] 예비 호스트(${host.hostId}) 확보 완료! 즉시 샌드박스와 스토리지 마운트를 지시합니다.`);
    } else {
        console.log(`[MATCH] 매칭 성공! 소비자(${consumerId}) ➔ 호스트(${host.hostId})`);
    }
    
    // 1회용 난수 토큰(OTP) 생성
    const crypto = require('crypto');
    const rentToken = crypto.randomBytes(16).toString('hex');
    
    // 해당 호스트의 웹소켓(수화기)으로 "도커 켜!" 명령 전송 (토큰 포함)
    io.to(host.socketId).emit('start_rental_session', { rentHours: rentHours, consumerId: consumerId, token: rentToken, isMigration: isMigration || false });
    
    // DB 업데이트: 결제 금액 즉시 차감
    db.users[consumerId].gPoints -= amount;
    db.users[consumerId].totalSpent += amount;
    saveDB(db);
    
    writeLog(isMigration ? "MIGRATION_START" : "RENTAL_START", consumerId, host.hostId, `Rented ${host.gpuName} for ${hours}h`, amount);
    
    // 타임아웃 롤백 안전장치 (30초)
    setTimeout(() => {
        if (connectedHosts[host.socketId] && connectedHosts[host.socketId].status === 'connecting') {
            console.log(`[TIMEOUT] 호스트(${host.hostId}) 터널 개통 지연. 환불 및 상태 롤백 처리.`);
            const currentDb = getDB();
            if (currentDb.users[consumerId]) {
                currentDb.users[consumerId].gPoints += amount;
                saveDB(currentDb);
                writeLog("REFUND_GPOINT", consumerId, host.hostId, "호스트 응답 지연으로 인한 매칭 취소 환불", amount);
            }
            connectedHosts[host.socketId].status = 'available';
            connectedHosts[host.socketId].currentConsumer = null;
            connectedHosts[host.socketId].rentalAmount = 0;
            
            // 호스트에게 강제 중단 시그널 발송
            io.to(host.socketId).emit('consumer_terminated');
        }
    }, 30000);

    res.json({ success: true, message: "호스트에게 샌드박스 생성 명령을 전송했습니다.", hostId: host.hostId, token: rentToken, remainingPoints: db.users[consumerId].gPoints });
});

// API 3: 터널링 URL 확인 (수요자 웹에서 1초마다 폴링)
app.get('/api/market/status/:hostId', (req, res) => {
    const host = Object.values(connectedHosts).find(h => h.hostId === req.params.hostId);
    if (!host) return res.status(404).json({ success: false, message: "호스트를 찾을 수 없습니다." });

    if (host.tunnelUrl) {
        // 도커와 터널이 다 켜졌으면 URL을 반환하여 웹브라우저를 이동시킴
        res.json({ success: true, ready: true, url: host.tunnelUrl });
    } else if (host.status === 'available') {
        // 서버 타임아웃 등에 의해 호스트가 스탠바이로 롤백된 경우 (연결 실패)
        res.json({ success: true, ready: false, failed: true });
    } else {
        // 아직 부팅 중이면 기다리라고 함
        res.json({ success: true, ready: false });
    }
});

// API 3.5: 수요자 조기 종료 통보 (Early Terminate)
app.post('/api/market/early_terminate', (req, res) => {
    const { hostId, consumerId, refundValue } = req.body;
    
    // DB 환불 처리 (수요자 지갑에 남은 시간 포인트 지급)
    if (consumerId && refundValue > 0) {
        const currentDb = getDB();
        if (currentDb.users[consumerId]) {
            currentDb.users[consumerId].gPoints += refundValue;
            saveDB(currentDb);
            writeLog("REFUND_EARLY", consumerId, hostId || "unknown", "조기 종료에 의한 잔여 시간 환불", refundValue);
        }
    }

    const host = Object.values(connectedHosts).find(h => h.hostId === hostId);
    
    if (host) {
        console.log(`[EARLY TERMINATE] 수요자가 호스트(${hostId})와의 렌탈 세션을 조기 종료했습니다. 환불액: ${refundValue}G`);
        // 호스트 웹소켓으로 직접 조기 종료 이벤트 발송
        io.to(host.socketId).emit('consumer_terminated');
        
        // 서버 메모리의 호스트 상태를 스탠바이(available)로 즉시 롤백
        host.status = 'available';
        host.currentConsumer = null;
        host.tunnelUrl = null;
        host.rentalAmount = 0;
        
        res.json({ success: true, message: "호스트 강제 종료 및 환불이 완료되었습니다." });
    } else {
        // 중앙 서버가 재시작되어 메모리가 날아갔거나 호스트가 오프라인인 경우
        // 환불은 이미 DB에 반영되었으므로 클라이언트에게 성공(200)을 반환하여 UI를 초기화시킴
        res.json({ success: true, message: "호스트가 연결 해제되었으나 환불은 안전하게 처리되었습니다." });
    }
});

// API 5: [Phase 2] 수요자 로컬 폴더 -> 호스트 도커(P2P 동기화 릴레이)
app.post('/api/market/sync', async (req, res) => {
    const { hostId, consumerId, relativePath, fileData, isDelete } = req.body;
    
    // 타겟 호스트 탐색
    const host = Object.values(connectedHosts).find(h => h.hostId === hostId);
    if (!host || !host.socketId) {
        return res.status(404).json({ success: false, message: "동기화 대상 호스트를 찾을 수 없습니다. (오프라인)" });
    }
    
    // 호스트의 소켓(main.js)으로 데이터 릴레이 바이패스
    io.to(host.socketId).emit('file_sync_receive', {
        consumerId,
        relativePath,
        fileData,
        isDelete
    });
    
    // console.log(`[SYNC] ${consumerId} -> ${hostId} : ${relativePath}`);
    res.json({ success: true });
});

// API 5-2: [Phase 3] 호스트 도커 -> 수요자 로컬 폴더(P2P 양방향 다운로드 릴레이)
app.post('/api/market/sync-down', async (req, res) => {
    const { hostId, consumerId, relativePath, fileData, isDelete } = req.body;
    
    // 수요자(Consumer)가 소켓에 직접 연결된 구조가 아니므로,
    // 전체 소켓 룸(또는 브로드캐스트)으로 쏘고, Consumer 프론트엔드에서 자기 ID가 맞으면 받도록 처리
    io.emit('file_sync_down_receive', {
        consumerId,
        relativePath,
        fileData,
        isDelete
    });
    
    res.json({ success: true });
});

// API 4: 최고 관리자 대시보드용 DB & 실시간 데이터 반환
app.get('/api/admin/data', (req, res) => {
    const hosts = Object.values(connectedHosts);
    const availableCount = hosts.filter(h => h.status === 'available').length;
    const rentedCount = hosts.filter(h => h.status === 'rented').length;
    
    const db = getDB();
    
    // 총 누적 수익 (DB 합산)
    let totalRevenue = 42580000; // 초기 기저치
    Object.values(db.users).forEach(u => {
        if(u.role === 'consumer') totalRevenue += u.totalSpent;
    });

    res.json({
        success: true,
        stats: {
            totalHosts: hosts.length,
            rentedHosts: rentedCount,
            totalRevenue: totalRevenue
        },
        liveHosts: hosts.map(h => ({
            socketId: h.socketId,
            hostId: h.hostId,
            gpuName: h.gpuName,
            status: h.status,
            vram: h.vram,
            url: h.tunnelUrl || "연결 대기"
        })),
        database: db
    });
});

// [Admin] 유저 데이터(G-Point, 차단 여부) 강제 수정 API (부분 업데이트 지원)
app.post('/api/admin/user/update', (req, res) => {
    const { userId, gPoints, isBanned } = req.body;
    if (!userId) return res.status(400).json({ success: false, message: "Invalid userId" });
    
    const db = getDB();
    if (!db.users[userId]) return res.status(404).json({ success: false, message: "User not found" });
    
    let updateDetails = [];
    
    // 포인트가 전달된 경우에만 수정
    if (gPoints !== undefined && gPoints !== null) {
        db.users[userId].gPoints = parseInt(gPoints);
        updateDetails.push(`포인트를 ${gPoints}G로 수정`);
    }
    
    // 차단 상태가 전달된 경우에만 수정
    if (isBanned !== undefined && isBanned !== null) {
        db.users[userId].isBanned = isBanned === true;
        updateDetails.push(`차단 상태를 ${isBanned}로 수정`);
    }
    
    saveDB(db);
    
    if (updateDetails.length > 0) {
        writeLog("ADMIN_UPDATE", userId, null, `관리자가 ${updateDetails.join(', ')}`);
    }
    
    res.json({ success: true, user: db.users[userId] });
});

// API 5: G-Point 환불/충전 처리용 엔드포인트
app.post('/api/user/refund', (req, res) => {
    const { consumerId, amount, reason } = req.body;
    if(!consumerId || !amount) return res.status(400).json({success: false, message: "Invalid params"});
    
    ensureUser(consumerId, "consumer");
    const db = getDB();
    
    db.users[consumerId].gPoints += parseInt(amount);
    saveDB(db);
    
    writeLog("REFUND_GPOINT", consumerId, null, reason || "Host disconnected", parseInt(amount));
    res.json({ success: true, gPoints: db.users[consumerId].gPoints });
});

// API 6: G-Point 차감 (결제 시)
app.post('/api/user/deduct', (req, res) => {
    const { consumerId, amount } = req.body;
    ensureUser(consumerId, "consumer");
    const db = getDB();
    
    if (db.users[consumerId].gPoints < amount) {
        return res.status(400).json({success: false, message: "포인트가 부족합니다."});
    }
    
    db.users[consumerId].gPoints -= parseInt(amount);
    saveDB(db);
    
    writeLog("USE_GPOINT", consumerId, null, "Used points for rental", parseInt(amount));
    res.json({ success: true, gPoints: db.users[consumerId].gPoints });
});

// API 7: 특정 유저 프로필 및 활동 내역 조회
app.get('/api/user/profile/:uid', (req, res) => {
    const uid = req.params.uid;
    const db = getDB();
    
    if(!db.users[uid]) {
        // 유저가 DB에 없으면 기본값 반환
        return res.json({ success: true, user: { gPoints: 0, totalSpent: 0, role: "member" }, logs: [] });
    }
    
    // 유저와 관련된 최근 20개 로그 필터링 (역순 정렬)
    const userLogs = db.logs
        .filter(log => log.consumerId === uid || log.hostId === uid)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 20);
        
    res.json({
        success: true,
        user: db.users[uid],
        logs: userLogs
    });
});

// API 5: 최고 관리자 강제 접속 해제 (Kill Switch)
app.post('/api/admin/ban', (req, res) => {
    const { socketId } = req.body;
    const host = connectedHosts[socketId];
    if (host) {
        // 해당 소켓 연결 강제 종료
        io.sockets.sockets.get(socketId)?.disconnect(true);
        delete connectedHosts[socketId];
        console.log(`[ADMIN] 관리자에 의해 호스트 강제 추방됨: ${host.hostId}`);
        res.json({ success: true, message: "강제 추방 완료" });
    } else {
        res.status(404).json({ success: false, message: "호스트를 찾을 수 없음" });
    }
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`===========================================`);
    console.log(`🚀 GPU-Grid 중앙 관리 서버 가동 (Port: ${PORT})`);
    console.log(`📡 웹소켓 및 API 연결 대기 중...`);
    console.log(`===========================================`);
});
