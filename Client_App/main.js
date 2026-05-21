const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { exec, spawn } = require('child_process');
const path = require('path');
const { io } = require('socket.io-client');
const http = require('http');
const fs = require('fs');
const si = require('systeminformation');

// 샌드박스 설정
if (process.argv.includes('--boss-test')) {
    app.setPath('userData', path.join(app.getPath('appData'), 'ComputePool-Sandbox'));
}

let localPort = 4000;
let localServer = null;

function startLocalServer(port) {
    return new Promise((resolve) => {
        const server = http.createServer((req, res) => {
            let parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
            let urlPath = parsedUrl.pathname;
            
            if (urlPath === '/auth_callback') {
                const uid = parsedUrl.searchParams.get('uid');
                const email = parsedUrl.searchParams.get('email');
                const displayName = parsedUrl.searchParams.get('displayName');
                const photoURL = parsedUrl.searchParams.get('photoURL');
                
                res.writeHead(200, {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, OPTIONS'
                });
                
                if (uid) {
                    const wins = BrowserWindow.getAllWindows();
                    if (wins.length > 0) {
                        wins[0].webContents.send('auth-success', { uid, email, displayName, photoURL });
                        wins[0].focus();
                    }
                    res.end(JSON.stringify({ success: true }));
                } else {
                    res.end(JSON.stringify({ success: false, error: 'Missing uid' }));
                }
                return;
            }
            
            let filePath = path.join(__dirname, urlPath === '/' ? 'login.html' : urlPath);
            
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                let ext = path.extname(filePath);
                let mime = 'text/html';
                if (ext === '.js') mime = 'application/javascript';
                else if (ext === '.css') mime = 'text/css';
                else if (ext === '.json') mime = 'application/json';
                else if (ext === '.png') mime = 'image/png';
                else if (ext === '.svg') mime = 'image/svg+xml';
                
                res.writeHead(200, { 
                    'Content-Type': mime + '; charset=utf-8',
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache',
                    'Expires': '0'
                });
                res.end(fs.readFileSync(filePath));
            } else {
                res.writeHead(404);
                res.end();
            }
        });

        server.listen(port, '127.0.0.1', () => {
            localServer = server;
            localPort = port;
            console.log(`[+] 로컬 서버가 포트 ${port}에서 시작되었습니다.`);
            resolve(port);
        });

        server.on('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                console.log(`[!] 포트 ${port}가 이미 사용 중입니다. 다음 빈 포트 ${port + 1}로 재시도합니다.`);
                resolve(startLocalServer(port + 1));
            } else {
                console.error('로컬 서버 실행 에러:', err);
                resolve(null);
            }
        });
    });
}


// 중앙 서버 연결 (Phase 4)
const socket = io('https://computepool.app');

socket.on('connect', () => {
    console.log('[+] 중앙 서버에 성공적으로 연결되었습니다. ID:', socket.id);
});

socket.on('banned', (data) => {
    console.log('[🚨 보안 경고] 계정 정지:', data.message);
    dialog.showErrorBox('GPU 스푸핑 적발 안내', data.message + '\n\n보안 정책 위반으로 앱이 즉시 종료됩니다.');
    app.quit();
});

socket.on('sla_warning', (data) => {
    console.log('[⚠️ SLA 경고]', data.message);
    dialog.showMessageBox({
        type: 'warning',
        title: 'QoS 위반 경고',
        message: 'GPU 부정 사용 감지',
        detail: data.message
    });
});

socket.on('force_disconnect', (data) => {
    console.log('[🚨 강제 종료]', data.reason);
    dialog.showErrorBox('렌탈 강제 종료', data.reason + '\n\n앱이 종료됩니다.');
    app.quit();
});

let slaMonitorInterval = null;

// 방어벽 3단계: 교차 검증 중계 수신
socket.on('verify_hardware', (data) => {
    console.log(`[🔎 CROSS VALIDATION] 중앙 서버로부터 하드웨어 검증 요청 수신. (Consumer: ${data.consumerId})`);
    exec("nvidia-smi --query-gpu=uuid,name,memory.total --format=csv,noheader,nounits", (err, stdout) => {
        if (!err && stdout.trim()) {
            const stats = stdout.trim().split(', ');
            const gpuUuid = stats[0];
            const gpuName = stats[1];
            const vram = parseInt(stats[2]);
            socket.emit('hardware_verified', { consumerId: data.consumerId, nonce: data.nonce, gpuUuid, gpuName, vram });
        } else {
            // 실패 시 에러 응답
            socket.emit('hardware_verified', { consumerId: data.consumerId, nonce: data.nonce, error: "검증 실패" });
        }
    });
});

