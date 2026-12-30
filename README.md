# 매크로 데일리

금리, 밸류에이션, 신용·유동성, 투자 심리를 한 화면에서 보는 미국 시장 지표 대시보드입니다.

https://sihuny227-rgb.github.io/macro-daily-dashboard/

- 빌드 없이 `index.html`, `style.css`, `app.js`, `data.json`, `extra.json`만으로 동작합니다.
- 종합 판정과 브리핑은 열 때마다 [daily-indicators](https://github.com/sihuny227-rgb/daily-indicators)의 `data.json`에서 읽습니다. 연결이 안 되면 이 저장소의 `data.json`(2026-12-30 스냅샷)을 보여 줍니다.
- 하이일드 OAS, VIX, 순유동성은 GitHub Actions(`.github/workflows/fred.yml`)가 매일 07:37(KST)쯤 `tools/fetch-fred.mjs`로 FRED에서 받아 `extra.json`에 저장합니다. 못 받은 지표는 지난 값이 남습니다.
- 수동으로 넣은 값과 체크 표시는 사용 중인 브라우저에만 저장됩니다.

참고용 시황 정리이며 투자 권유가 아닙니다.
