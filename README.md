# 🌐 ComputePool 개발 & 배포 마스터플랜 (Step 11~17 로드맵)

ComputePool(구 GPU-Grid)은 전 세계의 남는 GPU 자원을 공유하고 필요한 사람이 실시간으로 임대하여 사용할 수 있는 혁신적인 글로벌 P2P 컴퓨팅 리소스 마켓플레이스입니다.

본 문서는 플랫폼의 무결성 및 하드웨어 방어벽(Step 8)이 성공적으로 구축된 현재 시점 이후, **미구현된 7개 핵심 기획 항목(Step 11 ~ 17)을 기존 레거시 소스코드와 유기적으로 결합하여 가장 빠르고 안전하게 개발 및 배포하기 위한 아키텍처적 연동 계획과 마스터플랜**을 제시합니다.

---

## 🗺️ 1. 시스템 전체 개념도 & 아키텍처

ComputePool의 전체 서비스 흐름과 향후 고도화될 7대 기능(Step 11~17)이 위치할 시스템 아키텍처입니다.

```mermaid
flowchart TD
    subgraph Consumer["수요자 (Consumer Client)"]
        CA["Client_App (Electron / HTML5 / CSS)"]
    end

    subgraph Server["중앙 통제 서버 (Vultr VPS / MongoDB)"]
        CS["server_mongo.js (Express & Socket.io)"]
        DB[("MongoDB (User, Log)")]
    end

    subgraph Host["호스트 (Host Provider)"]
        HA["Client_App (Electron)"]
        DK["Docker Container (Jupyter / ComfyUI / WebUI / SSH)"]
        CFT["Cloudflared (Multi-Port Tunnel)"]
    end

    subgraph ThirdParty["외부 서비스 (Third-Party Cloud)"]
        FB["Firebase Auth"]
        PO["PortOne (이니시스 / PayPal / Stripe)"]
        S3["Cloudflare R2 / AWS S3 (클라우드 볼륨)"]
    end

    CA -->|1. 로그인인증| FB
    CA -->|2. 포인트 충전| PO
    PO -->|3. 결제완료 통보| CS
    CS <-->|4. 데이터 갱신| DB
    
    HA <-->|5. 하드웨어 스캔 & 소켓 등록| CS
    CA <-->|6. 대여 요청 & 세션시작| CS
    
    CS -->|7. 샌드박스 가동 명령| HA
    HA -->|8. 볼륨 마운트| S3
    HA -->|9. 도커 기동 & 터널링 개통| CFT
    
    CA <-->|10. 다중포트 터널 다이렉트 접속| CFT
    CFT <--> DK
```

---

## 🧩 2. 미구현 7대 항목의 심층 기술 분석 & 아키텍처 연동

미구현된 7개 기능은 독립된 파편이 아닌, **가상화(Virtualization), 네트워크(Network), 스토리지(Storage), 비즈니스 정책(Business Rule)** 레이어에 따라 조밀하게 연계되어 있습니다.

```mermaid
flowchart LR
    subgraph Phase1["Phase 1: 가상화 및 다중 터널 개척 (인프라 레이어)"]
        P1_1["Step 11: 템플릿 환경 선택 (Jupyter/ComfyUI/WebUI)"]
        P1_2["Step 15: 다중 포트 터널링 (Gradio/FastAPI 서빙)"]
        P1_3["Step 12: VS Code SSH 지원 (sshd 및 포트 22 개방)"]
    end

    subgraph Phase2["Phase 2: 초고속 데이터 스토리지 고도화 (스토리지 레이어)"]
        P2_1["Step 16: 영구 보존 클라우드 볼륨 (S3/R2 rclone 마운트)"]
        P2_2["Step 13: 대용량 AI 모델 프리패치 (읽기전용 캐싱)"]
    end

    subgraph Phase3["Phase 3: 지갑 세이프가드 및 글로벌화 (서비스 레이어)"]
        P3_1["Step 14: Idle Auto-Stop (GPU 실시간감시 및 자동환불)"]
        P3_2["Step 17: 글로벌 서비스 확장 (PayPal/Stripe/i18n 다국어)"]
    end

    Phase1 --> Phase2
    Phase2 --> Phase3
```

