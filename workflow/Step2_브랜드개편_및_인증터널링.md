# Step 2. 브랜드 전면 개편 및 통신망 영구화(Cloudflare Tunnels)

## 1. 개요
프로젝트 명칭을 `GPU-Grid`에서 `ComputePool`로 리브랜딩하고, 
10분마다 만료되던 임시 터널링(`trycloudflare`)을 공식 도메인(`computepool.app`) 기반의 영구 인증 터널로 교체하는 아키텍처.

## 2. 시스템 아키텍처
- **도메인 연결**: Cloudflare DNS A 레코드 -> 141.164.41.138
- **P2P 터널링**: Cloudflare Zero Trust (cloudflared login) 기반의 Authenticated Tunnel
- **클라이언트 UI**: HTML/CSS/JS 내부의 모든 브랜드명, 색상(필요시), 로고 텍스트 변경

## 3. 세부 워크플로우
1. 소스 코드 전체에서 `GPU-Grid` 정규식 검색 후 `ComputePool`로 일괄 치환
2. `host_agent.js` (또는 ps1/py) 내부의 터널링 생성 스크립트를 익명 모드에서 인증 모드(Token 기반)로 업그레이드
3. 중앙 서버(API)와 터널(P2P) 주소 매핑 테스트
