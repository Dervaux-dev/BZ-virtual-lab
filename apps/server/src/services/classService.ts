import { randomInt } from 'node:crypto'
import { HttpError } from '../lib/errors'
import type { AssignmentCreateInput, ClassCreateInput, LabRunInput } from '../lib/schemas'
import { getStore } from '../store'
import type {
  AssignmentSubmission,
  ClassAssignment,
  ClassDetail,
  LabRun,
  StudentAssignment,
  TeachingClass,
} from '../store/types'
import type { User } from '../types/domain'
import { toPublicUser } from './authService'

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const JOIN_CODE_LENGTH = 6

function generateJoinCode(): string {
  let code = ''
  for (let index = 0; index < JOIN_CODE_LENGTH; index += 1) {
    code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)]
  }
  return code
}

async function createUniqueJoinCode(): Promise<string> {
  const store = getStore()
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateJoinCode()
    if (!(await store.classes.findByJoinCode(code))) return code
  }
  throw new HttpError(503, 'Could not allocate a class code. Try again.', 'CODE_UNAVAILABLE')
}

function requireTeacher(user: User): string {
  if (user.role !== 'teacher' || !user.schoolName) {
    throw new HttpError(403, 'Teacher access required', 'FORBIDDEN')
  }
  return user.schoolName
}

export async function createClass(user: User, input: ClassCreateInput): Promise<TeachingClass> {
  const schoolName = requireTeacher(user)
  return getStore().classes.create({
    schoolName,
    name: input.name,
    subject: input.subject,
    teacherId: user.id,
    teacherName: user.name,
    joinCode: await createUniqueJoinCode(),
  })
}

export async function listClasses(user: User): Promise<TeachingClass[]> {
  const store = getStore()
  if (user.role === 'teacher') return store.classes.listByTeacher(user.id)
  if (user.role === 'student') return store.classes.listByStudent(user.id)
  return []
}

export async function getClassDetail(user: User, classId: string): Promise<ClassDetail> {
  const detail = await getStore().classes.detail(classId)
  if (!detail) throw new HttpError(404, 'Class not found', 'NOT_FOUND')
  if (detail.class.teacherId !== user.id) {
    throw new HttpError(403, 'You do not teach this class', 'FORBIDDEN')
  }
  return detail
}

/**
 * Students in the signed-in teacher's school. Only these accounts can be
 * assigned to a class; students never join a class on their own.
 */
export async function listSchoolStudents(user: User): Promise<User[]> {
  const schoolName = requireTeacher(user)
  const students = await getStore().users.listBySchool(schoolName, 'student')
  return students.map(toPublicUser)
}

export async function addStudentToClass(
  user: User,
  classId: string,
  studentId: string,
): Promise<ClassDetail> {
  const schoolName = requireTeacher(user)
  const store = getStore()
  const teachingClass = await store.classes.findById(classId)
  if (!teachingClass) throw new HttpError(404, 'Class not found', 'NOT_FOUND')
  if (teachingClass.teacherId !== user.id) {
    throw new HttpError(403, 'You do not teach this class', 'FORBIDDEN')
  }
  const student = await store.users.findById(studentId)
  if (!student || student.role !== 'student' || student.schoolName !== schoolName) {
    throw new HttpError(404, 'Student not found in this school', 'STUDENT_NOT_FOUND')
  }
  await store.classes.addMember(classId, studentId)
  const detail = await store.classes.detail(classId)
  if (!detail) throw new HttpError(404, 'Class not found', 'NOT_FOUND')
  return detail
}

export async function createAssignment(
  user: User,
  classId: string,
  input: AssignmentCreateInput,
): Promise<ClassAssignment> {
  requireTeacher(user)
  const store = getStore()
  const teachingClass = await store.classes.findById(classId)
  if (!teachingClass) throw new HttpError(404, 'Class not found', 'NOT_FOUND')
  if (teachingClass.teacherId !== user.id) {
    throw new HttpError(403, 'You do not teach this class', 'FORBIDDEN')
  }
  return store.assignments.create({
    classId,
    teacherId: user.id,
    title: input.title,
    instructions: input.instructions,
    subject: input.subject ?? teachingClass.subject,
    dueAt: input.dueAt ?? null,
  })
}

export async function listStudentAssignments(user: User): Promise<StudentAssignment[]> {
  if (user.role !== 'student') return []
  return getStore().assignments.listForStudent(user.id)
}

export async function submitAssignment(
  user: User,
  assignmentId: string,
  note: string,
): Promise<AssignmentSubmission> {
  if (user.role !== 'student') {
    throw new HttpError(403, 'Only students can submit a task', 'FORBIDDEN')
  }
  const store = getStore()
  const assignment = await store.assignments.findById(assignmentId)
  if (!assignment) throw new HttpError(404, 'Task not found', 'NOT_FOUND')
  if (!(await store.classes.isMember(assignment.classId, user.id))) {
    throw new HttpError(403, 'You have not been assigned to this class', 'FORBIDDEN')
  }
  const hasRun = await store.activity.hasRunSince(
    user.id,
    assignment.subject,
    assignment.createdAt,
  )
  if (!hasRun) {
    throw new HttpError(
      409,
      'Run a lab experiment in this subject before submitting this task.',
      'LAB_RUN_REQUIRED',
    )
  }
  return store.assignments.submit(assignmentId, user.id, note)
}

export async function recordLabRun(user: User, input: LabRunInput): Promise<LabRun> {
  if (user.role !== 'student') {
    throw new HttpError(403, 'Only students record lab activity', 'FORBIDDEN')
  }
  return getStore().activity.recordRun(user.id, input.subject, input.experimentName)
}