### 📡 2.1. 인프라 레이어 (Step 11, 12, 15)
* **Step 11 (멀티 템플릿)**: 수요자가 선택한 템플릿별로 호스트 도커 컨테이너를 동적으로 기동하는 기술입니다.
* **Step 15 (다중 포트 터널링)**: 도커 컨테이너 내부에서 기동된 다양한 웹 포트(8888, 8188, 7860, 8000 등)를 외부로 노출합니다.
* **Step 12 (VS Code SSH)**: 도커 내부 SSH 데몬(22) 개방 및 Cloudflared TCP 터널링을 통해 로컬 VS Code 접속 경로를 제공합니다.
* **🔗 연관성 분석**: 
  * 템플릿이 다양해지면(Step 11), 개방 및 매핑되어야 할 포트가 늘어나므로 다중 포트 터널링(Step 15)이 즉시 연쇄 작용해야 합니다.
  * 개발자 중심의 VS Code SSH 지원(Step 12) 역시 TCP 22 포트에 대한 추가 터널링이 기반이 되므로, **이 3개 기능은 하나의 '컨테이너-네트워크 팩토리' 모듈로 통합 설계**되어야 합니다.

### 💾 2.2. 스토리지 레이어 (Step 13, 16)
* **Step 16 (영구 S3 볼륨 마운트)**: P2P 웹소켓 동기화의 대역폭 한계를 깨기 위해 AWS S3/Cloudflare R2를 호스트 도커 안에 바로 마운트합니다.
* **Step 13 (초대용량 AI 모델 캐싱)**: 호스트의 로컬 디스크에 사전 다운로드된 가중치(10G~50GB)를 읽기 전용 볼륨으로 결합하여 0초 만에 로드합니다.
* **🔗 연관성 분석**:
  * S3 네트워크 볼륨 마운트 기술(Step 16)이 완비되어 있어야, 모델 파일이나 대용량 데이터셋을 네트워크 레이턴시 병목 없이 컨테이너 내부(`/workspace/models`)로 고속 주입(Step 13)하는 결합 볼륨 설계가 가능해집니다.

### 💳 2.3. 서비스/정책 레이어 (Step 14, 17)
* **Step 14 (Idle Auto-Stop)**: 유휴 시간(Utilization 10% 미만) 감지 시 자동으로 약정을 해지하고 실시간 정산 및 환불을 처리합니다.
* **Step 17 (글로벌 서비스 진출)**: PayPal/Stripe 다중화, 다국어(i18n), 국가 핑 기반 매칭을 최적화합니다.
* **🔗 연관성 분석**:
  * 지갑 보호 환불 자동화 로직(Step 14)이 백엔드 수준에서 견고하게 자리 잡아야, 달러화(USD) 기반의 글로벌 결제/환불(Step 17) 처리 시 정산의 왜곡이나 오차가 발생하지 않습니다.

---

## 🚀 3. 3단계 순차적 개발 & 배포 마스터플랜

가장 기초적이고 파급력이 높은 인프라 인근 레이어부터 시작해 스토리지, 글로벌 비즈니스 로직으로 확장해 나가는 **Bottom-Up 상향식 개발 단계**를 제안합니다.

### 🛠️ Phase 1: 가상화 및 다중 터널 개척 (개발 기간: 5~7일)
> **목표**: Jupyter, ComfyUI, WebUI, VS Code SSH 등 모든 가상 컨테이너 환경의 다중 개통 인프라 완성.

* **세부 태스크**:
  * **호스트 앱 (`main.js`)**: 템플릿 환경 선택 수신부 구현 및 Docker Run 기동 분기 구문 개발.
  * **커스텀 도커 이미지**: PyTorch 환경에 `openssh-server` 데몬 및 SSH Key 주입 구문이 결합된 공식 ComputePool 통합 이미지 배포.
  * **Cloudflared 다중 터널링**: Jupyter(8888), ComfyUI(8188), SSH(22) 등을 동적으로 감지하여 단일 `cloudflared` 인스턴스 혹은 다중 백그라운드 프로세스로 Multi-Route 터널 주소를 획득하는 핸들러 탑재.
  * **수요자 마켓 UI**: 템플릿 선택 드롭다운 UI 제공 및 대여 성공 시 Jupyter/VS Code/ComfyUI 각 모드에 최적화된 원클릭 입장 링크 활성화.
