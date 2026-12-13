
import { useState, useEffect, type FormEvent, type ReactNode } from 'react'
import {
  LayoutDashboard,
  BookOpen,
  CalendarCheck,
  Settings,
  Plus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import {
  getCourses,
  getAttendance,
  saveAttendance as saveAttendanceAPI,
  createCourse,
  updateCourse,
  deleteCourse as deleteCourseAPI,
  deleteAttendanceForDate,

} from './api'

type Course = {
  id: number
  name: string
  code: string
  credits: string
}
type Lecture = {
  id: number
  courseId: number
  date: string
  status: 'Present' | 'Absent'
}
function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [courses, setCourses] = useState<Course[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)

  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [credits, setCredits] = useState('')
  const [historyRecords, setHistoryRecords] = useState<Lecture[]>([])
  const [historyCourseFilter, setHistoryCourseFilter] = useState('all')
  const [historyStartDate, setHistoryStartDate] = useState('')
  const [historyEndDate, setHistoryEndDate] = useState('')

function getLocalDate() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const [selectedDate, setSelectedDate] = useState(getLocalDate())

const [draft, setDraft] = useState<Lecture[]>([])
useEffect(() => {
  const interval = setInterval(() => {
    setSelectedDate(getLocalDate())
  }, 60000)

  return () => clearInterval(interval)
}, [])
useEffect(() => {
  getCourses()
    .then(setCourses)
    .catch(error => {
      console.error('Failed to load courses:', error)
    })
}, [])

useEffect(() => {
  getAttendance()
    .then((records: Lecture[]) => {
      setHistoryRecords(records)
    })
    .catch(error => {
      console.error('Failed to load attendance history:', error)
    })
}, [])

useEffect(() => {
  const recordsForDate = historyRecords
    .filter(record => record.date === selectedDate)
    .map(record => ({ ...record }))

  setDraft(recordsForDate)
}, [historyRecords, selectedDate])
const totalLectures = historyRecords.length

const attendedLectures = historyRecords.filter(
  item => item.status === 'Present'
).length
const courseStats = courses.map(course => {
  const records = historyRecords.filter(
    item => item.courseId === course.id
  )

  const total = records.length

  const present = records.filter(
    item => item.status === 'Present'
  ).length

  const absent = records.filter(
    item => item.status === 'Absent'
  ).length

  const percentage = total > 0
    ? Math.round((present / total) * 100)
    : 0
 
  return {
    ...course,
    total,
    present,
    absent,
    percentage,
  }
})



const overallPercentage = totalLectures === 0
  ? 0
  : Math.round((attendedLectures / totalLectures) * 100)

  function resetForm() {
    setName('')
    setCode('')
    setCredits('')
    setEditingId(null)
    setShowForm(false)
  }

  function editCourse(course: Course) {
    setName(course.name)
    setCode(course.code)
    setCredits(course.credits)
    setEditingId(course.id)
    setShowForm(true)
  }

async function deleteCourse(id: number) {
  if (window.confirm('Are you sure you want to delete this course?')) {
    try {
      await deleteCourseAPI(id)

      const updatedCourses = await getCourses()
      setCourses(updatedCourses)

    } catch (error) {
      console.error('Failed to delete course:', error)
      alert('Failed to delete course. Please try again.')
    }
  }
}

function addLecture(courseId: number, status: 'Present' | 'Absent') {
  setDraft(current => [
    ...current.filter(item => item.courseId !== courseId),
    {
      id: Date.now() + Math.random(),
      courseId,
      date: selectedDate,
      status,
    },
  ])
}
async function saveAttendance() {
  try {
    await saveAttendanceAPI(
      selectedDate,
      draft.map(item => ({
        courseId: item.courseId,
        status: item.status,
      }))
    )

    const records: Lecture[] = await getAttendance()

    setHistoryRecords(records)

    setDraft(
      records.filter(record => record.date === selectedDate)
    )

    alert('Attendance saved successfully!')
  } catch (error) {
    console.error('Failed to save attendance:', error)
    alert('Failed to save attendance. Please try again.')
  }
}

function removeLecture(id: number) {
  setDraft(current => current.filter(item => item.id !== id))
}

async function handleDeleteDay(date: string) {
  if (!window.confirm(
    `Delete ALL attendance records for ${date}? This cannot be undone.`
  )) return

  try {
    await deleteAttendanceForDate(date)

    const records: Lecture[] = await getAttendance()
    setHistoryRecords(records)

    alert('Attendance records for this day deleted successfully.')
  } catch (error) {
    console.error('Failed to delete daily attendance:', error)
    alert('Failed to delete attendance. Please try again.')
  }
}

async function handleSubmit(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()

  if (!name.trim() || !code.trim()) return

  try {
    if (editingId !== null) {
      await updateCourse(editingId, {
        name: name.trim(),
        code: code.trim(),
        credits,
      })
    } else {
      await createCourse({
        name: name.trim(),
        code: code.trim(),
        credits,
      })
    }

    const updatedCourses = await getCourses()
    setCourses(updatedCourses)

    resetForm()
  } catch (error) {
    console.error('Failed to save course:', error)
    alert('Failed to save course. Please try again.')
  }
}

const filteredHistoryRecords = historyRecords
  .filter(record => {
    const matchesCourse =
      historyCourseFilter === 'all' ||
      record.courseId === Number(historyCourseFilter)

    const matchesStartDate =
      !historyStartDate || record.date >= historyStartDate

    const matchesEndDate =
      !historyEndDate || record.date <= historyEndDate

    return matchesCourse && matchesStartDate && matchesEndDate
  })
  .sort((a, b) => b.date.localeCompare(a.date))

const groupedHistoryRecords = filteredHistoryRecords.reduce<
  Record<string, Lecture[]>
>((groups, record) => {
  if (!groups[record.date]) {
    groups[record.date] = []
  }

  groups[record.date].push(record)
  return groups
}, {})

const historyDates = Object.keys(groupedHistoryRecords)
  .sort((a, b) => b.localeCompare(a))
  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-zinc-800 bg-zinc-950 p-6 md:block">
       <h1 className="text-xl font-bold tracking-tight">
        Still<span className="text-red-500">Absent.</span>
      </h1>

          <p className="mt-2 text-xs text-zinc-400">
             Every Class Counts (Unfortunately)
          </p>

        <nav className="mt-12 space-y-2">
          <NavItem
            icon={<LayoutDashboard size={18} />}
            label="Dashboard"
            active={activePage === 'Dashboard'}
            onClick={() => setActivePage('Dashboard')}
          />
          <NavItem
            icon={<BookOpen size={18} />}
            label="Courses"
            active={activePage === 'Courses'}
            onClick={() => setActivePage('Courses')}
          />
          <NavItem
            icon={<CalendarCheck size={18} />}
            label="Attendance"
            active={activePage === 'Attendance'}
            onClick={() => setActivePage('Attendance')}
          />
          <NavItem
            icon={<CalendarCheck size={18} />}
            label="History"
            active={activePage === 'History'}
            onClick={() => setActivePage('History')}
          />
          <NavItem
            icon={<Settings size={18} />}
            label="Settings"
            active={activePage === 'Settings'}
            onClick={() => setActivePage('Settings')}
          />
        </nav>

        <p className="absolute bottom-6 text-xs text-zinc-600">
          Lecture Attendance Tracker
        </p>
      </aside>

      <main className="p-6 md:ml-64 md:p-10">
        {activePage === 'Dashboard' && (
          <>
            <PageHeader
              title="Dashboard"
              subtitle="Keep track of your academic attendance."
            />

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Total Courses" value={String(courses.length)} />
              <StatCard title="Total Lectures" value={String(totalLectures)} />
              <StatCard title="Present" value={String(attendedLectures)} />
              <StatCard title="Overall Attendance" value={`${overallPercentage}%`} />
            </section>
            <section className="mt-8">
  <h2 className="mb-4 text-lg font-semibold">
    Course-wise Attendance
  </h2>

  {courseStats.length === 0 ? (
    <EmptyState message="No courses available yet." />
  ) : (
    <div className="space-y-4">
      {courseStats.map(course => (
        <div
          key={course.id}
          className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-semibold">{course.name}</h3>
              <p className="text-sm text-zinc-500">
                {course.code}
              </p>
            </div>

            <span className="text-lg font-semibold text-red-400">
              {course.percentage}%
            </span>
          </div>

          <div className="mb-3 h-2 overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-red-500 transition-all"
              style={{ width: `${course.percentage}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
            <span>Total: {course.total}</span>
            <span className="text-emerald-400">
              Present: {course.present}
            </span>
            <span className="text-red-400">
              Absent: {course.absent}
            </span>
          </div>
        </div>
      ))}
    </div>
  )}
</section>


          </>
        )}

        {activePage === 'Courses' && (
          <>
            <PageHeader
              title="Courses"
              subtitle="Manage your courses for the current semester."
            />

            <div className="mb-6 flex justify-end">
              <button
                onClick={() => {
                  resetForm()
                  setShowForm(true)
                }}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium hover:bg-red-500"
              >
                <Plus size={18} />
                Add Course
              </button>
            </div>

            {showForm && (
              <form
                onSubmit={handleSubmit}
                className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
              >
                <div className="mb-5 flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    {editingId !== null ? 'Edit Course' : 'Add New Course'}
                  </h3>
                  <button type="button" onClick={resetForm}>
                    <X size={20} className="text-zinc-400" />
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <FormField label="Course Name">
                    <input
                      required
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Structural Analysis"
                      className="field"
                    />
                  </FormField>

                  <FormField label="Course Code">
                    <input
                      required
                      value={code}
                      onChange={e => setCode(e.target.value)}
                      placeholder="CE 2201"
                      className="field"
                    />
                  </FormField>

                  <FormField label="Credit Hours (Optional)">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={credits}
                      onChange={e => setCredits(e.target.value)}
                      placeholder="3.0"
                      className="field"
                    />
                  </FormField>
                </div>

                <div className="mt-6 flex gap-3">
                  <button
                    type="submit"
                    className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium hover:bg-red-500"
                  >
                    {editingId !== null ? 'Save Changes' : 'Add Course'}
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50">
              <div className="border-b border-zinc-800 p-5">
                <h3 className="font-semibold">Your Courses</h3>
                <p className="mt-1 text-sm text-zinc-500">
                  {courses.length} course{courses.length !== 1 ? 's' : ''} added
                </p>
              </div>

              {courses.length === 0 ? (
                <EmptyState message="No courses yet. Click Add Course to add your first subject." />
              ) : (
                <div className="divide-y divide-zinc-800">
                  {courses.map((course, index) => (
                    <div
                      key={course.id}
                      className="flex items-center justify-between gap-4 p-5"
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-sm font-semibold text-red-400">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{course.name}</p>
                          <p className="mt-1 text-sm text-zinc-500">
                            {course.code}
                            {course.credits && ` · ${course.credits} credits`}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <button
                          onClick={() => editCourse(course)}
                          title="Edit course"
                          className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          onClick={() => deleteCourse(course.id)}
                          title="Delete course"
                          className="rounded-lg p-2 text-zinc-400 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activePage === 'Attendance' && (
          <>
            <PageHeader
              title="Attendance"
              subtitle="Record your daily lecture attendance."
            />

            <section className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <label className="text-sm text-zinc-400">
                Select date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="field"
              />
            </section>

            {courses.length === 0 ? (
              <EmptyState message="No courses added. Add courses first to record attendance." />
            ) : (
              <div className="space-y-4">
                {courses.map(course => {
                  const lectures = draft.filter(
                    item => item.courseId === course.id
                  )

                  return (
                    <section
                      key={course.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5"
                    >
                      <h3 className="font-semibold">{course.name}</h3>
                      <p className="mb-4 mt-1 text-sm text-zinc-500">
                        {course.code}
                      </p>

                      <div className="mb-4 flex gap-2">
                        <button
                          onClick={() => addLecture(course.id, 'Present')}
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm hover:bg-emerald-500"
                        >
                          + Present
                        </button>

                        <button
                          onClick={() => addLecture(course.id, 'Absent')}
                          className="rounded-lg bg-red-600 px-4 py-2 text-sm hover:bg-red-500"
                        >
                          + Absent
                        </button>
                      </div>

                      {lectures.map((lecture, index) => (
                        <div
                          key={lecture.id}
                          className="mb-2 flex items-center justify-between rounded-lg bg-zinc-800 p-3"
                        >
                          <span className="text-sm">
                            Lecture {index + 1}
                          </span>

                          <div className="flex items-center gap-3">
                            <span className={
                              lecture.status === 'Present'
                                ? 'text-sm text-emerald-400'
                                : 'text-sm text-red-400'
                            }>
                              {lecture.status}
                            </span>

                            <button
                              onClick={() => removeLecture(lecture.id)}
                              className="text-zinc-400 hover:text-red-400"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      ))}

                      {lectures.length === 0 && (
                        <p className="text-sm text-zinc-500">
                          No lectures recorded for this date.
                        </p>
                      )}
                    </section>
                  )
                })}
              </div>
            )}

            <button
              onClick={saveAttendance}
              className="mt-6 rounded-lg bg-red-600 px-6 py-3 font-medium hover:bg-red-500"
            >
              Save Attendance
            </button>
          </>
        )}

{activePage === 'History' && (
  <>
    <PageHeader
      title="Attendance History"
      subtitle="Review your previous attendance records."
    />

    {/* Filters */}
    <section className="mb-6 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
      <h3 className="mb-4 font-semibold">Filter Records</h3>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm text-zinc-400">
          Course
          <select
            value={historyCourseFilter}
            onChange={e => setHistoryCourseFilter(e.target.value)}
            className="field mt-2"
          >
            <option value="all">All Courses</option>
            {courses.map(course => (
              <option key={course.id} value={String(course.id)}>
                {course.name}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-zinc-400">
          From Date
          <input
            type="date"
            value={historyStartDate}
            onChange={e => setHistoryStartDate(e.target.value)}
            className="field mt-2"
          />
        </label>

        <label className="text-sm text-zinc-400">
          To Date
          <input
            type="date"
            value={historyEndDate}
            onChange={e => setHistoryEndDate(e.target.value)}
            className="field mt-2"
          />
        </label>
      </div>

      <button
        onClick={() => {
          setHistoryCourseFilter('all')
          setHistoryStartDate('')
          setHistoryEndDate('')
        }}
        className="mt-4 text-sm text-red-400 hover:text-red-300"
      >
        Clear Filters
      </button>
    </section>

    {/* History Records */}
    {historyDates.length === 0 ? (
      <EmptyState message="No attendance records found for these filters." />
    ) : (
      <div className="space-y-6">
        {historyDates.map(date => {
          const records = groupedHistoryRecords[date]

          const present = records.filter(
            record => record.status === 'Present'
          ).length

          const absent = records.filter(
            record => record.status === 'Absent'
          ).length

          const percentage = Math.round(
            (present / records.length) * 100
          )

          const [year, month, day] = date.split('-').map(Number)

          const formattedDate = new Date(
            year, month - 1, day
          ).toLocaleDateString('en-GB', {
            weekday: 'long',
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          })

          return (
            <section
              key={date}
              className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50"
            >
              {/* Date Heading */}
              {/* Date Heading */}
<div className="border-b border-zinc-800 p-5">
  <div className="flex items-center justify-between gap-3">
    <h3 className="font-semibold">
      {formattedDate}
    </h3>

    <button
      onClick={() => handleDeleteDay(date)}
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10"
      title="Delete all attendance records for this day"
    >
      <Trash2 size={16} />
      Delete Day
    </button>
  </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Daily attendance summary
                </p>

                {/* Daily Statistics */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg bg-zinc-800 p-3">
                    <p className="text-xs text-zinc-400">Lectures</p>
                    <p className="mt-1 text-xl font-semibold">
                      {records.length}
                    </p>
                  </div>

                  <div className="rounded-lg bg-zinc-800 p-3">
                    <p className="text-xs text-zinc-400">Present</p>
                    <p className="mt-1 text-xl font-semibold text-emerald-400">
                      {present}
                    </p>
                  </div>

                  <div className="rounded-lg bg-zinc-800 p-3">
                    <p className="text-xs text-zinc-400">Absent</p>
                    <p className="mt-1 text-xl font-semibold text-red-400">
                      {absent}
                    </p>
                  </div>

                  <div className="rounded-lg bg-zinc-800 p-3">
                    <p className="text-xs text-zinc-400">Attendance</p>
                    <p className="mt-1 text-xl font-semibold">
                      {percentage}%
                    </p>
                  </div>
                </div>
              </div>

              {/* Course Records */}
              <div className="divide-y divide-zinc-800">
                {records.map(record => {
                  const course = courses.find(
                    item => item.id === record.courseId
                  )

                  return (
                    <div
                      key={record.id}
                      className="flex items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <h4 className="text-sm font-medium">
                          {course?.name || 'Unknown Course'}
                        </h4>
                        <p className="mt-1 text-xs text-zinc-500">
                          {course?.code || '—'}
                        </p>
                      </div>

                      <span
                        className={
                          record.status === 'Present'
                            ? 'rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400'
                            : 'rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400'
                        }
                      >
                        {record.status}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    )}
  </>
)}


        {activePage ==='Settings' && (
          <>
            <PageHeader
              title="Settings"
              subtitle="Manage your attendance preferences."
            />
            <EmptyState
             message="Settings and attendance preferences coming soon."
            />
          </>
        )}
      </main>
    </div>
  )
}

function NavItem({
  icon,
  label,
  active,
  onClick,
}: {
  icon: ReactNode
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm ${
        active
          ? 'bg-red-500/10 text-red-400'
          : 'text-zinc-400 hover:bg-zinc-900'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

function PageHeader({
  title,
  subtitle,
}: {
  title: string
  subtitle: string
}) {
  return (
    <header className="mb-10">
      <p className="text-sm text-zinc-500">UNIVERSITY TRACKER</p>
      <h2 className="mt-2 text-3xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-zinc-500">{subtitle}</p>
    </header>
  )
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
      <p className="text-sm text-zinc-500">{title}</p>
      <p className="mt-3 text-3xl font-semibold">{value}</p>
    </div>
  )
}

function FormField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block text-sm text-zinc-400">
      {label}
      {children}
    </label>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center px-6 text-center">
      <p className="max-w-sm text-sm text-zinc-500">{message}</p>
    </div>
  )
}

export default App
