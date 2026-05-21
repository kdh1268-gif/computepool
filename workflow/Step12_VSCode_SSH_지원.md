# [Step 12] VS Code 원격 터미널 및 SSH 다이렉트 접속 지원 기획서

## 1. 개요 및 목적
전문 AI 연구원, 개발자, 대학원생들은 웹 브라우저 기반의 Jupyter Lab보다, 자신들의 로컬 PC에 설치된 **Visual Studio Code(VS Code)**에서 원격으로 서버(호스트)에 붙어 코딩하는 것을 절대적으로 선호합니다.
이를 지원하기 위해 도커 컨테이너 내부에 SSH 데몬(sshd)을 구동하고 포트를 개방하는 기능을 추가합니다.

## 2. 설계 및 구현 계획

### 2.1. 커스텀 Docker 이미지 구축 또는 패치
- 기본 제공되는 Jupyter 컨테이너 안에 `openssh-server`를 설치하고 22번 포트를 노출시키는 커스텀 `Dockerfile` 작성.
- 호스트가 렌탈을 시작할 때, 수요자의 전용 SSH 공개키(Public Key)를 컨테이너의 `~/.ssh/authorized_keys`에 주입하여 보안 쉘 접속 환경 구성.

### 2.2. 클라이언트 터널링 (TCP 포트)
- Cloudflared는 기본적으로 HTTP 터널링을 제공하지만, SSH(TCP 22) 터널링을 위해서는 별도의 `cloudflared access tcp` 구성이 필요함.
- 수요자 측 `Client_App`에서 백그라운드로 `cloudflared`를 돌려, 원격 호스트의 SSH 터널과 수요자의 로컬 포트(예: 2222)를 바인딩해주는 로직 구현.

### 2.3. 수요자 UI 제공
- 활성 인스턴스 패널에 **[VS Code로 열기]** 버튼 또는 **SSH 접속 명령어(예: `ssh root@localhost -p 2222`)**를 복사할 수 있는 UI 제공.

## 3. 기대 효과
AWS나 런팟(RunPod)을 쓰던 B2B 타겟(기업 연구소, 대학 랩실)의 하드코어 개발자들을 ComputePool 생태계로 완전히 끌어들일 수 있는 강력한 킬러 기능이 됩니다.
