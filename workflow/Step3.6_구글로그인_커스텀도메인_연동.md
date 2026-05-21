# Step 3.6: 구글 로그인(Firebase) 커스텀 도메인 연동 워크플로우

## 1. 문제 원인 (왜 저렇게 뜨는가?)
현재 클라이언트 앱(`login.html`)의 Firebase 인증 설정에서 기본 제공되는 무료 도메인(`gpu-grid-38efc.firebaseapp.com`)을 사용하고 있기 때문입니다. 구글 로그인 창은 보안상 앱이 설정한 `authDomain` 주소를 텍스트로 그대로 노출하게 되어 있습니다. 
이를 `auth.computepool.app` 처럼 전문적인 도메인으로 바꾸려면 단순 코드 수정만으로는 불가능하며, **사장님의 Firebase 콘솔 설정과 가비아/클라우드플레어 DNS 설정이 반드시 선행**되어야 합니다.

## 2. 작업 계획 (역할 분담)

### 🧑‍💻 사장님께서 해주셔야 할 작업 (수동 셋팅)
1. **Firebase 콘솔 접속**: `gpu-grid` 프로젝트로 들어갑니다.
2. **Authentication (인증) -> 설정 -> 승인된 도메인(Authorized domains)** 메뉴로 이동하여 `auth.computepool.app` 을 추가합니다.
3. **Hosting (호스팅) 메뉴**로 들어가서 **커스텀 도메인 추가**를 누르고 `auth.computepool.app` 을 입력합니다.
4. Firebase가 `TXT 레코드`와 `A 레코드` 값(IP 주소 등)을 안내해 줍니다.
5. **클라우드플레어(Cloudflare)** DNS 설정 메뉴에 들어가서, Firebase가 알려준 레코드들을 그대로 추가해 줍니다. (이때 프록시 상태는 구름 마크를 꺼서 'DNS Only'로 설정하는 것이 좋습니다.)
6. Firebase 호스팅 메뉴에서 도메인 상태가 '연결됨(Connected)'으로 바뀔 때까지 기다립니다. (최대 1~2시간 소요될 수 있음)

### 🤖 AI(저)의 작업 (사장님 셋팅 완료 후)
1. **코드 수정**: `C:\computepool\Client_App\login.html` 파일에 하드코딩된 `authDomain: "gpu-grid-38efc.firebaseapp.com"` 값을 `authDomain: "auth.computepool.app"` 으로 수정합니다.
2. **앱 재빌드**: 코드가 수정되었으므로, 새롭게 `npm run build:win` 명령어를 돌려 `ComputePool Setup 1.0.1.exe` 패키징을 다시 뽑아냅니다.
3. **투두리스트 업데이트**: 완료 후 `00_초기_투두리스트.md` 파일에 해당 내역을 기록합니다.