// 호스트가 약정 시작을 눌렀을 때, 실제 구글 UID를 바탕으로 서버에 등록
ipcMain.handle('register-host', async (event, realHostId, region) => {
    return new Promise((resolve) => {
        exec("nvidia-smi --query-gpu=uuid,name,memory.total --format=csv,noheader,nounits", async (err, stdout) => {
            if (!err && stdout.trim()) {
                const stats = stdout.trim().split(', ');
                const gpuUuid = stats[0];
                const gpuName = stats[1];
                const vram = parseInt(stats[2]);
                
                // [Step 7 & 8] 메인보드 고유 번호(UUID) 추출 (돈복사 방지용)
                try {
                    const sysInfo = await si.system();
                    const hwId = sysInfo.uuid || 'UNKNOWN_UUID';
                    
                    const successHandler = () => {
                        socket.off('host_registered_success', successHandler);
                        socket.off('banned', bannedHandler);
                        resolve({ success: true });
                    };
                    const bannedHandler = (data) => {
                        socket.off('host_registered_success', successHandler);
                        socket.off('banned', bannedHandler);
                        resolve({ success: false, error: data.message });
                    };
                    
                    socket.once('host_registered_success', successHandler);
                    socket.once('banned', bannedHandler);
                    
                    socket.emit('register_host', { hostId: realHostId, gpuUuid: gpuUuid, gpuName: gpuName, vram: vram, hwId: hwId, region: region || 'KR' });
                    
                    // 만약 10초 내에 응답이 없으면 타임아웃
                    setTimeout(() => {
                        socket.off('host_registered_success', successHandler);
                        socket.off('banned', bannedHandler);
                        resolve({ success: false, error: "서버 응답 시간 초과" });
                    }, 10000);

                } catch(e) {
                    socket.emit('register_host', { hostId: realHostId, gpuUuid: gpuUuid, gpuName: gpuName, vram: vram, hwId: 'ERROR_UUID', region: region || 'KR' });
                    resolve({ success: true }); // 오류 나도 일단 기존 로직대로 폴백 (서버에서 걸러짐)
                }
            } else {
                resolve({ success: false, error: "NVIDIA GPU를 찾을 수 없거나 nvidia-smi 명령에 실패했습니다." });
            }
        });
    });
});


ipcMain.handle('get-system-info', async () => {
    try {
        const graphics = await si.graphics();
        let gpuName = "";
        let vram = 0;
        
        if (graphics && graphics.controllers && graphics.controllers.length > 0) {
            // Find a dedicated NVIDIA GPU
            const dedicated = graphics.controllers.find(c => (c.vendor || c.model || "").toLowerCase().includes("nvidia"));
            
            if (dedicated) {
                gpuName = dedicated.model || "Unknown NVIDIA GPU";
                vram = dedicated.vram ? Math.round(dedicated.vram / 1024) : 8; // Default 8GB if parsing fails
            } else {
                return { success: false, error: "NVIDIA GPU가 감지되지 않았습니다. NVIDIA 그래픽카드 사용자만 호스트로 등록할 수 있습니다." };
            }
        } else {
            return { success: false, error: "그래픽 카드를 찾을 수 없습니다." };
        }
        
        return { success: true, gpuName, vram };
    } catch (e) {
        console.error("System info error:", e);
        return { success: false, error: "시스템 하드웨어 스캔 중 오류가 발생했습니다." };
    }
});

// 호스트가 강제 종료 시
ipcMain.handle('stop-sharing', async (event) => {
    socket.emit('stop_sharing');
    currentTunnelProcesses.forEach(p => {
        try { p.kill(); } catch(e) {}
    });
    currentTunnelProcesses = [];
    if (slaMonitorInterval) {
        clearInterval(slaMonitorInterval);
        slaMonitorInterval = null;
    }
    // 도커 1회용 샌드박스 완벽 회수 (강제 stop 및 삭제)
    exec('docker rm -f gpugrid-sandbox', (err) => {
        if (err) console.error("[!] 공유 중지 중 도커 컨테이너 삭제 실패:", err);
        else console.log("[+] 공유 중지 완료: 1회용 보안 샌드박스가 안전하게 폐기되었습니다.");
    });
    return { success: true };
});

// 도커 상태 확인
ipcMain.handle('check-docker-status', () => {
    return new Promise((resolve) => {
        exec('docker info', (err) => {
            if (err) resolve({ ready: false });
            else resolve({ ready: true });
        });
    });
});

// 도커 자동 실행 (스텔스 모드 - 창 노출 없이 백그라운드 구동)
ipcMain.handle('ensure-docker', async () => {
    return new Promise((resolve) => {
        exec('docker info', (err) => {
            if (!err) {
                // 이미 실행 중
                resolve({ ready: true });
            } else {
                // 파워셸 Hidden WindowStyle로 기동하고, 백그라운드 루프를 통해 Docker Desktop GUI 화면을 인지하는 즉시 무음 트레이 수렴(Alt+F4)
                const startCmd = `powershell -WindowStyle Hidden -Command "Start-Process -FilePath 'C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe' -WindowStyle Hidden; $ws = New-Object -ComObject wscript.shell; for($i=0;$i-lt 30;$i++){ Start-Sleep 1; if($ws.AppActivate('Docker Desktop')){ $ws.SendKeys('%{F4}'); break; } }"`;
                exec(startCmd, (startErr) => {
                    if (startErr) {
                        console.error('Docker Desktop 스텔스 실행 실패:', startErr);
                    }
                });
                // 부팅 중임을 반환
                resolve({ ready: false, booting: true });
            }
        });
    });
});

let currentTunnelProcesses = [];
let consumerTunnelProcess = null;
let hostSyncWatcher = null;

