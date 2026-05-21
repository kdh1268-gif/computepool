# [Step 11] 멀티 템플릿(ComfyUI, WebUI) 선택 시스템 구축 기획서

## 1. 개요 및 목적
현재 ComputePool은 수요자에게 Jupyter Lab 환경만 하드코딩하여 제공하고 있습니다. 하지만 AI 이미지 생성(Stable Diffusion 등)에 대한 일반 대중과 디자이너의 수요가 폭발적입니다.
수요자가 렌탈 시 자신이 원하는 작업 환경(템플릿)을 선택하면, 호스트 PC에서 알맞은 도커(Docker) 컨테이너가 구동되도록 아키텍처를 확장하여 타겟 고객층을 대폭 넓힙니다.

## 2. 설계 및 구현 계획

### 2.1. 수요자 프론트엔드 (`consumer_market.html`)
- 렌탈 결제 모달(`rentModal`) 내에 **[작업 환경(템플릿) 선택]** 드롭다운 UI 추가.
  - `jupyter` (Jupyter Lab - 포트 8888)
  - `comfyui` (ComfyUI - 포트 8188)
  - `webui` (Auto1111 - 포트 7860)
- 결제 완료 시 `start_rental_session` 소켓 페이로드에 `template` 속성을 포함하여 서버로 전송.

### 2.2. 호스트 백엔드 분기 로직 (`main.js`)
- `start_rental_session` 이벤트 수신 시 `data.template` 값을 분석하여 `switch` 문으로 분기.
- **Docker 명령어 분기**:
  - `jupyter`: `docker run -d -p 8888:8888 ... quay.io/jupyter/pytorch-notebook`
  - `comfyui`: `docker run -d -p 8188:8188 ... runpod/comfyui:main`
- **Cloudflared 터널링 분기**:
  - 기존 하드코딩된 `http://localhost:8888` 부분을 선택된 템플릿의 포트(예: 8188)에 맞게 동적으로 변경하여 외부망 개통.

## 3. 기대 효과
일반 유저들도 복잡한 설치 없이 브라우저 클릭 한 번으로 고성능 4090 GPU가 장착된 ComfyUI를 즉시 사용할 수 있게 되어 렌탈 수익과 활성 유저(MAU)가 급증합니다.