* **배포 & 검증**:
  * 로컬 환경에서 3종 도커 샌드박스를 순차 실행하여 Cloudflared 임시 도메인(`trycloudflare.com`)으로 외부 접속 핑 및 패킷 전송 무결성 테스트.

### 📦 Phase 2: 초고속 데이터 스토리지 고도화 (개발 기간: 4~5일)
> **목표**: 기가바이트급 데이터셋 및 AI 모델의 Cold Start 대기 시간을 0초로 단축.

* **세부 태스크**:
  * **클라우드 스토리지 구성**: Cloudflare R2 버킷을 세팅하고, 유저별 `user_uid` 기반 전용 데이터 디렉터리 구조 설계.
  * **Rclone / S3FS 자동화**: 호스트 앱(`main.js`)에 Docker 실행 전 `rclone mount` 혹은 Docker 볼륨 드라이브 플러그인을 활용한 네트워크 직마운트 스크립트 작성.
  * **모델 캐시 다운로더**: 호스트 `Client_App` 내에 백그라운드 다운로드 매니저 구축. HuggingFace 등에서 SDXL, Llama 3 가중치를 백그라운드로 안전하게 다운로드하여 특정 로컬 폴더에 적재.
  * **Read-Only 마운트 바인딩**: 렌탈 즉시 모델 폴더(`-v C:\ComputePool_Models:/workspace/models:ro`)를 컨테이너 내부로 조인트 마운트.
* **배포 & 검증**:
  * 30GB 이상의 대용량 SDXL 모델이 탑재된 가상 마운트 기동 검증. 기동과 동시에 ComfyUI에서 1초 만에 모델을 읽어 렌더링을 시작하는지 확인.

### 🛡️ Phase 3: 지갑 세이프가드 및 글로벌화 (개발 기간: 4~5일)
> **목표**: 비즈니스 안정성을 확보하고, 글로벌 해외 수요자들이 안심하고 달러 결제 및 저지연 GPU를 임대하도록 지원.

* **세부 태스크**:
  * **Idle Auto-Stop 스케줄러**: 호스트 `main.js`의 `slaMonitorInterval`을 고도화하여 실시간 `nvidia-smi` GPU 사용률이 15분간 10% 미만 누적 시 서버로 `report_idle_timeout` 자동 송출.
  * **실시간 부분 환불**: 서버 `server_mongo.js`에서 유휴 강제 종료 시점의 사용 시간만큼만 일할 계산하여 잔여 G-Point를 수요자 장부에 즉시 롤백.
  * **글로벌 결제 확장**: PortOne 해외 통화(Stripe, PayPal) 연동. USD 단위 환율 계산 및 영수증 실시간 S2S 검증 모듈 추가.
  * **다국어 i18n & 위치 핑**: `login.html`, `consumer_market.html`에 언어팩 로더 구현. 호스트 IP의 국가 코드를 파악하여 마켓 목록에 국기 이모지(🇰🇷, 🇺🇸) 및 핑(Ping) 순서 최적화 필터 적용.
* **배포 & 검증**:
  * GPU 유휴 대기 강제 중단 시 실시간 Mongoose 트랜잭션 롤백 무결성 테스트. 해외용 가상 결제 승인 및 환율 변동 정산 로그 정합성 검증.

---

## 💻 4. 기존 소스코드 기반 파일별 세부 수정 가이드

개발 시 수정 및 확장이 필요한 파일들의 세부 구조적 설계 포인트입니다.

