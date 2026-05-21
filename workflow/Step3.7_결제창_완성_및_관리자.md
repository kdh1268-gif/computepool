# Step 3.7: 결제창(포트원) 연동 버그 해결 및 관리자 대시보드 구축

## 1. 개요
본 단계에서는 포트원(PortOne) 결제창 연동 중 발생한 HTML 파일 인코딩 깨짐 현상(EUC-KR -> UTF-8 변환 실패)을 해결하고, ComputePool 플랫폼의 전반적인 상태를 모니터링 및 조작할 수 있는 **관리자 대시보드(Admin Dashboard)**를 구축했습니다.

## 2. 주요 트러블슈팅 내역
- **인코딩 깨짐 복구**: 이전 작업 시 툴이 한글(EUC-KR) 문서를 강제 저장하며 발생한 인코딩 깨짐 현상을 해결하기 위해, 원본 백업 폴더(`C:\GPU-Grid 출시\GPU_Grid_App`)에서 원본을 추출 후 `iconv-lite` / `Node.js`를 이용해 안전하게 UTF-8로 변환 및 복원 완료.
- **포트원 SDK 주입**: 복구된 파일(`host_dashboard.html`, `consumer_market.html`)에 포트원 PG 결제 스크립트 및 `ComputePool` 브랜드명을 성공적으로 다시 주입.
- **고스트 프로세스 킬 타임아웃**: Electron 앱(`main.js`) 종료 시 백그라운드의 Docker 및 cloudflared 프로세스가 멈출 경우 앱이 완전히 꺼지지 않는 좀비 프로세스 버그를 해결. `window-all-closed` 이벤트에 3초 강제 종료(`app.exit(0)`) 타임아웃을 적용하여 앱 재실행 시 세션 스토리지가 잠기는 현상(`missing initial state`) 완벽 해결.

## 3. 관리자 대시보드 구축 내역
- **보안 접속 라우팅**: `Central_Server/server_mongo.js`에 `express-basic-auth` 라이브러리를 적용하여, `/cp-boss-99` 경로로 접근 시 아이디(`admin`)와 비밀번호(`computepool2026!`)를 입력해야만 접속 가능하도록 보안 레이어 추가.
- **프리미엄 UI 개발**: 
  - `Central_Server/admin_dashboard/index.html` 파일을 생성하여 Glassmorphism 기반의 프리미엄 다크 테마 UI를 적용.
  - 서버의 `/api/admin/data` 엔드포인트를 호출하여 총 누적 결제액, 현재 가동 중인 호스트 수, 라이브 접속 중인 호스트의 상태 및 터널 주소 등을 10초 단위로 실시간 새로고침하도록 구현.
  - 특정 유저의 UID를 검색하여 해당 유저의 G-Point를 강제로 수정하거나, 계정을 영구 정지(Ban) 할 수 있는 관리자 권한 컨트롤 패널 탑재.

## 4. 향후 과제
- 서버에 최종적으로 해당 코드를 배포(Git Pull 또는 SCP 전송)하여 `https://computepool.app/cp-boss-99` 접속 여부 라이브 검증.
- 포트원 결제창 테스트 및 결제 완료 후 G-Point 충전 콜백(`api/payments/verify`) 완벽 검증.