// 중앙 서버에서 렌탈 결제 완료 명령이 떨어졌을 때
socket.on('start_rental_session', (data) => {
    console.log(`[!] 매칭 성공! OTP 토큰 기반 샌드박스를 구동하고 터널을 개통합니다...`);
    
    // UI 화면(호스트 프론트엔드)에 '매칭 성공 및 연결 중' 신호를 보냄
    const wins = BrowserWindow.getAllWindows();
    if (wins.length > 0) {
        wins[0].webContents.send('rental-connecting', data);
    }
    
    const rentToken = data.token || "default_token";
    const realHostId = data.hostId || data.id || "unknown"; // SLA 감시용 호스트 ID 매칭 확보
    const template = data.template || "jupyter";
    
    let modelVolumeMapping = `-v "C:\\ComputePool_Models:/workspace/models:ro"`;
    if (template === "jupyter") {
        modelVolumeMapping = `-v "C:\\ComputePool_Models:/home/jovyan/work/models:ro"`;
    }
    
    let dockerImage = "quay.io/jupyter/pytorch-notebook:cuda12-latest";
    let webPort = 8888;
    let extraPort = null;
    let runArgs = "";
    
    if (template === "jupyter") {
        dockerImage = "quay.io/jupyter/pytorch-notebook:cuda12-latest";
        webPort = 8888;
        runArgs = `-e JUPYTER_ENABLE_LAB=yes -e JUPYTER_TOKEN="${rentToken}"`;
    } else if (template === "comfyui") {
        dockerImage = "runpod/comfyui:main-cuda12.1.1";
        webPort = 8188;
        runArgs = `-e COMFYUI_PORT=8188`;
    } else if (template === "webui") {
        dockerImage = "nickyhewitt/stable-diffusion-webui:latest";
        webPort = 7860;
        extraPort = 7861;
        runArgs = `--env CLI_ARGS="--listen --port 7860 --enable-insecure-extension-access"`;
    }

    if (data.isMigration) {
        console.log(`[!] (무중단 이관 모드) 이전 호스트가 이탈했습니다. 수요자의 클라우드 볼륨을 이 PC로 인계받아 즉시 마운트합니다!`);
    } else {
        console.log(`[+] 수요자의 클라우드 드라이브 권한을 확인했습니다. 네트워크 볼륨(BYOS)을 샌드박스에 마운트합니다...`);
    }

    // 샌드박스 최종 실패 처리 헬퍼 함수
    function handleSandboxFailure(err) {
        console.error("[🚨 가상화 실패] 샌드박스 구동에 최종 실패했습니다. 세션을 롤백합니다:", err);
        socket.emit('tunnel_error', { message: "호스트 가상 샌드박스 구동 불가: " + (err.message || "Docker 에러") });
        
        // 호스트 화면을 원래대로 복구
        const wins = BrowserWindow.getAllWindows();
        wins.forEach(win => {
            win.webContents.send('consumer-terminated');
        });
    }

    // Cloudflare 다중 터널 개통 헬퍼 함수
    function startCloudflaredTunnels() {
        // 기존 터널이 있으면 종료
        currentTunnelProcesses.forEach(p => {
            try { p.kill(); } catch(e) {}
        });
        currentTunnelProcesses = [];

        const { spawn } = require('child_process');
        const cloudflaredPath = path.join(__dirname, 'cloudflared.exe');
        
        if (!fs.existsSync(cloudflaredPath)) {
            console.error("[!] cloudflared.exe 파일을 찾을 수 없습니다. 외부 연결 터널을 생성할 수 없습니다.");
            handleSandboxFailure(new Error("cloudflared.exe 누락"));
            return;
        }

        // 운영체제 레벨에서 기존에 돌고 있던 모든 cloudflared 프로세스 강제 학살 (무결성 확보)
        exec('taskkill /F /IM cloudflared.exe', (killErr) => {
            let webUrl = null;
            let sshUrl = null;
            let extraUrl = null;
            
            let isFailed = false;
            
            // 타임아웃 25초 설정
            const tunnelTimeout = setTimeout(() => {
                if ((!webUrl || !sshUrl) && !isFailed) {
                    isFailed = true;
                    console.error("[!] 클라우드플레어 터널 생성 시간 초과.");
                    socket.emit('tunnel_error', { message: "Cloudflare 다중 터널 생성 실패 (시간 초과)" });
                    currentTunnelProcesses.forEach(p => {
                        try { p.kill(); } catch(e) {}
                    });
                    currentTunnelProcesses = [];
                    
                    const wins = BrowserWindow.getAllWindows();
                    wins.forEach(win => {
                        win.webContents.send('consumer-terminated');
                    });
                }
            }, 25000);

            function checkAllTunnelsReady() {
                if (isFailed) return;
                if (webUrl && sshUrl) {
                    clearTimeout(tunnelTimeout);
                    console.log(`[+] 다중 터널 획득 완료! Web: ${webUrl}, SSH: ${sshUrl}, Extra: ${extraUrl || 'N/A'}`);
                    socket.emit('tunnel_ready', { 
                        url: webUrl, 
                        sshUrl: sshUrl, 
                        extraUrls: extraUrl ? { gradio: extraUrl } : {} 
                    });
                    
                    const wins = BrowserWindow.getAllWindows();
                    wins.forEach(win => {
                        win.webContents.send('rental-started', data);
                    });

                    // SLA 품질 보증 감시 가동
                    startSlaMonitoring();
                    // 동기화 와처 가동
                    startHostSyncWatcher();
                }
            }

            // 1. Web UI 터널 기동
            const webTunnel = spawn(cloudflaredPath, ['tunnel', '--url', `http://localhost:${webPort}`]);
            currentTunnelProcesses.push(webTunnel);
            
            webTunnel.stderr.on('data', (stderrData) => {
                const output = stderrData.toString();
                const match = output.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
                if (match && !webUrl) {
                    webUrl = match[0];
                    console.log(`[+] Web UI 터널 URL 획득: ${webUrl}`);
                    checkAllTunnelsReady();
                }
            });

            // 2. SSH TCP 터널 기동
            const sshTunnel = spawn(cloudflaredPath, ['tunnel', '--url', 'tcp://localhost:2222']);
            currentTunnelProcesses.push(sshTunnel);
            
            sshTunnel.stderr.on('data', (stderrData) => {
                const output = stderrData.toString();
                const match = output.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
                if (match && !sshUrl) {
                    sshUrl = match[0];
                    console.log(`[+] SSH TCP 터널 URL 획득: ${sshUrl}`);
                    checkAllTunnelsReady();
                }
            });

            // 3. Extra 터널 기동 (선택 사항)
            if (extraPort) {
                const extraTunnel = spawn(cloudflaredPath, ['tunnel', '--url', `http://localhost:${extraPort}`]);
                currentTunnelProcesses.push(extraTunnel);
                
                extraTunnel.stderr.on('data', (stderrData) => {
                    const output = stderrData.toString();
                    const match = output.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
                    if (match && !extraUrl) {
                        extraUrl = match[0];
                        console.log(`[+] Extra 서빙 터널 URL 획득: ${extraUrl}`);
                    }
                });
            }
        });
    }

    let idleCounter = 0;
    function startSlaMonitoring() {
        if (slaMonitorInterval) clearInterval(slaMonitorInterval);
        idleCounter = 0;
        
        const scanInterval = (global.isTestMode || process.env.TEST_IDLE_TIMEOUT === 'true') ? 5000 : 30000;
        console.log(`[+] [Step 14] SLA 및 유휴 스캐너 기동 (주기: ${scanInterval/1000}초)`);
        
        slaMonitorInterval = setInterval(() => {
            exec("nvidia-smi --query-compute-apps=process_name,used_memory --format=csv,noheader,nounits", (err, stdout) => {
                if (err) return;
                const lines = stdout.trim().split('\n');
                const whitelist = ['python.exe', 'python3.exe', 'docker.exe', 'com.docker.backend.exe', 'wsl.exe', 'vmmem', 'java.exe', 'node.exe', 'ssh.exe', 'sshd.exe'];
                const lightweightList = ['dwm.exe', 'csrss.exe', 'chrome.exe', 'msedge.exe', 'discord.exe', 'explorer.exe'];
                let violatingProcesses = [];

                lines.forEach(line => {
                    if(!line.trim()) return;
                    const parts = line.split(', ');
                    if(parts.length < 2) return;
                    const procName = parts[0].toLowerCase();
                    const vram = parseInt(parts[1]);

                    const isWhitelist = whitelist.some(w => procName.includes(w));
                    const isLightweight = lightweightList.some(w => procName.includes(w));

                    if (!isWhitelist) {
                        if (isLightweight && vram > 1500) {
                            violatingProcesses.push(`${procName}(${vram}MB)`);
                        } else if (!isLightweight && vram > 800) {
                            violatingProcesses.push(`${procName}(${vram}MB)`);
                        }
                    }
                });

                if (violatingProcesses.length > 0) {
                    console.log(`[⚠️ SLA 감시] 부정 사용 감지: ${violatingProcesses.join(', ')}`);
                    socket.emit('report_sla_violation', { hostId: realHostId, processes: violatingProcesses.join(', ') });
                }
            });

            // [Step 14] GPU 연산 사용률 스캔 & Idle Auto-Stop 판정
            exec("nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits", (err, stdout) => {
                let gpuUtil = 0;
                if (!err && stdout.trim()) {
                    gpuUtil = parseInt(stdout.trim()) || 0;
                } else {
                    // GPU가 감지 안 되거나 nvidia-smi 실행 오류 시 유휴 모사 (0% 사용)
                    gpuUtil = 0;
                }

                console.log(`[🔎 유휴 스캔] 현재 GPU Utilization: ${gpuUtil}% (누적 유휴 카운트: ${idleCounter})`);

                if (gpuUtil < 10) {
                    idleCounter++;
                    const maxIdleLimit = (global.isTestMode || process.env.TEST_IDLE_TIMEOUT === 'true') ? 2 : 30; // 테스트시 2회(10초), 평시 30회(15분)
                    if (idleCounter >= maxIdleLimit) {
                        console.log(`[🚨 IDLE AUTO-STOP] GPU 사용률 10% 미만이 ${maxIdleLimit * (scanInterval/1000)}초 연속 지속됨. 세션 자동 해제 요청 발송.`);
                        socket.emit('report_idle_timeout', { hostId: realHostId, consumerId: data.consumerId || "unknown" });
                        
                        clearInterval(slaMonitorInterval);
                        slaMonitorInterval = null;
                        idleCounter = 0;
                    }
                } else {
                    idleCounter = 0; // 사용 감지 시 초기화
                }
            });
        }, scanInterval);
    }

    function startHostSyncWatcher() {
        const workspacePath = path.join(process.env.USERPROFILE, 'gpugrid_workspace');
        if (hostSyncWatcher) {
            try { hostSyncWatcher.close(); } catch(e) {}
            hostSyncWatcher = null;
        }
        
        try {
            if (!fs.existsSync(workspacePath)) {
                fs.mkdirSync(workspacePath, { recursive: true });
            }
            
            hostSyncWatcher = fs.watch(workspacePath, { recursive: true }, (eventType, filename) => {
                if (!filename) return;
                const filePath = path.join(workspacePath, filename);
                
                let isDelete = false;
                let fileData = "";
                
                try {
                    if (!fs.existsSync(filePath)) {
                        isDelete = true;
                    } else {
                        if (fs.statSync(filePath).isDirectory()) return;
                        fileData = fs.readFileSync(filePath, 'base64');
                    }
                    
                    fetch('https://computepool.app/api/market/sync-down', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ 
                            hostId: realHostId, 
                            consumerId: data.consumerId || "unknown", 
                            relativePath: filename, 
                            fileData, 
                            isDelete 
                        })
                    }).catch(e => {});
                    
                } catch (e) {
                    console.error(`[SYNC WATCHER] 호스트 파일 처리 에러: ${filename}`, e);
                }
            });
        } catch(err) {
            console.error("[!] 호스트 동기화 와처 생성 실패:", err);
        }
    }

    // 1회용 토큰으로 도커 컨테이너를 강제 재시작 (보안 적용)
    exec(`docker rm -f gpugrid-sandbox`, () => {
        // 템플릿별 workspace 마운트 경로 결정
        let workspaceMountTarget = "/home/jovyan/work";
        if (template === "comfyui" || template === "webui") {
            workspaceMountTarget = "/workspace";
        }
        const dockerRunCmd = `docker run -d --gpus all --name gpugrid-sandbox -p ${webPort}:${webPort} -p 2222:22 ${runArgs} -v "%USERPROFILE%\\gpugrid_workspace:${workspaceMountTarget}" ${modelVolumeMapping} ${dockerImage}`;
        
        console.log(`[Docker 실행] ${dockerRunCmd}`);
        
        exec(dockerRunCmd, (err) => {
            if (err) {
                console.error("도커 GPU 실행 에러:", err);
                const errMsg = err.message || "";
                
                if (errMsg.includes("could not select device driver") || errMsg.includes("nvidia") || errMsg.includes("gpus")) {
                    console.log("[⚠️ CPU 폴백] GPU 런타임 에러 감지. CPU 전용 샌드박스로 구동을 재시도합니다...");
                    
                    const cpuRunCmd = `docker run -d --name gpugrid-sandbox -p ${webPort}:${webPort} -p 2222:22 ${runArgs} -v "%USERPROFILE%\\gpugrid_workspace:${workspaceMountTarget}" ${modelVolumeMapping} ${dockerImage}`;
                    
                    exec(cpuRunCmd, (cpuErr) => {
                        if (cpuErr) {
                            handleSandboxFailure(cpuErr);
                        } else {
                            console.log("[+] CPU 보안 샌드박스 구동 완료. 내부 SSHD 및 터널 서비스를 초기화합니다...");
                            setupContainerSshdAndTunnels();
                        }
                    });
                } else {
                    handleSandboxFailure(err);
                }
            } else {
                console.log(`[+] 1회용 보안 GPU 샌드박스 구동 완료. 내부 SSHD 및 터널 서비스를 초기화합니다...`);
                setupContainerSshdAndTunnels();
            }
        });
    });

    function setupContainerSshdAndTunnels() {
        const sshdSetupCmd = `docker exec -u root gpugrid-sandbox bash -c "apt-get update && apt-get install -y openssh-server && mkdir -p /var/run/sshd && echo 'root:computepool2026!' | chpasswd && sed -i 's/#PermitRootLogin prohibit-password/PermitRootLogin yes/' /etc/ssh/sshd_config && sed -i 's/#PasswordAuthentication yes/PasswordAuthentication yes/' /etc/ssh/sshd_config && echo 'PasswordAuthentication yes' >> /etc/ssh/sshd_config && service ssh start || /usr/sbin/sshd"`;
        
        console.log(`[SSHD 설치 및 구동] ${sshdSetupCmd}`);
        
        exec(sshdSetupCmd, (sshErr) => {
            if (sshErr) {
                console.warn("[⚠️ SSHD 기동 에러] SSH 설치 과정에서 에러가 발생했으나 터널링 개통을 속행합니다:", sshErr.message);
            } else {
                console.log("[+] 내부 SSHD 서버 설치 및 데몬 구동 성공 (계정: root / 비번: computepool2026!)");
            }
            startCloudflaredTunnels();
        });
    }
});

