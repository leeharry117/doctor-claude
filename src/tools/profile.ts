import { z } from 'zod';
import {
  saveProfile,
  loadProfile,
  clearProfile,
  PatientProfileSchema,
  type PatientProfile
} from '../profile/manager.js';

export const SetPatientProfileSchema = PatientProfileSchema;

export type SetPatientProfileArgs = z.infer<typeof SetPatientProfileSchema>;

export async function setPatientProfile(args: SetPatientProfileArgs): Promise<string> {
  const profilePath = await saveProfile(args);
  return `Patient profile saved to ${profilePath}`;
}

export async function getPatientProfile(): Promise<PatientProfile | null> {
  return await loadProfile();
}

export async function deletePatientProfile(): Promise<string> {
  const cleared = await clearProfile();
  return cleared.length > 0
    ? `Patient profile deleted: ${cleared.join(', ')}`
    : 'No patient profile found';
}
