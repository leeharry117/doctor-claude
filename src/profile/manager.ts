import { z } from 'zod';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

export const PatientProfileSchema = z.object({
  age: z.number().min(0).max(150).optional(),
  weight: z.object({
    value: z.number().min(0),
    unit: z.enum(['kg', 'lbs'])
  }).optional(),
  height: z.object({
    value: z.number().min(0),
    unit: z.enum(['cm', 'in', 'ft'])
  }).optional(),
  sex: z.enum(['male', 'female', 'other']).optional(),
  chronicConditions: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  allergies: z.array(z.string()).optional(),
  surgicalHistory: z.array(z.string()).optional(),
  familyHistory: z.array(z.string()).optional(),
});

export type PatientProfile = z.infer<typeof PatientProfileSchema>;

const PROFILE_DIR = path.join(os.homedir(), '.doctor-claude');
const PROFILE_FILE = path.join(PROFILE_DIR, 'profile.json');

const LOCAL_PROFILE_FILES = [
  'patient-profile.json',
  '.doctor-claude-profile.json'
];

async function ensureProfileDir(): Promise<void> {
  try {
    await fs.mkdir(PROFILE_DIR, { recursive: true });
  } catch (error) {
    console.error('[Profile] Error creating profile directory:', error);
    throw new Error('Failed to create profile directory');
  }
}

// Everywhere a profile can live, in the order they are looked up.
function getProfilePaths(): string[] {
  return [
    ...LOCAL_PROFILE_FILES.map((filename) => path.join(process.cwd(), filename)),
    PROFILE_FILE,
  ];
}

// The profile in use. Loading and saving both ask here, so they always mean the same file.
async function findActiveProfile(): Promise<string> {
  for (const profilePath of getProfilePaths()) {
    try {
      await fs.access(profilePath);
      console.error(`[Profile] Using profile at: ${profilePath}`);
      return profilePath;
    } catch {
      continue;
    }
  }
  return PROFILE_FILE;
}

async function readProfile(profilePath: string): Promise<PatientProfile | null> {
  try {
    const data = await fs.readFile(profilePath, 'utf-8');
    const parsed = JSON.parse(data);
    // passthrough keeps fields we don't use, so saving never drops them from a hand-written file.
    return PatientProfileSchema.passthrough().parse(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    console.error('[Profile] Error loading profile:', error);
    throw new Error(`Failed to load profile from ${profilePath}`);
  }
}

/** Updates the given fields of the profile in use and returns the path it was saved to. */
export async function saveProfile(profile: PatientProfile): Promise<string> {
  const validated = PatientProfileSchema.parse(profile);
  const profilePath = await findActiveProfile();
  const existing = await readProfile(profilePath);

  if (profilePath === PROFILE_FILE) {
    await ensureProfileDir();
  }

  try {
    await fs.writeFile(profilePath, JSON.stringify({ ...existing, ...validated }, null, 2), 'utf-8');
    console.error(`[Profile] Profile saved to: ${profilePath}`);
    return profilePath;
  } catch (error) {
    console.error('[Profile] Error saving profile:', error);
    throw new Error(`Failed to save profile to ${profilePath}`);
  }
}

export async function loadProfile(): Promise<PatientProfile | null> {
  return readProfile(await findActiveProfile());
}

/** Deletes every profile that could be loaded and returns the paths that were removed. */
export async function clearProfile(): Promise<string[]> {
  const cleared: string[] = [];

  for (const profilePath of getProfilePaths()) {
    try {
      await fs.unlink(profilePath);
      console.error(`[Profile] Profile cleared: ${profilePath}`);
      cleared.push(profilePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        continue;
      }
      console.error('[Profile] Error clearing profile:', error);
      throw new Error(`Failed to clear profile at ${profilePath}`);
    }
  }

  return cleared;
}

export function formatProfileForPrompt(profile: PatientProfile | null): string {
  if (!profile) {
    return '';
  }

  const parts: string[] = [];

  if (profile.age !== undefined) {
    parts.push(`Age: ${profile.age} years`);
  }

  if (profile.sex) {
    parts.push(`Sex: ${profile.sex}`);
  }

  if (profile.weight) {
    parts.push(`Weight: ${profile.weight.value} ${profile.weight.unit}`);
  }

  if (profile.height) {
    parts.push(`Height: ${profile.height.value} ${profile.height.unit}`);
  }

  if (profile.chronicConditions && profile.chronicConditions.length > 0) {
    parts.push(`Chronic Conditions: ${profile.chronicConditions.join(', ')}`);
  }

  if (profile.medications && profile.medications.length > 0) {
    parts.push(`Current Medications: ${profile.medications.join(', ')}`);
  }

  if (profile.allergies && profile.allergies.length > 0) {
    parts.push(`Allergies: ${profile.allergies.join(', ')}`);
  }

  if (profile.surgicalHistory && profile.surgicalHistory.length > 0) {
    parts.push(`Surgical History: ${profile.surgicalHistory.join(', ')}`);
  }

  if (profile.familyHistory && profile.familyHistory.length > 0) {
    parts.push(`Family History: ${profile.familyHistory.join(', ')}`);
  }

  if (parts.length === 0) {
    return '';
  }

  return `\n\n**PATIENT PROFILE:**\n${parts.join('\n')}\n`;
}
