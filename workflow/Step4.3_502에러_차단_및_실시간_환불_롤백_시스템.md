# Step 4.3: 502 Bad Gateway 에러 원천 차단 및 조기 종료 환불 / 스텔스(Stealth) 원클릭 자동 복귀 시스템

본 문서는 수요자가 가상 샌드박스(Jupyter Lab)에 입장할 때 마주하는 502 Bad Gateway 에러를 예방하고, 호스트에게 어떠한 브라우저 얼럿이나 Docker GUI 창 노출도 허용하지 않는 **"완벽한 백그라운드 스텔스(Stealth) 원클릭 가동 시스템"** 및 **"중도 종료 시 잔여 포인트 실시간 환불"** 아키텍처 워크플로우를 정의합니다.

---

## 1. 아키텍처의 핵심 차별점: 스텔스(Stealth) & 원클릭(One-Click)

일반적인 클라이언트 솔루션처럼 호스트 유저에게 번거로운 확인 대화상자(Confirm)를 띄우거나, 가상화 엔진인 Docker Desktop의 대형 GUI 창을 화면 전면에 노출하는 방식은 사용자 경험(UX)을 크게 저해합니다. 
본 시스템은 **"유저는 오직 공유 시작 버튼만 누르고, 이후의 모든 엔진 확인 및 구동은 시스템 뒷세계에서 철저히 은밀하게 실행된다"**는 무인 가동 원칙을 적용합니다.

```mermaid
sequenceDiagram
    autonumber
    actor Host as 호스트 유저
    participant HostApp as 호스트 클라이언트
    participant PowerShell as 파워셸 백그라운드
    participant Docker as Docker 엔진
    participant Server as 중앙 서버 (VPS)

    Host->>HostApp: "약정 및 공유 시작" 클릭 (원클릭!)
    Note over HostApp: 1. 일체 팝업이나 질문 없이 즉각 대기방 전환
    HostApp->>Docker: docker info 상태 비동기 점검
    
    alt Docker 데몬 오프라인 상태일 경우
        HostApp->>PowerShell: PowerShell 스텔스 기동 명령
        PowerShell->>Docker: Start-Process -WindowStyle Hidden
        Note over Docker: Docker Desktop UI 노출 없이 백그라운드 트레이에서 무음 기동
        
        loop Docker 구동 완료 감시 (3초 폴링)
            HostApp->>Docker: docker info 감시
        end
    end
    
    HostApp->>Server: register_host (호스트 자동 매칭 대기방 안착)
    Note over Host, Server: 유저는 버튼 1회 클릭 외에 어떠한 알림창이나 Docker GUI의 간섭도 받지 않음
```

---

## 2. 세부 스텔스 구동 기술 명세

### A. 창 노출 없는 Docker 엔진 무음 기동 (PowerShell Hidden Style)
- **한계점**: 윈도우 환경에서 일반 `exec("Docker Desktop.exe")` 실행 시 Docker의 대시보드 메인 화면이 최전면으로 팝업되어 유저 화면을 가리게 됩니다.
- **해결책**: Electron 백엔드 단에서 PowerShell의 프로세스 제어 옵션을 사용하여 윈도우 GUI 생성 자체를 완전히 차단합니다.
  ```powershell
  Start-Process -FilePath "C:\Program Files\Docker\Docker\Docker Desktop.exe" -WindowStyle Hidden
  ```
- **효과**: Docker Desktop 프로그램은 활성화되나 윈도우 창이 완전히 숨겨진 `Hidden` 모드로 시작하여, 오직 윈도우 시스템 트레이와 백그라운드 프로세스에서만 은닉 기동됩니다.

### B. 브라우저 대화상자(Confirm) 및 팝업 전면 차단
- 호스트 화면에서 기존의 `"Docker가 꺼져 있습니다. 구동할까요?"` 등의 confirm 팝업을 **100% 영구 폐기**합니다.
- 공유 버튼 클릭 즉시 화면은 매끄러운 "매칭 대기 중"으로 넘어가며, 내부적으로 도커 기동 상태 폴링(`checkDockerStatus`)과 `registerHost`를 물 흐르듯 순차 연동합니다.
- 호스트는 본인의 모니터 화면에 Docker 관련 프로그램이 구동되는 흔적을 전혀 인지하지 못한 채, 오직 대시대스크의 그래프와 매칭 정보만을 쾌적하게 모니터링합니다.

---

## 3. 중도 조기 종료 및 포인트 실시간 환불 흐름

1. **수요자 조기 종료**:
   - 수요자 마켓 화면에서 "렌탈 종료" 시, 남은 시간 비율을 정확히 연산하여 `/api/market/early_terminate` 호출.
2. **서버 포인트 정산**:
   - 중앙 서버는 수요자의 G-Point를 실시간 가산하고 `REFUND_EARLY` 로그를 저장.
   - 호스트 소켓으로 `consumer_terminated` 송출.
3. **호스트 리소스 스텔스 회수**:
   - 호스트는 `gpugrid-jupyter` 컨테이너 정지 및 `cloudflared.exe` 프로세스를 백그라운드에서 강제 종료.
   - 호스트 상태를 `available`로 롤백하고, 마켓플레이스 화면에 가용 수량을 실시간으로 업데이트(+1대).
   - 호스트 클라이언트는 사용자의 별도 조작 없이 즉시 다음 수요자의 매칭 타겟으로 자동 복귀.

---

## 4. 수요자 Jupyter Lab Blank-Screen 해결 및 기본 웹 브라우저 연동 기술 명세

- **장애 원인 분석**: Jupyter Lab의 리치 기능(웹소켓, 세션 스토리지, 복잡한 쿠키 연동)이 기존 Electron 내부의 하이재킹 팝업 창 안에서 구동될 때, 샌드박스의 한계와 Cloudflare Quick Tunnel의 안티 봇 보안 챌린지(CF Turnstile 등)를 회피하지 못하여 무한 대기하며 흰색 빈 화면(Blank Canvas)으로 화면이 굳는 문제가 발생했습니다.
- **해결 명세**: Electron의 브라우저 샌드박스를 강제 우회하지 않고, 유저의 데스크톱에 설치된 친숙하고 검증된 **시스템 기본 웹 브라우저(Chrome/Edge 등)**를 IPC를 통해 기동시켜 보안 챌린지를 완벽 통과합니다.
- **상세 구동 명세**:
  ```mermaid
  sequenceDiagram
      autonumber
      participant ConsumerUI as 수요자 클라이언트
      participant Preload as Preload 브릿지
      participant Main as 메인 프로세스 (Electron)
      participant SystemBrowser as 시스템 기본 브라우저 (Chrome)
      
      ConsumerUI->>ConsumerUI: Jupyter Lab 입장 버튼 활성화
      ConsumerUI->>Preload: electronAPI.openExternal(targetUrl) 호출
      Preload->>Main: IPC 채널 open-external 메시지 송신
      Note over Main: shell.openExternal(url) 안전 가동
      Main->>SystemBrowser: 기본 웹 브라우저 새 탭으로 URL 연동
      Note over SystemBrowser: Cloudflare 보안 챌린지 완벽 회피 및 502/화이트스크린 멈춤 영구 예방
  ```
- **기대 효과**: 보안 인증 요소와 대용량 ES6 모듈 리소스를 브라우저 환경에서 매끄럽게 수용하고, Jupyter Lab 고유의 웹소켓 커넥션을 보장하여 끊김 없는 AI 렌더링 솔루션을 구현했습니다.
