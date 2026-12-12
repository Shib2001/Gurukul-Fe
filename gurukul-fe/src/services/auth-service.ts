const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
if (!API_BASE_URL) {
  throw new Error("NEXT_PUBLIC_API_BASE_URL is required.");
}
const AUTH_PATH = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/auth`;
const API_V1_PATH = `${API_BASE_URL.replace(/\/$/, "")}/api/v1`;
const CLASSROOM_PATH = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/classroom`;
const PLANNER_PATH = `${API_BASE_URL.replace(/\/$/, "")}/api/v1/planner`;
const SESSION_KEY = "gurukul.auth.session";
const RESET_TOKEN_KEY = "gurukul.auth.reset-token";
const DEVELOPMENT_CODE_KEY = "gurukul.auth.development-code";
let loginWelcomePending = false;

export type Student = {
  id: string;
  roll_number: string;
  display_name: string;
  email: string;
  date_of_birth: string | null;
  grade_level: string | null;
  phone_number: string | null;
  liked_subjects: string[];
};

export type AuthSession = {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  student: Student;
};

type ApiEnvelope<T> = {
  status_code: number;
  message: string;
  data: T;
};

type ApiErrorEnvelope = {
  message?: string;
  detail?: string;
  errors?: Array<{ field?: string; message: string }>;
};

export type ClassroomSession = {
  id: string;
  subject: string;
  grade_level: string;
  teacher_name: string;
  teacher_id?: string;
  lesson_topic: string;
  lesson_position: number;
  interaction_state: string;
  status: string;
};

export type DashboardCurrentLesson = {
  session_id: string;
  subject_slug: string;
  subject_name: string;
  lesson_topic: string;
  lesson_position: number;
  summary: string;
  learned_at: string;
};

export type DashboardMarkPoint = {
  period_start: string;
  label: string;
  marks: number | null;
  assessment_count: number;
};

export type DashboardSubjectMarks = {
  subject_slug: string;
  subject_name: string;
  points: DashboardMarkPoint[];
};

export type DashboardMarks = {
  period: "weekly" | "monthly";
  subjects: DashboardSubjectMarks[];
  overall_average: number | null;
  overall_assessment_count: number;
};

export type AvailableSubject = {
  id: string;
  slug: string;
  name: string;
  description: string;
  teacher: {
    id: string;
    subject_id: string;
    display_name: string;
    description: string;
    min_grade: number;
    max_grade: number;
    supported_languages: string[];
    capabilities: string[];
  };
};

export type QuizAttemptQuestion = {
  id: string;
  position: number;
  question: string;
  options: Array<{ id: string; text: string }>;
  selected_option_id: string | null;
  is_answered: boolean;
};

export type QuizAttempt = {
  id: string;
  subject_id: string;
  subject_name: string;
  grade_level: number;
  status: string;
  question_count: number;
  duration_seconds: number;
  started_at: string;
  expires_at: string;
  server_time: string;
  is_expired: boolean;
  answered_count: number;
  score: number | null;
  questions: QuizAttemptQuestion[];
};

export type QuizRetakeResponse = {
  previous_attempt_id: string;
  attempt: QuizAttempt;
};

export type QuizAnswerResponse = {
  attempt_id: string;
  question_id: string;
  is_answered: boolean;
  attempt_completed: boolean;
  answered_count: number;
  question_count: number;
  score: number | null;
};

export type QuizQuestionHint = {
  attempt_id: string;
  question_id: string;
  hint: string;
};

export type QuizAttemptResultQuestion = {
  id: string;
  position: number;
  question: string;
  options: Array<{ id: string; text: string }>;
  selected_option_id: string | null;
  correct_option_id: string;
  is_correct: boolean | null;
  explanation: string;
  citations: Array<{
    source_id: string;
    document_id: string;
    document_title: string;
    page_number: number;
    lesson_title: string | null;
  }>;
};

