/** 사전 출결 보고의 유형 선택·사유 입력·서버 제출을 바텀시트로 연결합니다. */
import { AttendanceReportLoading } from './attendance-sheet-loading';
import { useActivityZIndexBase } from '@seed-design/stackflow';
import { HStack, VStack } from '@seed-design/react';
import { CheckSelectBox, CheckSelectBoxCheckmark } from '../../../../seed-design/ui/select-box';
import { revalidateLogic, useForm } from '@tanstack/react-form';
import {
  ActionButton,
  BottomSheetContent,
  BottomSheetRoot,
  TextField,
  TextFieldTextarea,
  type BottomSheetRootProps,
} from '@yapp-plus/ui';
import {
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { captureAnalyticsEvent } from '@/shared/lib/analytics/capture';
import { observeAppForeground } from '@/shared/lib/analytics/foreground';
import type { FallbackProps } from 'react-error-boundary';
import { useNativeAuthSession } from '@/features/auth';
import { staticContentEnabled } from '@/features/static-content';
import { formatKoreanTime } from '@/shared/lib/korean-date-time';
import { ErrorState } from '@/shared/ui/error-state';
import { LocalErrorBoundary } from '@/shared/ui/local-error-boundary';
import {
  attendanceReportInputSchema,
  type AttendanceReportInput,
  useAttendanceReport,
} from '../model/attendance-report';
import {
  sheetContainer,
  sheetContent,
  sheetDescription,
  reportHandleArea,
  sheetHandleBar,
  sheetPrimaryButton,
  sheetSecondaryButton,
  sheetTitle,
  reportTypeGroup,
  reportTypeOption,
  reportForm,
  reportReasonFooter,
  reportReasonTextarea,
  reportCount,
  reportCountValue,
  reportSummary,
  reportSummaryMeta,
  reportSummaryTag,
  reportSummaryAbsent,
  reportSummaryReason,
  srOnly,
} from './home-page.css';

const REPORT_TYPES = [
  { value: 'LATE', label: '지각', example: '교통 체증으로 1시간 지각 예정입니다.' },
  {
    value: 'EARLY_LEAVE',
    label: '조퇴',
    example: '코딩 테스트 일정으로 30분 일찍 조퇴해야 합니다.',
  },
  { value: 'ABSENT', label: '결석', example: '건강상의 이유로 결석합니다.' },
] as const;

export type AttendanceReportStep = 'entry' | 'type' | 'reason';

type AttendanceReportSheetProps = BottomSheetRootProps & {
  step: AttendanceReportStep;
  onEditStep?: () => void;
  onReasonStep: () => void;
  onTypeStep: () => void;
  onComplete: () => void;
};

function validateReportType(value: AttendanceReportInput['types']) {
  const parsed = attendanceReportInputSchema.shape.types.safeParse(value);
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

function validateReportReason(value: string) {
  const parsed = attendanceReportInputSchema.shape.reason.safeParse(value);
  return parsed.success ? undefined : (parsed.error.issues[0]?.message ?? '사유를 확인해 주세요.');
}

/** 인증·정적 콘텐츠 제한과 현재 주간 조회 상태를 보고 시트 안에서 표시합니다. */
export function AttendanceReportSheet({
  step,
  onEditStep,
  onReasonStep,
  onTypeStep,
  onComplete,
  ...props
}: AttendanceReportSheetProps) {
  const { isNative } = useNativeAuthSession();
  const recorded = useRef({ reviewed: false, formViewed: false, typeCompleted: false });
  function recordOnce(key: keyof typeof recorded.current) {
    if (recorded.current[key]) {
      return false;
    }
    recorded.current[key] = true;
    return true;
  }

  if (staticContentEnabled()) {
    return (
      <ReportSheetShell {...props} step={step}>
        <ReportSheetMessage message="정적 콘텐츠에서는 사전 출결 보고를 할 수 없어요." />
      </ReportSheetShell>
    );
  }
  if (!isNative) {
    return (
      <ReportSheetShell {...props} step={step}>
        <ReportSheetMessage message="YAPP+ 앱에 로그인한 후 사전 출결 보고를 할 수 있어요." />
      </ReportSheetShell>
    );
  }

  return (
    <LocalErrorBoundary fallbackRender={(error) => renderReportError({ ...props, step }, error)}>
      <Suspense
        fallback={
          <ReportSheetShell {...props} step={step}>
            <AttendanceReportLoading step={step} />
          </ReportSheetShell>
        }
      >
        <AttendanceReportContent
          {...props}
          recordOnce={recordOnce}
          step={step}
          onEditStep={onEditStep}
          onReasonStep={onReasonStep}
          onTypeStep={onTypeStep}
          onComplete={onComplete}
        />
      </Suspense>
    </LocalErrorBoundary>
  );
}

function ReportSheetShell({
  children,
  step,
  titleId,
  ...props
}: BottomSheetRootProps & { children: ReactNode; step: AttendanceReportStep; titleId?: string }) {
  const layerIndex = useActivityZIndexBase();
  const title = step === 'reason' ? '사유를 입력해 주세요' : '출결을 보고해 주세요';

  return (
    <BottomSheetRoot {...props}>
      <BottomSheetContent
        layerIndex={layerIndex}
        aria-label={title}
        aria-labelledby={titleId}
        showHandle={false}
        showCloseButton={false}
        className={sheetContent}
      >
        <div className={reportHandleArea} aria-hidden="true">
          <div className={sheetHandleBar} />
        </div>
        {children}
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

function ReportSheetMessage({ message }: { message: string }) {
  return (
    <VStack gap="x5" className={sheetContainer}>
      <output>{message}</output>
      <ActionButton
        variant="brandSolid"
        size="large"
        className={sheetPrimaryButton}
        disabled
        data-analytics-public
      >
        확인
      </ActionButton>
    </VStack>
  );
}

function renderReportError(
  props: BottomSheetRootProps & { step: AttendanceReportStep },
  { resetErrorBoundary }: FallbackProps,
) {
  return (
    <ReportSheetShell {...props}>
      <ErrorState
        variant="section"
        title="출결 보고 정보를 불러오지 못했어요"
        titleAs="h2"
        retryLabel="보고 다시 확인"
        onRetry={resetErrorBoundary}
      />
    </ReportSheetShell>
  );
}

/** 입력 폼과 시트 닫기 처리를 함께 소유하여 handler 등록 단계를 없앱니다. */
function AttendanceReportContent({
  recordOnce,
  step,
  onEditStep,
  onReasonStep,
  onTypeStep,
  onComplete,
  ...props
}: AttendanceReportSheetProps & {
  recordOnce: (key: 'reviewed' | 'formViewed' | 'typeCompleted') => boolean;
}) {
  const titleId = useId();
  const report = useAttendanceReport(onComplete);
  const client = useQueryClient();
  const reviewing = report.editing && step === 'entry';
  const sessionId = report.target?.sessionId;
  useEffect(() => {
    if (!props.open || !report.reportable || sessionId === undefined) {
      return undefined;
    }
    return observeAppForeground((foreground) => {
      if (!foreground) {
        return;
      }
      const key = reviewing ? 'reviewed' : 'formViewed';
      if (!recordOnce(key)) {
        return;
      }
      captureAnalyticsEvent(client, {
        name: reviewing ? 'attendance_report_reviewed' : 'attendance_report_form_viewed',
        properties: {
          session_id: String(sessionId),
          ...(!reviewing && { is_edit: report.editing }),
        },
      });
    });
  }, [client, props.open, recordOnce, report.editing, report.reportable, reviewing, sessionId]);
  const [submissionMessage, setSubmissionMessage] = useState('');
  const reasonCharacterCountId = useId();
  const typeErrorId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const form = useForm({
    defaultValues: report.initialValues,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    onSubmitInvalid: () =>
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]:is(input, textarea)')
        ?.focus(),
    onSubmit: ({ value }) => {
      setSubmissionMessage(report.submit(value) ?? '');
    },
  });

  if (!report.target) {
    return (
      <ReportSheetShell {...props} step={step}>
        <ReportSheetMessage message="이번 주에는 보고할 세션이 없어요." />
      </ReportSheetShell>
    );
  }
  if (!report.reportable) {
    return (
      <ReportSheetShell {...props} step={step}>
        <VStack gap="x5" className={sheetContainer}>
          <VStack gap="x1_5" width="full">
            <h2 className={sheetTitle} data-analytics-public>
              사전 출결 보고가 마감됐어요
            </h2>
            <p className={sheetDescription}>
              {report.target.name}은(는) {formatKoreanTime(report.target.startTime)}에 시작했어요.
            </p>
          </VStack>
          <ActionButton
            variant="brandSolid"
            size="large"
            className={sheetPrimaryButton}
            disabled
            data-analytics-public
          >
            확인
          </ActionButton>
        </VStack>
      </ReportSheetShell>
    );
  }

  async function handleNextStep() {
    if (report.pending) {
      return;
    }
    await form.validateField('types', 'submit');
    if (form.getFieldMeta('types')?.isValid) {
      if (sessionId !== undefined && recordOnce('typeCompleted')) {
        captureAnalyticsEvent(client, {
          name: 'attendance_report_step_completed',
          properties: { session_id: String(sessionId), is_edit: report.editing, step: 'type' },
        });
      }
      onReasonStep();
    } else {
      formRef.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!report.pending) {
      setSubmissionMessage('');
      void form.handleSubmit();
    }
  }

  const content = reviewing ? (
    <AttendanceReportSummary
      values={report.initialValues}
      submittedAt={report.submittedAt}
      titleId={titleId}
      onEdit={onEditStep}
    />
  ) : (
    <form
      className={`${sheetContainer} ${reportForm}`}
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
    >
      {step === 'entry' || step === 'type' ? (
        <VStack gap="x5" width="full">
          <VStack gap="x1_5" width="full">
            <h2 id={titleId} className={sheetTitle}>
              출결을 보고해 주세요
            </h2>
            <p className={sheetDescription}>미리 알려주시면 점수 차감이 줄어들어요.</p>
          </VStack>
          <form.Field
            name="types"
            validators={{ onDynamic: ({ value }) => validateReportType(value) }}
          >
            {(field) => {
              const error = field.state.meta.errors[0];
              return (
                <VStack as="fieldset" gap="x3" className={reportTypeGroup}>
                  <legend className={srOnly}>출결 유형</legend>
                  {REPORT_TYPES.map(({ value, label }) => (
                    <CheckSelectBox
                      key={value}
                      label={label}
                      layout="horizontal"
                      suffix={<CheckSelectBoxCheckmark />}
                      className={reportTypeOption}
                      checked={field.state.value.includes(value)}
                      disabled={report.pending}
                      inputProps={{
                        name: 'types',
                        value,
                        'aria-invalid': Boolean(error),
                        'aria-describedby': error ? typeErrorId : undefined,
                      }}
                      onCheckedChange={(checked) => {
                        let types = field.state.value.filter((type) => type !== value);
                        if (checked) {
                          types =
                            value === 'ABSENT'
                              ? [value]
                              : [...types.filter((type) => type !== 'ABSENT'), value];
                        }
                        field.handleChange(types);
                        field.setErrorMap({ onDynamic: undefined });
                        report.reset();
                        setSubmissionMessage('');
                      }}
                    />
                  ))}
                  {error ? (
                    <p id={typeErrorId} role="alert">
                      {error}
                    </p>
                  ) : null}
                </VStack>
              );
            }}
          </form.Field>
          <ActionButton
            variant="brandSolid"
            size="large"
            className={sheetPrimaryButton}
            type="button"
            onClick={() => void handleNextStep()}
            disabled={report.pending}
            data-analytics-public
          >
            다음
          </ActionButton>
        </VStack>
      ) : (
        <VStack gap="x5" width="full">
          <form.Subscribe selector={(state) => state.values.types}>
            {(types) => {
              const selected = REPORT_TYPES.filter(({ value }) => types.includes(value));
              return (
                <VStack gap="x1_5" width="full">
                  <h2 id={titleId} className={sheetTitle}>
                    {selected.map(({ label }) => label).join('·')} 사유를 입력해 주세요
                  </h2>
                  <p className={sheetDescription}>
                    [예시]{' '}
                    {selected.length === 2
                      ? '교통 체증으로 지각하고 코딩 테스트로 조퇴합니다.'
                      : selected[0]?.example}
                  </p>
                </VStack>
              );
            }}
          </form.Subscribe>
          <form.Field
            name="reason"
            validators={{
              onDynamic: ({ value }) => validateReportReason(value),
            }}
          >
            {(field) => {
              const error = field.state.meta.errors[0];
              return (
                <VStack gap="x2" width="full">
                  <TextField
                    size="large"
                    required
                    invalid={Boolean(error)}
                    errorMessage={error}
                    value={field.state.value}
                    onValueChange={({ value }) => {
                      field.handleChange(value);
                      report.reset();
                      setSubmissionMessage('');
                    }}
                  >
                    <TextFieldTextarea
                      name="reason"
                      aria-label="사유"
                      className={reportReasonTextarea}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && event.nativeEvent.isComposing) {
                          event.preventDefault();
                        }
                      }}
                      placeholder="사유를 입력해 주세요"
                      autoComplete="off"
                      enterKeyHint="done"
                      disabled={report.pending}
                      aria-describedby={reasonCharacterCountId}
                      onBlur={field.handleBlur}
                    />
                  </TextField>
                  <div className={reportReasonFooter} id={reasonCharacterCountId}>
                    <output className={reportCount}>
                      <span className={reportCountValue}>
                        {Array.from(field.state.value).length}
                      </span>
                      <span>/30</span>
                    </output>
                  </div>
                </VStack>
              );
            }}
          </form.Field>
          {report.error || submissionMessage ? (
            <p role="alert">{report.error || submissionMessage}</p>
          ) : null}
          <ActionButton
            variant="brandSolid"
            size="large"
            className={sheetPrimaryButton}
            data-ph-capture-attribute-ui_action="attendance_report_submit"
            type="submit"
            loading={report.pending}
            disabled={report.pending}
          >
            <span data-analytics-public>{report.editing ? '수정하기' : '제출하기'}</span>
          </ActionButton>
          <ActionButton
            type="button"
            variant="ghost"
            className={sheetSecondaryButton}
            disabled={report.pending}
            data-ph-capture-attribute-ui_action="attendance_report_previous"
            onClick={onTypeStep}
            data-analytics-public
          >
            이전
          </ActionButton>
        </VStack>
      )}
    </form>
  );

  return (
    <ReportSheetShell
      {...props}
      step={step}
      titleId={titleId}
      dismissible={!report.pending}
      onOpenChange={(open) => {
        if (!open) {
          if (report.pending) {
            return;
          }
          if (!reviewing) {
            report.recordAbandon(form.state.values.types, step === 'reason' ? 'reason' : 'type');
          }
        }
        props.onOpenChange?.(open);
      }}
    >
      {content}
    </ReportSheetShell>
  );
}