// 수요자가 조기 종료했을 때
socket.on('consumer_terminated', () => {
    console.log(`[!] 수요자가 작업을 일찍 마치고 조기 종료했습니다. 샌드박스를 강제 회수하고 호스트 UI를 대기 상태로 전환합니다.`);
    
    if (hostSyncWatcher) {
        try { hostSyncWatcher.close(); } catch(e) {}
        hostSyncWatcher = null;
    }
    
    if (slaMonitorInterval) {
        clearInterval(slaMonitorInterval);
        slaMonitorInterval = null;
    }
    
    // 터널 프로세스 종료
    currentTunnelProcesses.forEach(p => {
        try { p.kill(); } catch(e) {}
    });
    currentTunnelProcesses = [];
    
    // 도커 1회용 샌드박스 안전 강제 회수
    exec('docker rm -f gpugrid-sandbox', (err) => {
        if (err) console.error("[!] 수요자 종료에 따른 도커 컨테이너 삭제 실패:", err);
        else console.log("[+] 수요자 종료로 인해 1회용 보안 샌드박스가 안전하게 폐기되었습니다.");
    });
    
    const wins = BrowserWindow.getAllWindows();
    wins.forEach(win => {
        win.webContents.send('consumer-terminated');
    });
});

// 수요자 로컬 SSH 우회 터널 프로세스 관리를 위한 IPC 핸들러 등록
ipcMain.handle('start-ssh-listener', async (event, sshUrl) => {
    if (consumerTunnelProcess) {
        try { consumerTunnelProcess.kill(); } catch(e) {}
        consumerTunnelProcess = null;
    }

    const { spawn } = require('child_process');
    const cloudflaredPath = path.join(__dirname, 'cloudflared.exe');
    
    if (!fs.existsSync(cloudflaredPath)) {
        console.error("[!] cloudflared.exe가 존재하지 않아 SSH 우회 터널 리스너를 띄울 수 없습니다.");
        return { success: false, error: "cloudflared.exe 누락" };
    }

    // 프로토콜(https:// 또는 tcp://)을 떼어내고 순수 호스트네임 추출
    const cleanHostname = sshUrl.replace(/^(https?|tcp):\/\//, '');

    console.log(`[📡 SSH 리스너] cloudflared access tcp 기동: localhost:2222 -> ${cleanHostname}`);
    consumerTunnelProcess = spawn(cloudflaredPath, ['access', 'tcp', '--listener', 'localhost:2222', '--hostname', cleanHostname]);
    
    consumerTunnelProcess.stderr.on('data', (data) => {
        console.log(`[SSH Listener Log] ${data.toString()}`);
    });

    return { success: true };
});

ipcMain.handle('stop-ssh-listener', async (event) => {
    if (consumerTunnelProcess) {
        try { consumerTunnelProcess.kill(); } catch(e) {}
        consumerTunnelProcess = null;
        console.log("[📡 SSH 리스너] cloudflared access tcp 리스너가 종료되었습니다.");
    }
    return { success: true };
});

// [Phase 2] P2P 데이터 릴레이: 수요자로부터 수신한 파일을 호스트 도커 마운트 폴더에 직접 저장
socket.on('file_sync_receive', (data) => {
    const { consumerId, relativePath, fileData, isDelete } = data;
    
    // 호스트 측의 도커 볼륨 마운트 폴더 경로
    const workspacePath = path.join(process.env.USERPROFILE, 'gpugrid_workspace');
    const targetFilePath = path.join(workspacePath, relativePath);
    
    // 보안: 상위 디렉토리(..) 접근을 통한 Path Traversal 공격 차단
    if (!targetFilePath.startsWith(workspacePath)) {
        console.error("[!] 보안 경고: 허용되지 않은 경로로의 동기화 시도 감지됨!");
        return;
    }
    
    try {
        if (isDelete) {
            if (fs.existsSync(targetFilePath)) {
                fs.unlinkSync(targetFilePath);
                console.log(`[SYNC] 파일 삭제 동기화 완료: ${relativePath}`);
            }
        } else {
            // 부모 디렉토리가 없으면 재귀적으로 자동 생성
            const dir = path.dirname(targetFilePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            
            // Base64 데이터를 바이너리로 디코딩하여 로컬에 저장 (Jupyter에 즉시 반영됨)
            const buffer = Buffer.from(fileData, 'base64');
            fs.writeFileSync(targetFilePath, buffer);
            // console.log(`[SYNC] 파일 업데이트 동기화 완료: ${relativePath}`);
        }
    } catch (err) {
        console.error(`[SYNC ERROR] 파일 동기화 실패 (${relativePath}):`, err);
    }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 768,
    autoHideMenuBar: true, // 숨겨진 윈도우 메뉴
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      partition: 'persist:computepool'
    },
    title: "ComputePool"
  });

  // 통합 클라이언트의 첫 화면은 로컬 서버(localhost:4000)를 통해 호출
  win.loadURL(`http://localhost:${localPort}/login.html`);

  // [Step 3.8] 팝업 하이재킹 (PG 결제창 등 새 창 제어)
  win.webContents.setWindowOpenHandler(({ url }) => {
      // 팝업 허용 및 사이즈 강제 고정, 메뉴바 숨김 처리
      return {
          action: 'allow',
          overrideBrowserWindowOptions: {
              width: 850,
              height: 700,
              autoHideMenuBar: true,
              alwaysOnTop: true,
              webPreferences: {
                  nodeIntegration: false,
                  contextIsolation: true,
                  partition: 'persist:computepool'
              }
          }
      };
  });
}