export type QuizAttemptResults = {
  attempt_id: string;
  subject_id: string;
  subject_name: string;
  grade_level: number;
  status: string;
  completed_by_timeout: boolean;
  score: number | null;
  total_questions: number;
  answered_count: number;
  results: QuizAttemptResultQuestion[];
};

export type ClassroomCitation = {
  source_id: string;
  document_id: string;
  document_title: string;
  page_number: number;
  excerpt: string | null;
  lesson_title: string | null;
};

export type ClassroomMcqOption = {
  id: string;
  text: string;
};

export type ClassroomMcq = {
  id: string;
  question: string;
  options: ClassroomMcqOption[];
  status: string;
  selected_option_id: string | null;
  is_correct: boolean | null;
};

export type ClassroomMessage = {
  id: string;
  role: "student" | "teacher";
  content: string;
  citations: ClassroomCitation[];
  mcqs: ClassroomMcq[];
  lesson_topic: string | null;
  lesson_position: number;
};

export type ClassroomMcqAnswerResult = {
  mcq_id: string;
  is_correct: boolean;
  selected_option_id: string;
  explanation: string;
  quiz_completed: boolean;
  correct_answers: number;
  total_questions: number;
  next_lesson_topic: string | null;
  next_lesson_position: number | null;
};

export type PlannerTask = {
  id: string;
  title: string;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type PlannerTaskStatus = "all" | "active" | "completed";

export type PlannerCalendarEvent = {
  id: string;
  type: string;
  name: string;
  date: string;
  time: string | null;
  note: string;
  created_at: string;
  updated_at: string;
};

type ClassroomSubject = "Mathematics" | "Science" | "English";
export type ClassroomTeacherVoiceRole = "teacher" | "science_teacher" | "english_teacher";

export class AuthApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "AuthApiError";
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    accessToken?: string;
    basePath?: string;
    responseType?: "json" | "blob";
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const response = await fetch(`${options.basePath ?? AUTH_PATH}${path}`, {
    method: options.method ?? "POST",
    signal: options.signal,
    headers: {
      "Content-Type": "application/json",
      Accept: options.responseType === "blob" ? "audio/mpeg" : "application/json",
      ...(options.accessToken
        ? { Authorization: `Bearer ${options.accessToken}` }
        : {}),
    },
    ...(options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
  });

  if (response.status === 204) return undefined as T;
  if (response.ok && options.responseType === "blob") {
    return await response.blob() as T;
  }

  let payload: ApiEnvelope<T> | T | ApiErrorEnvelope;
  try {
    payload = await response.json();
  } catch {
    throw new AuthApiError(
      `The API returned an unreadable response (${response.status}).`,
      response.status,
    );
  }

  if (!response.ok) {
    const error = payload as ApiErrorEnvelope;
    const validationMessages = error.errors
      ?.map(({ field, message }) => `${field ? `${field}: ` : ""}${message}`)
      .join(" ");
    throw new AuthApiError(
      validationMessages || error.detail || error.message || "API request failed.",
      response.status,
    );
  }

  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

export function registerStudent(input: {
  display_name: string;
  date_of_birth: string;
  grade_level: number;
  liked_subjects: string[];
  phone_number: string;
  email: string;
  password: string;
}) {
  return request<{ message: string; email: string; roll_number: string; verification_code?: string }>(
    "/register",
    { body: input },
  );
}

export function verifyEmail(input: { identifier: string; code: string }) {
  return request<AuthSession>("/verify-email", { body: input });
}

export function resendVerificationCode(input: { identifier: string }) {
  return request<{ message: string; verification_code?: string }>(
    "/verify-email/resend",
    { body: input },
  );
}

export function loginStudent(input: { identifier: string; password: string }) {
  return request<AuthSession>("/login", { body: input });
}

export function requestPasswordReset(input: { identifier: string }) {
  return request<{ message: string; otp_code?: string }>(
    "/password-reset/request",
    { body: input },
  );
}

export function verifyPasswordReset(input: { identifier: string; code: string }) {
  return request<{ reset_token: string; expires_in_seconds: number }>(
    "/password-reset/verify",
    { body: input },
  );
}

export function confirmPasswordReset(input: {
  reset_token: string;
  new_password: string;
}) {
  return request<{ message: string }>("/password-reset/confirm", { body: input });
}

function getStoredSession(): { session: AuthSession; persistent: boolean } | null {
  if (typeof window === "undefined") return null;
  const stored =
    window.localStorage.getItem(SESSION_KEY) ??
    window.sessionStorage.getItem(SESSION_KEY);
  if (!stored) return null;

  try {
    return {
      session: JSON.parse(stored) as AuthSession,
      persistent: window.localStorage.getItem(SESSION_KEY) !== null,
    };
  } catch {
    clearAuthSession();
    throw new AuthApiError("Your saved sign-in session is invalid. Please sign in again.", 401);
  }
}

export function saveAuthSession(session: AuthSession, persistent = false) {
  if (typeof window === "undefined") return;
  clearAuthSession();
  const storage = persistent ? window.localStorage : window.sessionStorage;
  storage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function markLoginWelcomePending() {
  loginWelcomePending = true;
}

export function consumeLoginWelcomePending() {
  const isPending = loginWelcomePending;
  loginWelcomePending = false;
  return isPending;
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(SESSION_KEY);
}

let refreshRequest: Promise<AuthSession> | null = null;

export function refreshAuthSession(): Promise<AuthSession> {
  if (refreshRequest) return refreshRequest;

  const pendingRefresh = (async () => {
    const stored = getStoredSession();
    if (!stored) throw new AuthApiError("Please sign in again.", 401);

    try {
      const refreshed = await request<AuthSession>("/refresh", {
        body: { refresh_token: stored.session.refresh_token },
      });
      saveAuthSession(refreshed, stored.persistent);
      return refreshed;
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) clearAuthSession();
      throw error;
    }
  })();

  refreshRequest = pendingRefresh;
  return pendingRefresh.finally(() => {
    if (refreshRequest === pendingRefresh) refreshRequest = null;
  });
}

async function authenticatedRequest<T>(path: string, options: {
  method?: string;
  body?: unknown;
  basePath?: string;
  responseType?: "json" | "blob";
  signal?: AbortSignal;
} = {}): Promise<T> {
  const stored = getStoredSession();
  if (!stored) throw new AuthApiError("Please sign in again.", 401);

  try {
    return await request<T>(path, { ...options, accessToken: stored.session.access_token });
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error;
    const latestSession = getStoredSession();
    const accessToken = latestSession?.session.access_token === stored.session.access_token
      ? (await refreshAuthSession()).access_token
      : latestSession?.session.access_token;
    if (!accessToken) throw new AuthApiError("Please sign in again.", 401);
    return request<T>(path, { ...options, accessToken });
  }
}

async function getRequiredProfileGradeLevel() {
  const { grade_level } = await getCurrentStudent();
  const gradeLevel = Number(grade_level);
  if (!grade_level || !Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 10) {
    throw new AuthApiError("Set a valid grade from 1 to 10 in your profile before starting.", 400);
  }
  return gradeLevel;
}

export async function startClassroomSession(input: {
  subject: ClassroomSubject;
}) {
  const gradeLevel = await getRequiredProfileGradeLevel();
  return authenticatedRequest<ClassroomSession>("/sessions", {
    method: "POST",
    body: { ...input, grade_level: String(gradeLevel) },
    basePath: CLASSROOM_PATH,
  });
}

export function getAvailableSubjects() {
  return authenticatedRequest<AvailableSubject[]>("/subjects", {
    method: "GET",
    basePath: API_V1_PATH,
  });
}

export function getDashboardCurrentLessons(period: "weekly" | "monthly") {
  return authenticatedRequest<DashboardCurrentLesson[]>(
    `/dashboard/current-lessons?period=${encodeURIComponent(period)}`,
    { method: "GET", basePath: API_V1_PATH },
  );
}

export function getDashboardMarks(period: "weekly" | "monthly") {
  return authenticatedRequest<DashboardMarks>(
    `/dashboard/marks?period=${encodeURIComponent(period)}`,
    { method: "GET", basePath: API_V1_PATH },
  );
}

export async function startQuizAttempt(input: {
  subject_id: string;
  question_count: number;
}) {
  const gradeLevel = await getRequiredProfileGradeLevel();
  return authenticatedRequest<QuizAttempt>("/quiz/attempts", {
    method: "POST",
    body: { ...input, grade_level: gradeLevel },
    basePath: API_V1_PATH,
  });
}

export function getQuizAttempt(attemptId: string) {
  return authenticatedRequest<QuizAttempt>(
    `/quiz/attempts/${encodeURIComponent(attemptId)}`,
    { method: "GET", basePath: API_V1_PATH },
  );
}

export function submitQuizAttempt(
  attemptId: string,
  input: {
    answers: Array<{ question_id: string; option_id: string }>;
    timed_out: boolean;
  },
) {
  return authenticatedRequest<QuizAttemptResults>(
    `/quiz/attempts/${encodeURIComponent(attemptId)}/submit`,
    { method: "POST", body: input, basePath: API_V1_PATH },
  );
}

export function retakeQuizAttempt(attemptId: string, input: { question_count: number }) {
  return authenticatedRequest<QuizRetakeResponse>(
    `/quiz/attempts/${encodeURIComponent(attemptId)}/retake`,
    { method: "POST", body: input, basePath: API_V1_PATH },
  );
}

export function submitQuizAnswer(
  attemptId: string,
  input: { question_id: string; option_id: string },
) {
  return authenticatedRequest<QuizAnswerResponse>(
    `/quiz/attempts/${encodeURIComponent(attemptId)}/answers`,
    { method: "POST", body: input, basePath: API_V1_PATH },
  );
}

export function getQuizAttemptResults(attemptId: string) {
  return authenticatedRequest<QuizAttemptResults>(
    `/quiz/attempts/${encodeURIComponent(attemptId)}/results`,
    { method: "GET", basePath: API_V1_PATH },
  );
}

export function getQuizQuestionHint(attemptId: string, questionId: string) {
  return authenticatedRequest<QuizQuestionHint>(
    `/quiz/attempts/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/hint`,
    { method: "POST", basePath: API_V1_PATH },
  );
}

export function getClassroomSessionHistory(sessionId: string) {
  return authenticatedRequest<ClassroomMessage[]>(
    `/sessions/${encodeURIComponent(sessionId)}/history`,
    { method: "GET", basePath: CLASSROOM_PATH },
  );
}

export function sendClassroomMessage(
  sessionId: string,
  input: { message: string; idempotency_key: string },
) {
  return authenticatedRequest<ClassroomMessage>(
    `/sessions/${encodeURIComponent(sessionId)}/messages`,
    { method: "POST", body: input, basePath: CLASSROOM_PATH },
  );
}

async function getOpenRouterVoice(
  text: string,
  speechRole: "teacher" | "science_teacher" | "english_teacher" | "quiz" | "welcome",
  signal?: AbortSignal,
) {
  await getCurrentStudent();
  const stored = getStoredSession();
  if (!stored) throw new AuthApiError("Please sign in again.", 401);

  const response = await fetch("/api/classroom/voice", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${stored.session.access_token}`,
    },
    body: JSON.stringify({ text, speech_role: speechRole }),
    signal,
  });

  if (!response.ok) {
    let message = `Could not generate voice audio (HTTP ${response.status}).`;
    try {
      const payload = await response.json() as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // Keep the useful status-based error when the route returns no JSON.
    }
    throw new AuthApiError(message, response.status);
  }

  return response.blob();
}

export function getClassroomTeacherVoice(
  text: string,
  speechRole: ClassroomTeacherVoiceRole = "teacher",
  signal?: AbortSignal,
) {
  return getOpenRouterVoice(text, speechRole, signal);
}

export function getQuizNarrationVoice(text: string, signal?: AbortSignal) {
  return getOpenRouterVoice(text, "quiz", signal);
}

export function getLoginWelcomeVoice(text: string, signal?: AbortSignal) {
  return getOpenRouterVoice(text, "welcome", signal);
}

export function answerClassroomMcq(
  sessionId: string,
  mcqId: string,
  input: { option_id: string; idempotency_key: string },
) {
  return authenticatedRequest<ClassroomMcqAnswerResult>(
    `/sessions/${encodeURIComponent(sessionId)}/mcq/${encodeURIComponent(mcqId)}/answers`,
    { method: "POST", body: input, basePath: CLASSROOM_PATH },
  );
}

export function getPlannerTasks(status: PlannerTaskStatus = "all") {
  return authenticatedRequest<PlannerTask[]>(
    `/tasks?status=${encodeURIComponent(status)}`,
    { method: "GET", basePath: PLANNER_PATH },
  );
}

export function createPlannerTask(input: { title: string }) {
  return authenticatedRequest<PlannerTask>("/tasks", {
    method: "POST",
    body: input,
    basePath: PLANNER_PATH,
  });
}

export function updatePlannerTask(
  taskId: string,
  input: { title: string; is_completed: boolean },
) {
  return authenticatedRequest<PlannerTask>(
    `/tasks/${encodeURIComponent(taskId)}`,
    { method: "PATCH", body: input, basePath: PLANNER_PATH },
  );
}

export function deletePlannerTask(taskId: string) {
  return authenticatedRequest<void>(
    `/tasks/${encodeURIComponent(taskId)}`,
    { method: "DELETE", basePath: PLANNER_PATH },
  );
}

export function getPlannerCalendarEvents(startDate?: string, endDate?: string) {
  const query = new URLSearchParams();
  if (startDate) query.set("start_date", startDate);
  if (endDate) query.set("end_date", endDate);
  const search = query.toString();
  return authenticatedRequest<PlannerCalendarEvent[]>(
    `/calendar-items${search ? `?${search}` : ""}`,
    { method: "GET", basePath: PLANNER_PATH },
  );
}

export function createPlannerCalendarEvent(input: {
  type: string;
  name: string;
  date: string;
  time: string;
  note: string;
}) {
  return authenticatedRequest<PlannerCalendarEvent>("/calendar-items", {
    method: "POST",
    body: input,
    basePath: PLANNER_PATH,
  });
}

export function getCurrentStudent() {
  return authenticatedRequest<Student>("/me", { method: "GET" });
}

export function updateCurrentStudent(input: {
  display_name?: string;
  date_of_birth?: string;
  grade_level?: number;
  liked_subjects?: string[];
  phone_number?: string;
}) {
  return authenticatedRequest<Student>("/me", { method: "PATCH", body: input });
}

export async function logoutStudent() {
  const stored = getStoredSession();
  if (!stored) return;
  try {
    await request<{ message: string }>("/logout", {
      body: { refresh_token: stored.session.refresh_token },
    });
  } finally {
    clearAuthSession();
  }
}

export function savePasswordResetToken(token: string) {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(RESET_TOKEN_KEY, token);
  }
}

export function getPasswordResetToken() {
  return typeof window === "undefined"
    ? null
    : window.sessionStorage.getItem(RESET_TOKEN_KEY);
}

export function clearPasswordResetToken() {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(RESET_TOKEN_KEY);
  }
}

export function saveDevelopmentCode(code: string | undefined) {
  if (typeof window === "undefined") return;
  if (code) window.sessionStorage.setItem(DEVELOPMENT_CODE_KEY, code);
  else window.sessionStorage.removeItem(DEVELOPMENT_CODE_KEY);
  window.dispatchEvent(new Event("auth-development-code"));
}

export function getDevelopmentCode() {
  return typeof window === "undefined"
    ? ""
    : window.sessionStorage.getItem(DEVELOPMENT_CODE_KEY) ?? "";
}

export function clearDevelopmentCode() {
  saveDevelopmentCode(undefined);
}