/** 제출한 보고 내용을 읽고 수정으로 이동하는 시트 본문입니다. */
export function AttendanceReportSummary({
  values,
  submittedAt,
  titleId,
  onEdit,
}: {
  values: AttendanceReportInput;
  submittedAt: string | null;
  titleId?: string;
  onEdit?: () => void;
}) {
  return (
    <VStack gap="x5" className={sheetContainer}>
      <VStack gap="x1_5" width="full">
        <h2 id={titleId} className={sheetTitle}>
          보고한 출결 사유예요
        </h2>
        <p className={sheetDescription}>세션 시작 전까지 다시 보고할 수 있어요.</p>
      </VStack>
      <VStack gap="x1_5" align="flex-start" className={reportSummary} data-analytics-private>
        <HStack gap="x1" align="center" flexWrap="wrap" className={reportSummaryMeta}>
          {REPORT_TYPES.filter(({ value }) => values.types.includes(value)).map(
            ({ value, label }) => (
              <span
                key={value}
                className={value === 'ABSENT' ? reportSummaryAbsent : reportSummaryTag}
              >
                {label}
              </span>
            ),
          )}
          {submittedAt && !Number.isNaN(Date.parse(submittedAt)) ? (
            <time dateTime={submittedAt} aria-label={formatExactTime(submittedAt)}>
              {formatRelativeTime(submittedAt)}
            </time>
          ) : null}
        </HStack>
        <p className={reportSummaryReason}>{values.reason || '등록된 사유가 없어요.'}</p>
      </VStack>
      <ActionButton
        type="button"
        variant="brandSolid"
        size="large"
        className={sheetPrimaryButton}
        onClick={onEdit}
      >
        다시 보고하기
      </ActionButton>
    </VStack>
  );
}

function formatRelativeTime(value: string): string {
  const elapsed = Math.max(0, Date.now() - Date.parse(value));
  if (elapsed < 60_000) {
    return '방금';
  }
  if (elapsed < 3_600_000) {
    return `${Math.floor(elapsed / 60_000)}분 전`;
  }
  if (elapsed < 86_400_000) {
    return `${Math.floor(elapsed / 3_600_000)}시간 전`;
  }
  return `${Math.floor(elapsed / 86_400_000)}일 전`;
}

function formatExactTime(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value));
}
