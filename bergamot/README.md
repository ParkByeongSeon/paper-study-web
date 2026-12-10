# bergamot 폴더 — 오픈소스 번역기 (고치지 않는 파일들)

| 파일 | 설명 |
|---|---|
| `translator.js`, `worker/` | 번역 엔진. `@browsermt/bergamot-translator` 0.4.9 (MPL-2.0). `worker/translator-worker.js`에 한 군데만 수정: .wasm 파일 종류를 서버가 안 알려줄 때 대신 읽는 예비 방법 추가 ("[논문 공부 앱 수정]" 표시) |
| `model.enko.intgemm.alphas.bin` | Mozilla 영어→한국어 번역 모델 (base-memory, MPL-2.0). SHA-256 `ffe5ef2c…afbb` — Mozilla 공식 저장소(mozilla/firefox-translations-models) metadata.json의 값과 일치 확인 |
| `lex.50.50.enko.s2t.bin` | 번역 속도를 높이는 단어 후보 목록 (같은 모델의 일부) |
| `srcvocab.enko.spm`, `trgvocab.enko.spm` | 영어·한국어 낱말 조각 사전 (같은 모델의 일부) |
| `registry.json` | 엔진에게 "모델 파일이 어디 있는지"와 파일 지문(SHA-256)을 알려주는 목록. 지문이 다르면 엔진이 파일을 거부함 |
| `LICENSE-MPL-2.0.txt` | 위 파일들의 라이선스 원문 |

출처: Mozilla Firefox Translations models (https://github.com/mozilla/firefox-translations-models), browsermt/bergamot-translator (https://github.com/browsermt/bergamot-translator)
