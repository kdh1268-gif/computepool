# Step 1. 클라우드 실서버 이주 및 MongoDB 연동 아키텍처

## 1. 개요
기존 로컬 환경(localhost)에서 동작하던 Node.js 서버와 파일 형태의 DB(db.json)를 폐기하고, 
실제 프로덕션 레벨의 클라우드 서버와 상용 데이터베이스로 완전히 분리 및 이주하는 구조적 워크플로우.

## 2. 시스템 아키텍처
- **운영체제**: Vultr Ubuntu 24.04 LTS (141.164.41.138)
- **런타임 및 무중단 관리**: Node.js v24 + PM2
- **데이터베이스**: MongoDB Atlas (Cloud NoSQL)
- **네트워크 노출**: 포트 3000을 `computepool.app` 도메인과 연동하여 HTTPS/WSS (보안 소켓) 환경 구축

## 3. 세부 워크플로우
1. Vultr 서버 내부에 Git, Node.js, PM2 환경 셋팅
2. `Central_Server` 코드를 서버로 복사
3. `server.js`의 파일 입출력(fs.readFile) 로직을 모두 Mongoose(MongoDB) 기반으로 전면 리팩토링
4. PM2로 무중단 배포 진행 (에러 시 자동 재시작 로직 포함)
