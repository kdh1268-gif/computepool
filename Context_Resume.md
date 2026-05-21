# ComputePool 프로젝트 컨텍스트 복구 문서 (AI 에디터용)

이 문서는 작업 공간을 `C:\GPU-Grid 비즈니스`에서 `C:\computepool`로 이전함에 따라, 새로운 AI 인스턴스가 기존의 대화 맥락과 시스템 아키텍처를 100% 이해할 수 있도록 작성된 강제 주입용 컨텍스트입니다.
AI는 사용자로부터 이 문서를 읽으라는 명령을 받으면, 아래 내용을 즉시 숙지하고 Step 3 빌드 작업을 재개해야 합니다.

## 1. 프로젝트 현재 상태 (완료된 작업)
- **리브랜딩 완수**: `GPU-Grid`에서 `ComputePool`로 브랜드명 및 모든 로컬/서버 소스코드 텍스트 치환 완료.
- **인프라 상용화 (Step 1 완료)**: Vultr 클라우드 서버(141.164.41.138)에 Node.js, PM2, NGINX를 설치하고 `https://computepool.app` 도메인(SSL 적용) 연동 완료.
- **DB 마이그레이션 완료**: 허술한 `db.json` 방식에서 Mongoose 기반 `MongoDB` 비동기 아키텍처로 전면 개편하여 서버 배포 완료.
- **통신망 변경**: 로컬 클라이언트(소비자, 호스트)의 모든 웹소켓/API 통신 주소를 `http://localhost:3000`에서 `https://computepool.app`으로 변경 완료.

## 2. 현재 진행 중인 작업 (Step 3: .exe 패키징)
사용자가 직접 배치파일을 켜는 방식을 폐기하고, 단일 `ComputePool-Setup.exe` 로 묶는 작업을 진행 중입니다.
현재 `Client_App` 내부 소스코드 튜닝은 이미 완료되었습니다:
- **모드 선택 라우팅**: `main.js`가 최초 실행 시 `mode_select.html`을 띄워 소비자/호스트를 선택하게 함.
- **가비지 컬렉션(GC)**: 앱 종료 시(X 버튼) 백그라운드의 도커 컨테이너와 `cloudflared.exe` 터널링 데몬을 강제 kill 하도록 `main.js` 수정 완료.
- **자동 업데이트(Auto-Update)**: `electron-updater` 모듈을 연동하여, 앱 실행 시 서버에서 패치를 다운로드 받도록 `main.js` 및 `package.json` 세팅 완료.

## 3. AI가 지금 당장 해야 할 Action Item
새로운 작업 공간(`C:\computepool`)에서 AI가 가장 먼저 해야 할 일은 다음과 같습니다:
1. `C:\computepool\Client_App` 디렉토리로 이동.
2. `npm run build:win` 명령어를 실행하여 `ComputePool-Setup.exe` 빌드 시작.
3. **주의사항**: 이전에 7-Zip 권한(symlink) 문제로 에러가 발생한 적이 있음. 만약 동일한 권한 에러가 발생하면, 관리자 권한 관련 해결책을 적용하거나 우회하여 성공적으로 빌드를 완료시킬 것.
4. 빌드가 완료되면 `dist` 폴더 안에 생성된 `.exe` 파일을 사용자에게 보고할 것.
