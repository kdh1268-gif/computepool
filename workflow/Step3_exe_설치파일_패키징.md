# Step 3. 클라이언트 앱 `.exe` 상용 패키징 워크플로우

## 1. 개요
배치 파일(`.bat`, `.vbs`)에 의존하던 로컬 스크립트 실행 방식을 폐기하고, 
Electron-builder를 통해 단일 `.exe` 설치 파일로 모든 종속성(Node, 런타임, 데몬)을 패키징하는 단계.

## 2. 시스템 아키텍처
- **패키징 툴**: `electron-builder`
- **프로세스 관리**: Electron Main Process가 백그라운드 워커(Host Front 서버, 클라우드플레어 터널 데몬 등)를 자식 프로세스(Child Process)로 스폰하고 생명주기를 관리함.
- **결과물**: `ComputePool-Setup-1.0.exe`

## 3. 세부 워크플로우
1. `package.json` 내부에 `electron-builder` 빌드 옵션(아이콘, 파일명, 권한 설정 등) 작성
2. `main.js` 내부에서 앱 종료 이벤트 발생 시 모든 자식 프로세스를 완벽하게 `kill`하는 가비지 컬렉션(GC) 로직 추가
3. 빌드 후 사장님 PC에 설치하여 샌드박스 P2P 마운팅이 `.exe` 환경에서도 권한 문제 없이 작동하는지 검증
