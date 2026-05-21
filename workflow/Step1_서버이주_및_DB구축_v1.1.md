# Step 1. 클라우드 실서버 이주 및 MongoDB 연동 아키텍처 (v1.1 업데이트)

**[버전 업데이트 기록]**
- **v1.0 (2026-05-18)**: 초기 설계 (클라우드 이주 및 외부 클라우드 DB 연동 계획)
- **v1.1 (2026-05-18)**: 
  1. 외부 DB 대신 Vultr 내부에 자체 MongoDB를 설치하는 것으로 변경 (속도 및 보안 향상)
  2. Cloudflare Free 플랜의 포트 제한(3000번 차단)을 우회하기 위해 NGINX 리버스 프록시(Reverse Proxy) 도입 로직 추가
  3. 로컬 파일들의 브랜드명(ComputePool) 일괄 치환 로직 추가

---

## 1. 개요
로컬 `GPU-Grid` 프로젝트를 `ComputePool`로 리브랜딩하고, 실제 프로덕션 레벨의 Vultr 클라우드 서버로 완전 이주하는 상세 마이크로 워크플로우.

## 2. 시스템 아키텍처 (Micro Level)
- **운영체제**: Vultr Ubuntu 24.04 LTS (141.164.41.138)
- **웹 서버 (프록시)**: NGINX (포트 80/443 수신 -> 내부 3000으로 라우팅)
- **백엔드 앱**: Node.js v24 + PM2 (`server.js` 구동, 포트 3000)
- **데이터베이스**: MongoDB (Vultr 로컬 호스트 포트 27017, 외부 접근 차단)
- **DNS**: `computepool.app` (Cloudflare Proxy 켬)

## 3. 세부 구동 로직 (순서도)
1. **리브랜딩**: 로컬 PC의 모든 HTML/JS 파일에서 텍스트 치환 (`GPU-Grid` -> `ComputePool`).
2. **원격 인프라 구축**: SSH를 통해 Vultr 접속 -> `apt-get update` -> Node.js, PM2, MongoDB, NGINX 설치.
3. **NGINX 설정**: `/etc/nginx/sites-available/default` 파일을 수정하여 `server_name computepool.app;` 설정 및 `proxy_pass http://localhost:3000;` 등록.
4. **코드 배포**: 로컬의 `Central_Server` 디렉토리를 통째로 Vultr 서버로 전송 (SCP/SFTP).
5. **무중단 실행**: 서버에서 `npm install` 후 `pm2 start server.js` 실행.
6. **검증**: 외부에서 `https://computepool.app` 접속 시 정상적으로 중앙 서버 API가 응답하는지 테스트.