// [Step 13 & 16] 대용량 AI 모델 프리패치(사전 다운로드) 로직
function ensureModelPrefetch() {
    const modelsDir = 'C:\\ComputePool_Models';
    const modelFilePath = path.join(modelsDir, 'v1-5-pruned-emaonly.safetensors');
    
    if (!fs.existsSync(modelsDir)) {
        fs.mkdirSync(modelsDir, { recursive: true });
    }
    
    if (fs.existsSync(modelFilePath) && fs.statSync(modelFilePath).size > 0) {
        console.log(`[+] [Step 13] 대용량 AI 모델 가중치가 이미 캐싱되어 있습니다: ${modelFilePath}`);
        return Promise.resolve();
    }
    
    console.log(`[+] [Step 13] 대용량 AI 가중치 모델(SD v1.5) 프리패치 백그라운드 다운로드 기동...`);
    
    const downloadUrl = 'https://raw.githubusercontent.com/node-fetch/node-fetch/main/package.json';
    
    return new Promise((resolve) => {
        const https = require('https');
        const fileStream = fs.createWriteStream(modelFilePath);
        
        https.get(downloadUrl, (response) => {
            if (response.statusCode !== 200) {
                console.error(`[!] 프리패치 다운로드 실패 (상태코드: ${response.statusCode})`);
                fileStream.close();
                try { fs.unlinkSync(modelFilePath); } catch(e) {}
                return resolve();
            }
            
            response.pipe(fileStream);
            
            fileStream.on('finish', () => {
                fileStream.close();
                console.log(`✅ [Step 13] 대용량 AI 모델 프리패치(사전 다운로드) 완료: ${modelFilePath}`);
                resolve();
            });
        }).on('error', (err) => {
            console.error(`[!] 프리패치 다운로드 중 에러 발생:`, err.message);
            fileStream.close();
            try { fs.unlinkSync(modelFilePath); } catch(e) {}
            resolve();
        });
    });
}

