# 사전보고 30분 전환율 쿼리

[YAP-159](https://linear.app/yappplus/issue/YAP-159)의 신규·수정 전환율은 각각 [신규 인사이트](https://us.posthog.com/project/796826/insights/AsOKUrpp), [수정 인사이트](https://us.posthog.com/project/796826/insights/pnODPDFv)에서 확인한다.

아래는 신규 작성 기준이다. 수정 작성은 `is_edit` 비교값만 `'true'`로 바꾼다. `{filters}`는 PostHog의 쿼리 필터로 최근 30일, `environment=production`, 테스트 계정 제외를 설정한다. 출결 대상 세션과 같은 회원의 반복 진입은 한 번으로 집계하며 진입 후 30분 이내 성공이 한 번이라도 있으면 전환이다. 집계 상세와 경계는 [데이터 모델](../data-model.md)을 따른다.

```sql
SELECT
  count() AS entered,
  countIf(arrayExists(viewed -> arrayExists(submitted -> submitted > viewed AND submitted <= viewed + INTERVAL 30 MINUTE, submissions), views)) AS converted,
  if(count() = 0, NULL, round(100.0 * countIf(arrayExists(viewed -> arrayExists(submitted -> submitted > viewed AND submitted <= viewed + INTERVAL 30 MINUTE, submissions), views)) / count(), 1)) AS conversion_percent
FROM (
  SELECT
    person_id AS person,
    toString(properties.session_id) AS target_session,
    groupArrayIf(timestamp, event = 'attendance_report_form_viewed') AS views,
    groupArrayIf(timestamp, event = 'attendance_report_submitted') AS submissions
  FROM events
  WHERE
    event IN ('attendance_report_form_viewed', 'attendance_report_submitted')
    AND {filters}
    AND properties.session_id IS NOT NULL
    AND toString(properties.session_id) != ''
    AND toString(properties.is_edit) = 'false'
  GROUP BY person, target_session
  HAVING length(views) > 0
)
LIMIT 100
```

코드 배포 전에는 폼 진입이 수집되지 않아 진입·전환은 0건, 전환율은 비어 있다. 배포 후 운영 WebView 수신과 결과를 검증한다.
