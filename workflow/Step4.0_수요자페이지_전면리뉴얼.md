# Step 4.0: 수요자용 마켓플레이스 전면 리뉴얼 및 실시간 기종 그룹화 (Aggregation)

## 개요
GPU-Grid 브랜드를 완전 배제하고, ComputePool만의 프리미엄 독자 마켓플레이스 UI를 다크 모드와 글래스모피즘이 적용된 고도화된 스펙으로 연동 완료하였습니다.
가용 호스트의 실시간 소켓 업데이트(`active_hosts_update`) 누락 버그를 원천적으로 해결하고, 다중 호스트 가동 시 기종별로 병합(Aggregation)하여 표시함으로써 프리미엄하고 정돈된 대시보드를 유지하도록 구현했습니다.

---

## 주요 작업 및 연동 아키텍처

### 1. 실시간 가용 호스트 방송망 연동 (`server_mongo.js`)
- **수요자 전용 룸 분할**: `register_consumer` 이벤트를 신설하여 마켓에 들어온 수요자 소켓들을 별도의 `'consumers'` 소켓 룸으로 관리 및 통합합니다.
- **실시간 트리거 소켓 방송**: 
  - 호스트 접속/공유 시작 (`register_host` 성공 콜백)
  - 렌탈 매칭 및 세션 가동 시작 (`/api/market/rent` 호출로 상태가 `starting` 등으로 바뀔 때)
  - 호스트 통신 끊김 또는 공유 강제 종료 (`disconnect`, `stop_sharing` 발생 시)
  - 렌탈 세션의 조기 종료 및 호스트 대기 상태 복귀 (`/api/market/early_terminate` 호출 시)
  - 관리자 강제 접속 차단 (`admin/action/kick` 호출 시)
  - 위의 모든 상태 변화 시점에서 자동으로 `broadcastActiveHosts()`가 호출되어 `'consumers'` 룸에 있는 모든 활성 수요자에게 최신의 `available` 호스트 목록(`active_hosts_update`)을 실시간 송출합니다.

### 2. 기종별 그룹화 및 배지 표시 (`consumer_logic.js`)
- **GPU 기종별 압축 알고리즘**:
  - 소켓이나 REST API로 전달받은 가용 호스트 배열 중 중복되는 `gpuName`을 식별하여 대표 카드 1개로 응축(Aggregation)합니다.
  - 각 기종의 가용한 호스트 수(`count`)를 백그라운드 계산하여 카드 헤더 우측 상단에 `[대기중: N대]` 형태로 동적 배지 렌더링을 처리합니다.
- **매칭 단가 및 대상 타겟팅**:
  - 그룹화된 카드에서 "렌탈 시작" 클릭 시, `/api/market/rent` API에 `requiredGpu: gpu.gpuName`을 파라미터로 명시적으로 전송합니다.
  - 중앙 서버는 단순히 첫 번째 available 호스트를 잡는 것이 아니라, 전송된 `requiredGpu` 기종명과 일치(혹은 포함)하는 대기 호스트만 매칭하여 렌탈 충돌을 방지합니다.

### 3. 실시간 G-Point 동기화 및 결제 검증 S2S 연동
- **구글 로그인 세션 프로필 스캔**:
  - 기존 하드코딩된 dummy `currentUser` 정보를 영구 폐기하고, `localStorage.getItem('gpuGridUser')`에 저장된 Firebase 구글 로그인 프로필의 `uid`를 로드합니다.
  - `DOMContentLoaded` 시 즉시 `/api/user/profile/${uid}` API를 호출하여 데이터베이스의 실보유 G-Point 장부를 네비게이션 지갑 표시창(`gpoint-balance`)에 실시간 바인딩합니다.
- **아임포트/포트원 실시간 검증**:
  - 충전 모달에서 KG이니시스, 카카오페이, 토스페이 등을 통한 실 충전 결제가 이루어지면 포트원으로부터 발급받은 고유 거래 번호(`imp_uid`)를 가지고 서버 `/api/payments/verify` 백엔드 검증을 거친 후, 장부 금액을 안전하게 가산 및 동기화합니다.

### 4. 실시간 렌탈 트랜잭션 및 폴링(Polling) 프로세스
- **포인트 차감 및 Docker 가동 신호**:
  - 사용자가 특정 GPU의 "렌탈 시작"을 클릭하면 서버 `/api/market/rent`가 호출되어 1시간 사용 분량에 상응하는 G-Point가 차감되고, 호스트측 Electron에 Docker 샌드박스 및 Cloudflare Tunnel 1회성 터널 기동 명령(`start_rental_session`)을 하달합니다.
- **연결 터널 백그라운드 폴링**:
  - 매칭 성공 시 즉시 수요자 페이지는 3초 주기의 폴링 스케줄러를 구동하여 `/api/market/status/${hostId}`를 조회합니다.
  - 호스트가 샌드박스를 무사히 띄우고 Cloudflare Tunnel 개통 후 중앙 서버에 Public Tunnel URL을 등록(`tunnel_ready`)하면, 폴링이 이를 인지하고 Jupyter Lab 입장 버튼을 즉시 활성화하고 `tunnelUrl/?token=rentToken` 으로 다이렉트 오픈을 준비합니다.
  - 만약 호스트측의 기동 장애로 타임아웃 발생 시, 서버는 포인트 반환 및 `available` 상태 복구를 실행하고 폴링 결과를 통해 렌탈 취소 안내 및 실시간 포인트를 롤백 동기화합니다.
- **렌탈 세션 타이머 및 환불 조기 종료**:
  - Jupyter Lab 접속 시점부터 실시간 경과 시간 타이머가 초 단위(`HH:MM:SS`)로 작동합니다.
  - 사용자가 "렌탈 종료"를 누르면 `/api/market/early_terminate` POST를 전송하여 대기를 종료시키고, 사용하지 않고 남은 미사용 시간에 대한 포인트를 실계정에 환불 처리한 뒤 호스트를 즉시 available로 마켓에 재방류합니다.

---

## 보안 및 안정성 검증 규격
- **스무스 상태 전환**: 여러 대의 RTX 4060 Ti 중 1대가 렌탈 시작되면 소켓 릴레이에 의해 마켓플레이스 화면의 대기 배지가 즉시 `[대기중: 2대]` -> `[대기중: 1대]`로 동적 차감됩니다.
- **조기 종료 시 즉각 원복**: 렌탈 종료 버튼 클릭 즉시 실시간 배지가 복구되어 `[대기중: 2대]`가 되며, 다른 수요자들에게 실시간으로 가용 상태가 즉시 쉐어됩니다.