### 1️⃣ 중앙 서버: `Central_Server/server_mongo.js`
* **Step 11 (템플릿)**: `/api/market/rent` 요청 페이로드에 `template` 필드를 수용하고, 이를 호스트 소켓의 `start_rental_session` 이벤트로 안전하게 바이패스 전달.
* **Step 14 (자동 종료)**: `socket.on('report_idle_timeout')` 이벤트 리스너를 신설하여, 조기 종료(`early_terminate`) 흐름을 자동으로 유도하고 미사용 포인트 실시간 트랜잭션 환불 처리.
* **Step 17 (글로벌 결제)**: `/api/payments/verify` 결제 검증 API에 해외 결제 시 달러(USD)에 대응되는 통화 변환 및 포트원 S2S 영수증 해외 결제 플래그 조건 검사 추가.

### 2️⃣ 호스트 백엔드: `Client_App/main.js`
* **Step 11 & 12 & 15 (컨테이너/포트)**:
  * `socket.on('start_rental_session')` 내 Docker Run 생성 로직을 템플릿 스위치(`template === 'comfyui'`, `template === 'webui'`) 분기로 확장.
  * `cloudflared.exe` 실행 시 포트를 8888에서 템플릿별 포트로 동적 바인딩 처리. SSH의 경우 `--url tcp://localhost:22` 형태로 백그라운드 구동 스폰.
* **Step 13 & 16 (스토리지/모델)**:
  * Docker 실행 파라미터 배열에 `-v %USERPROFILE%\gpugrid_workspace:/home/jovyan/work` 외에 `C:\ComputePool_Models:/workspace/models:ro` 및 S3 마운트 경로 추가 주입.
* **Step 14 (Idle 감시)**:
  * `slaMonitorInterval` 내부 감시 주기에 `nvidia-smi --query-gpu=utilization.gpu ...` 체크 추가. 유휴 누적 횟수 만족 시 `socket.emit('report_idle_timeout')` 실행.

### 3️⃣ 수요자 프론트엔드: `Client_App/consumer_logic.js` & `consumer_market.html`
* **Step 11 (템플릿)**: 렌탈 모달 내에 드롭다운 메뉴 추가 및 선택값 `/api/market/rent` AJAX 전송부 연계.
* **Step 17 (결제 및 다국어)**:
  * 결제창에 `PayPal` 및 `Stripe` 라디오 버튼 추가.
  * 우측 상단 언어 선택 스위치 기동 시, 미리 저장된 로케일 객체(`i18n_dictionary`)의 값을 기반으로 화면 내 텍스트 컴포넌트의 `innerText`를 새로고침 없이 교체하는 `setLanguage(lang)` 함수 탑재.

---

## 🛡️ 5. 리스크 완화 & 시스템 복원력 방안

성공적인 빌드 및 무중단 배포를 위해 반드시 확보해야 할 기술적 안전장치입니다.

1. **Cloudflare Tunnel 계정 제한 및 일시 차단 리스크**
   * *해결책*: 임시 터널(`trycloudflare.com`)은 급격한 세션 재생성 시 IP 임시 밴이 발생할 수 있습니다. 상용 서비스 배포 시 Cloudflare Zero Trust 계정을 발급받아 전용 Named Tunnel 및 SSL 인증서를 고정하여 무결성을 확보합니다.
2. **네트워크 드라이브 마운트 불안정 및 유실 리스크**
   * *해결책*: S3/R2 네트워크 마운트 불안정으로 인한 I/O 프리징을 방지하기 위해 컨테이너 내부 `rclone` 마운트 옵션에 캐시 폴더 및 `--vfs-cache-mode writes` 플래그를 설정하여 네트워크 끊김 시 로컬 가상 스토리지 폴더로 부드럽게 폴백(Fallback)하도록 제어합니다.
3. **GPU UUID 및 시스템 고유식별 오작동**
   * *해결책*: 호스트 컴퓨터에 NVIDIA 드라이버가 없거나 비정상일 경우 `nvidia-smi` 에러가 발생합니다. 이 경우 가짜 스푸핑으로 처리해 밴하는 것이 아니라, CPU 전용 안전 샌드박스로 완만하게 전환(CPU Fallback)되도록 클라이언트 안전 예외 처리 코드를 강화합니다.

