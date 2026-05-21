# Step 3.5: Vultr 클라우드 서버 502 Bad Gateway 에러 해결 및 안정화

## 1. 개요
클라이언트 앱(`ComputePool-Setup.exe`) 실행 전 시각적 테스트 환경을 마련하기 위해, 현재 `computepool.app` 접속 시 발생하는 502 Bad Gateway 오류를 해결합니다.

## 2. 에러 원인 분석 (진단 완료)
Vultr 서버에 원격 접속하여 PM2 로그를 확인한 결과, 다음과 같은 에러 메시지가 발견되었습니다:
`MongoParseError: options usenewurlparser, useunifiedtopology are not supported`
- **원인**: 최신 버전의 Mongoose/MongoDB 드라이버에서는 더 이상 지원하지 않는 과거 옵션(`useNewUrlParser`, `useUnifiedTopology`)을 사용하고 있어서 서버(Node.js)가 켜지자마자 크래시(Crash)가 나고, PM2가 이를 무한 재시작하다가 기절한 상태(errored)입니다.

## 3. 세부 작업 계획 (To-Do)
1. **로컬 코드 수정**: `C:\computepool\Central_Server\db.js` 파일에서 `mongoose.connect()` 옵션 중 문제의 `useNewUrlParser`, `useUnifiedTopology` 구문을 제거합니다.
2. **서버 배포 및 재가동**: `deploy_server.js` 스크립트를 사용하여 수정된 코드를 Vultr 서버로 재배포하고, PM2 프로세스를 재시작합니다.
3. **상태 검증**: 서버가 `online` 상태를 유지하는지 확인하고, `https://computepool.app` 이 502 에러 없이 정상 응답하는지 검증합니다.
4. **투두리스트 업데이트**: 작업 완료 후 `update\00_초기_투두리스트.md`에 문제 해결 내역을 기록합니다.