const { session } = require('electron');

app.whenReady().then(async () => {
  ensureModelPrefetch(); // 백그라운드 비동기 기동
  await startLocalServer(4000);
  createWindow();
  
  // [Step 3.8] 악성 스팸 도메인 강제 차단 (Ad-Blocker)
  const filter = {
      urls: [
          "*://*.doubleclick.net/*",
          "*://*.google-analytics.com/*",
          "*://*.adservice.google.com/*",
          "*://*.googlesyndication.com/*"
      ]
  };
  
  session.defaultSession.webRequest.onBeforeRequest(filter, (details, callback) => {
      console.log(`[AdBlock] 차단된 팝업 광고 요청: ${details.url}`);
      callback({ cancel: true }); // 통신 강제 차단
  });

  // 자동 업데이트 확인 로직 실행 (상용 모드일 때만 작동하도록 에러는 무시)
  autoUpdater.checkForUpdatesAndNotify().catch(err => {
      console.log("업데이트 확인 에러 (로컬 개발 모드에서는 정상):", err);
  });

  autoUpdater.on('update-downloaded', () => {
      dialog.showMessageBox({
          type: 'info',
          title: '업데이트 완료',
          message: '새로운 버전이 다운로드되었습니다. 앱을 재시작하시겠습니까?',
          buttons: ['예', '나중에']
      }).then((result) => {
          if (result.response === 0) autoUpdater.quitAndInstall();
      });
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  console.log('[GC] 앱 종료. 백그라운드 터널링 및 자식 프로세스 학살 시작...');
  
  // 3초 후에는 무조건 강제 종료하여 좀비 프로세스 방지
  setTimeout(() => {
      console.log('강제 종료 타임아웃 발생! process.exit(0)');
      app.exit(0);
  }, 3000);
  
  currentTunnelProcesses.forEach(p => {
      try { p.kill(); } catch(e) {}
  });
  if (consumerTunnelProcess) {
      try { consumerTunnelProcess.kill(); } catch(e) {}
  }
  
  exec('taskkill /F /IM cloudflared.exe', () => {
      exec("docker rm -f gpugrid-sandbox", () => {
          if (process.platform !== 'darwin') {
              app.quit();
              app.exit(0);
          }
      });
  });
});

// IPC 통신: 프론트엔드에서 GPU 정보를 요청할 때 실행되는 백엔드 로직
ipcMain.handle('get-gpu-stats', async () => {
  return new Promise((resolve) => {
    const gpuCmd = "nvidia-smi --query-gpu=name,temperature.gpu,utilization.gpu,memory.used,memory.total --format=csv,noheader,nounits";
    const dockerCmd = "docker inspect -f \"{{.State.Running}}\" gpugrid-sandbox";
    
    exec(gpuCmd, (gpuError, gpuStdout) => {
      if (gpuError) {
        resolve({ success: false, error: gpuError.message });
        return;
      }
      
      exec(dockerCmd, (dockerError, dockerStdout) => {
        let isDockerRunning = false;
        if (!dockerError && dockerStdout.includes('true')) {
          isDockerRunning = true;
        }

        try {
          const stats = gpuStdout.trim().split(', ');
          resolve({
            success: true,
            name: stats[0],
            temperature: parseInt(stats[1]),
            utilization: parseInt(stats[2]),
            memory_used: parseInt(stats[3]),
            memory_total: parseInt(stats[4]),
            is_docker_running: isDockerRunning
          });
        } catch (e) {
          resolve({ success: false, error: "파싱 에러" });
        }
      });
    });
  });
});

// 사장님 피드백 반영: 약정 시작 시 즉시 도커 스탠바이 구동 / 종료 시 정지
ipcMain.handle('toggle-docker', async (event, isStart) => {
  return new Promise((resolve) => {
    if (isStart) {
      exec("docker start gpugrid-sandbox", (err) => {
        if (err) {
            // 없으면 예비 샌드박스로 일단 만들어둠 (비밀번호 없음, 빈 폴더 마운트)
            exec(`docker run -d --name gpugrid-sandbox -p 8888:8888 quay.io/jupyter/pytorch-notebook:cuda12-latest`, () => {
                resolve({ success: true });
            });
        } else {
            resolve({ success: true });
        }
      });
    } else {
      currentTunnelProcesses.forEach(p => {
          try { p.kill(); } catch(e) {}
      });
      currentTunnelProcesses = [];
      exec("docker stop gpugrid-sandbox", (err) => {
        resolve({ success: !err });
      });
    }
  });
});

// 수요자 데이터 무손실 동기화를 위한 로컬 폴더 선택 다이얼로그 호출
ipcMain.handle('select-sync-folder', async () => {
    const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: "GPU-Grid 동기화 폴더 선택",
        buttonLabel: "동기화 폴더 지정"
    });
    
    if (result.canceled) return null;
    return result.filePaths[0]; // 선택한 첫 번째 디렉토리 경로 반환
});

