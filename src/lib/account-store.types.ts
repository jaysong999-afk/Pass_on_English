import type {
  AccountType,
  CefrLevel,
  CountryCode,
  CoursePurpose,
  PaymentStatus,
  RegistrationStatus,
  VideoPlatform,
  StudentGender,
} from "@/types";

export interface RegisterAccountInput {
  accountType: AccountType;
  fullName: string;
  email: string;
  phone: string;
  country: CountryCode;
  learnerFullName: string;
  learnerEnglishName: string;
  learnerDateOfBirth: string;
  learnerGender: StudentGender;
  videoPlatforms: VideoPlatform[];
  purposes: CoursePurpose[];
  interestsHobbies?: string | null;
}

export interface AddLearnerInput {
  fullName: string;
  englishName: string;
  dateOfBirth: string;
  purposes: CoursePurpose[];
  interestsHobbies?: string | null;
}

export interface LearnerSurveyInput {
  englishLevel: CefrLevel;
  purposes: CoursePurpose[];
  surveyNotes?: string;
}

export interface BookTrialInput {
  scheduledAt: string;
  trialLessonId: string;
  durationMinutes?: number;
}

export type { PaymentStatus, RegistrationStatus };
