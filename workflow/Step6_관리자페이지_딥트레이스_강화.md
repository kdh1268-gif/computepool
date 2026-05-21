# Step 6: 관리자 페이지 딥 트레이스(Deep Trace) 및 하드웨어 모니터링 강화 워크플로우

본 워크플로우는 사장님(관리자)이 특정 유저를 검색했을 때, 해당 유저의 하드웨어 스펙, 접속 IP, 실시간 매칭 상태 등을 100% 투명하게 들여다보고 통제할 수 있도록 관리자 대시보드를 고도화하는 작업 계획입니다.

## 🎯 1. 개요 및 목표
기존 관리자 페이지의 유저 검색 패널은 '온라인/오프라인' 상태만 표시되어 실질적인 관리가 불가능했습니다. 이를 개편하여 스푸핑(위조) 악성 유저를 색출하고, 렌탈 매칭 상태를 실시간으로 추적하는 **'파놉티콘(Panopticon) 감시 시스템'**을 구축합니다.

## 🏗️ 2. 데이터 흐름 (Data Flow) 로직
1. **클라이언트 ➔ 서버 (정보 수집)**:
   - 호스트가 앱을 켤 때, 소켓 연결 정보에서 **실제 IP 주소**를 강제로 추출하여 서버 메모리(`connectedHosts`)에 함께 저장합니다.
2. **서버 ➔ 관리자 앱 (데이터 가공 및 전송)**:
   - 관리자가 UID를 검색하여 `/api/admin/user/:uid/trace` API를 호출하면, 서버는 장부(DB)와 메모리를 긁어모아 아래의 종합 리포트(`diagnosis`)를 만듭니다.
   - 캡처되는 정보: `장착 GPU`, `VRAM`, `접속 IP`, `상대방 UID(누구랑 매칭되었는지)`
3. **관리자 앱 렌더링 (UI 렌더링)**:
   - 받아온 종합 리포트를 화면의 `diagnosisPanel`에 표나 뱃지 형태로 깔끔하게 렌더링합니다.

---

## 🛠️ 3. 상세 수정 계획 (Proposed Changes)

### [MODIFY] `Central_Server/server_mongo.js`
*   **IP 수집 로직 추가**: `socket.on('register_host')` 이벤트에서 접속자의 IP를 추출하여 `connectedHosts[socket.id].ip` 에 할당.
*   **Trace API 확장**: `app.get('/api/admin/user/:uid/trace')` 의 응답 객체인 `data.diagnosis` 에 다음 속성들을 추가 탑재.
    *   `gpuName` (호스트일 경우)
    *   `vram` (호스트일 경우)
    *   `ip` (접속 IP)
    *   `matchedWith` (현재 렌탈 중일 경우 매칭된 상대방 UID)
    *   `hostPayout` (이 호스트가 받아야 할 정산 대기 누적액 계산)

### [MODIFY] `Central_Server/admin_dashboard/index.html`
*   **UI 확장**: `id="diagnosisPanel"` 내부의 HTML 구조를 확장하여 2단 혹은 3단 그리드로 만듭니다.
*   **신규 표시 항목**:
    *   💻 **하드웨어**: `NVIDIA RTX 4090 (24GB)`
    *   🌐 **네트워크**: `IP: 141.22.x.x`
    *   🔗 **매칭 상태**: `현재 렌탈 중 (Target: consumer-1234)`
*   **자바스크립트 업데이트**: `findUser()` 함수 내부에서 새로 넘어온 API 응답값들을 위에서 만든 UI 요소에 텍스트로 밀어 넣도록 수정.

---

## 🔍 4. Verification Plan (검증 계획)
1. 백엔드 코드 수정 후 Vultr 서버 재배포 (`node deploy_server.js`).
2. 로컬에서 호스트 앱 하나, 수요자 앱 하나를 켜서 렌탈을 성사시킴.
3. Vultr 관리자 페이지에 접속하여 해당 호스트의 UID를 검색.
4. 패널에 내 로컬 PC의 그래픽카드(RTX 등), 내 인터넷 IP 주소, 그리고 수요자의 UID가 실시간으로 정확히 찍혀 나오는지 눈으로 확인.

---

## User Review Required

> [!IMPORTANT]
> 사장님, 말씀하신 내용들을 모두 반영하여 딥 트레이스 워크플로우를 기획했습니다. 
> 이 기획서(워크플로우)대로 백엔드 API와 관리자 페이지 UI를 뜯어고쳐서 하드웨어/IP/매칭 정보를 전부 화면에 띄우도록 코딩을 시작해도 될까요? 승인해 주시면 즉각 실행하겠습니다!