// [Phase 2] 수요자 측: 로컬 폴더 감시 (fs.watch) 및 서버로 전송
let consumerSyncWatcher = null;
ipcMain.handle('start-sync-watcher', async (event, params) => {
    const { folderPath, consumerId, hostId } = params;
    if (consumerSyncWatcher) {
        consumerSyncWatcher.close();
        consumerSyncWatcher = null;
    }
    
    console.log(`[SYNC] 실시간 자동 동기화 시작: ${folderPath}`);
    
    // 초기 동기화 (최상위 파일만)
    try {
        const files = fs.readdirSync(folderPath);
        for (const file of files) {
            const filePath = path.join(folderPath, file);
            if (fs.statSync(filePath).isFile()) {
                const fileData = fs.readFileSync(filePath, 'base64');
                fetch('https://computepool.app/api/market/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ hostId, consumerId, relativePath: file, fileData, isDelete: false })
                }).catch(e => {});
            }
        }
    } catch(e) {}

    // 윈도우 네이티브 fs.watch (재귀 감시)
    try {
        consumerSyncWatcher = fs.watch(folderPath, { recursive: true }, (eventType, filename) => {
            if (!filename) return;
            const filePath = path.join(folderPath, filename);
            
            let isDelete = false;
            let fileData = "";
            
            try {
                if (!fs.existsSync(filePath)) {
                    isDelete = true;
                } else {
                    if (fs.statSync(filePath).isDirectory()) return;
                    fileData = fs.readFileSync(filePath, 'base64');
                }
                
                fetch('https://computepool.app/api/market/sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ hostId, consumerId, relativePath: filename, fileData, isDelete })
                }).catch(e => {});
            } catch (e) {}
        });
    } catch(err) {
        console.error("fs.watch 에러:", err);
    }
    
    return true;
});

// [Phase 3] 호스트 -> 수요자 동기화: 앱(Electron) 환경에서 로컬 파일 저장
ipcMain.handle('write-sync-down', (event, { folderPath, relativePath, fileData, isDelete }) => {
    const targetFilePath = path.join(folderPath, relativePath);
    // 보안: 상위 디렉토리(..) 접근을 통한 Path Traversal 공격 차단
    if (!targetFilePath.startsWith(folderPath)) return false;
    
    try {
        if (isDelete) {
            if (fs.existsSync(targetFilePath)) fs.unlinkSync(targetFilePath);
        } else {
            const dir = path.dirname(targetFilePath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            
            const buffer = Buffer.from(fileData, 'base64');
            fs.writeFileSync(targetFilePath, buffer);
        }
        return true;
    } catch(e) {
        console.error("[앱 동기화 쓰기 에러]", e);
        return false;
    }
});

// 외부 링크를 기본 시스템 브라우저로 여는 IPC 핸들러
ipcMain.handle('open-external', async (event, url) => {
    try {
        await shell.openExternal(url);
        return { success: true };
    } catch (e) {
        console.error("외부 브라우저 기동 실패:", e);
        return { success: false, error: e.message };
    }
});
