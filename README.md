# 매크로 데일리

금리, 밸류에이션, 신용·유동성, 투자 심리를 한 화면에서 보는 미국 시장 지표 대시보드입니다.

https://sihuny227-rgb.github.io/macro-daily-dashboard/

- 빌드 없이 `index.html`, `style.css`, `app.js`, `model.js`, `data.json`, `extra.json`, `history.json`만으로 동작합니다.
- 종합 판정과 관찰 포인트는 `model.js`가 브라우저에서 계산합니다. 지표를 5개 분야로 묶어 같은 비중으로 평균하며, 기준은 사이트의 "판정 기준 및 출처"에 있습니다.
- 선행 PER, 실질금리, 심리 등 일부 값과 기존 6지표 모델의 해설은 [daily-indicators](https://github.com/sihuny227-rgb/daily-indicators)의 `data.json`에서 읽습니다. 연결이 안 되면 이 저장소의 `data.json`(2026-12-30 스냅샷)을 씁니다.
- GitHub Actions(`.github/workflows/data.yml`)가 매일 07:37(KST)쯤 `tools/fetch-data.mjs`로 FRED, 연준, 뉴욕 연은의 공개 자료를 받아 `extra.json`(최신값)과 `history.json`(최근 약 1년)에 저장합니다. 못 받은 지표는 지난 값이 남습니다.
- 선행 PER, CNN, MacroMicro 심리의 과거 값은 처음에 1~4주 간격으로 넣어 두었고, 이후 `daily-indicators`의 값을 하루 한 점씩 이어 붙입니다. 나스닥 100 PER은 자동 출처가 없어 늘어나지 않습니다.
- 수동으로 넣은 값과 체크 표시는 사용 중인 브라우저에만 저장됩니다.

참고용 시황 정리이며 투자 권유가 아닙니다.
