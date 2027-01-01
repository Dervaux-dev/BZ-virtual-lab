import { getStore } from './src/store'
import { toPublicUser } from './src/services/authService'
import {
  addStudentToClass,
  createAssignment,
  createClass,
  listClasses,
  listSchoolStudents,
  listStudentAssignments,
  recordLabRun,
  submitAssignment,
} from './src/services/classService'

function assert(condition: boolean, label: string): void {
  if (!condition) throw new Error(`FAIL: ${label}`)
  console.log(`PASS: ${label}`)
}

async function main(): Promise<void> {
  const store = getStore()
  const teacher = await store.users.create({
    name: 'Teacher One',
    email: 'teacher@test.local',
    passwordHash: 'x',
    role: 'teacher',
    subjects: ['chemistry'],
    schoolName: 'Test School',
  })
  const studentA = await store.users.create({
    name: 'Student A',
    email: 'a@test.local',
    passwordHash: 'x',
    role: 'student',
    subjects: [],
    schoolName: 'Test School',
  })
  const studentB = await store.users.create({
    name: 'Student B',
    email: 'b@test.local',
    passwordHash: 'x',
    role: 'student',
    subjects: [],
    schoolName: 'Test School',
  })
  const outsider = await store.users.create({
    name: 'Outsider',
    email: 'o@other.local',
    passwordHash: 'x',
    role: 'student',
    subjects: [],
    schoolName: 'Other School',
  })

  const teacherUser = toPublicUser(teacher)
  const studentAUser = toPublicUser(studentA)
  const studentBUser = toPublicUser(studentB)

  const teachingClass = await createClass(teacherUser, {
    name: 'S2 Chemistry A',
    subject: 'chemistry',
  })
  assert(Boolean(teachingClass.joinCode), 'class created with a join code')

  const schoolStudents = await listSchoolStudents(teacherUser)
  assert(
    schoolStudents.some((s) => s.id === studentA.id) &&
      schoolStudents.some((s) => s.id === studentB.id) &&
      !schoolStudents.some((s) => s.id === outsider.id),
    'teacher lists only same-school students',
  )

  let outsiderRejected = false
  try {
    await addStudentToClass(teacherUser, teachingClass.id, outsider.id)
  } catch {
    outsiderRejected = true
  }
  assert(outsiderRejected, 'teacher cannot assign a student from another school')

  const detail = await addStudentToClass(teacherUser, teachingClass.id, studentA.id)
  assert(detail.members.length === 1, 'teacher assigned Student A to the class')

  assert(
    (await listClasses(studentAUser)).length === 1,
    'assigned student sees the class',
  )
  assert(
    (await listClasses(studentBUser)).length === 0,
    'unassigned student sees no classes',
  )

  const assignment = await createAssignment(teacherUser, teachingClass.id, {
    title: 'Neutralise an acid',
    instructions: 'Use the bench',
    dueAt: null,
  })

  assert(
    (await listStudentAssignments(studentAUser)).length === 1,
    'assigned student sees the task',
  )
  assert(
    (await listStudentAssignments(studentBUser)).length === 0,
    'unassigned student sees no tasks',
  )

  let blocked = false
  try {
    await submitAssignment(studentAUser, assignment.id, '')
  } catch (error) {
    blocked = (error as { code?: string }).code === 'LAB_RUN_REQUIRED'
  }
  assert(blocked, 'submission blocked until a lab run is recorded')

  await recordLabRun(studentAUser, { subject: 'chemistry', experimentName: 'Acid + base' })
  const submission = await submitAssignment(studentAUser, assignment.id, 'done')
  assert(Boolean(submission.submittedAt), 'submission accepted after a lab run')

  let outsiderBlocked = false
  try {
    await submitAssignment(studentBUser, assignment.id, '')
  } catch (error) {
    outsiderBlocked = (error as { code?: string }).code === 'FORBIDDEN'
  }
  assert(outsiderBlocked, 'non-member cannot submit the task')

  const finalAssignments = await listStudentAssignments(studentAUser)
  assert(
    finalAssignments[0]?.submittedAt === submission.submittedAt,
    'student assignment reflects the submission',
  )

  console.log('\nAll class-flow smoke checks passed.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