---

## 📦 6. 빌드 및 배포 가이드

### 🏢 6.1. 백엔드 (Vultr VPS / Linux) - Zero-Downtime 무중단 배포
중앙 서버가 서비스 중단 없이 안전하게 배포될 수 있도록 **PM2 클러스터 모드**와 **Graceful Shutdown (Ready 시그널링 & SIGINT 정산 차단)** 구조를 연동하여 기동합니다.

#### 1️⃣ PM2 배포 환경 설정 (`Central_Server/ecosystem.config.js`)
서버 루트 디렉터리에 신설된 `ecosystem.config.js` 파일은 무중단 배포를 지원하기 위해 다음과 같은 클러스터 및 생명주기 옵션을 지니고 있습니다.

```javascript
module.exports = {
  apps: [
    {
      name: 'computepool-server',
      script: './server_mongo.js',
      instances: 'max',             // CPU 멀티 코어를 모두 활용하는 클러스터 스폰
      exec_mode: 'cluster',         // 실시간 중단 없는 무중단 릴로드 모드 활성화
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      listen_timeout: 5000,         // 새 인스턴스의 준비(ready)를 최대 5초 대기
      kill_timeout: 3000,           // SIGINT 전송 후 프로세스 강제 종료 전까지의 유예 3초
      wait_ready: true,             // process.send('ready') 수신 시점까지 구버전 트래픽 유지
      max_memory_restart: '1G'
    }
  ]
};
```

#### 2️⃣ 백엔드 무중단 릴로드 절차
새로운 기능 추가 또는 핫픽스 코드가 반영되었을 때, 트래픽 유실 없이 안전하게 롤링 배포를 마칩니다.

```bash
# 1. 서버 접속 및 최신 소스 반영
cd /home/computepool/Central_Server
git pull origin main

# 2. 의존성 패키지 설치
npm install --production

# 3. 최초 실행 시 (PM2 설정 활성화)
pm2 start ecosystem.config.js

# 4. 소스코드 수정본 반영 시 무중단 리로드 수행 (Zero-Downtime)
pm2 reload computepool-server --update-env
```

#### 3️⃣ Zero-Downtime 릴로드 동작 원리 (Graceful Shutdown)
* **신규 인스턴스 예비 기동**: PM2가 새 코드로 클러스터 인스턴스를 하나씩 순차적으로 띄웁니다.
* **Ready 시그널 연동**: `server_mongo.js` 내에서 HTTP 서버와 Socket.IO 서버가 완벽하게 포트 바인딩 및 데이터베이스 커넥션을 마친 시점에 `process.send('ready')`를 호출합니다. PM2는 이 신호를 받아야 비로소 구버전 인스턴스의 라우팅을 차단하고 신버전으로 라우팅을 이관합니다.
* **SIGINT 안전 퇴출**: 구버전 인스턴스는 PM2로부터 `SIGINT` 신호를 받습니다. 3초(`kill_timeout`) 동안 `server.close()`가 발동하여 동작 중인 기존 소켓/HTTP 연결을 마저 안전하게 수합하여 닫고, Mongoose 디비 커넥션을 `connection.close()`로 완전 정산한 뒤 프로세스를 정상 소멸시킵니다.

---

### 💻 6.2. 클라이언트 (Electron / Windows 빌드)
호스트와 수요자용 통합 Windows 무설치 설치본(`.exe`) 패키징 명령어입니다.

```powershell
# 1. 클라이언트 디렉터리로 이동
cd C:\computepool\Client_App

# 2. 의존성 완전 빌드
npm install

# 3. NSIS 패키징 수행 (7-Zip symlink 에러 우회를 위해 관리자 권한 파워셸 권장)
npm run build:win
```

*빌드 산출물은 `Client_App/dist/ComputePool-Setup.exe` 경로에 성공적으로 자동 생성됩니다.*

---
> **ComputePool Masterplan & Architecture Specification**  
> *Antigravity AI Assistant 설계 및 검증 완료 (2026)*
