const API_URL = '/api'

// Get all courses
export async function getCourses() {
  const response = await fetch(`${API_URL}/courses`)
  if (!response.ok) throw new Error('Failed to fetch courses')
  return response.json()
}

// Add a course
export async function createCourse(course: {
  name: string
  code: string
  credits: string
}) {
  const response = await fetch(`${API_URL}/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(course),
  })

  if (!response.ok) throw new Error('Failed to create course')
  return response.json()
}

// Update a course
export async function updateCourse(
  id: number,
  course: { name: string; code: string; credits: string }
) {
  const response = await fetch(`${API_URL}/courses/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(course),
  })

  if (!response.ok) throw new Error('Failed to update course')
  return response.json()
}

// Delete a course
export async function deleteCourse(id: number) {
  const response = await fetch(`${API_URL}/courses/${id}`, {
    method: 'DELETE',
  })

  if (!response.ok) throw new Error('Failed to delete course')
  return response.json()
}

// Get all attendance records
export async function getAttendance() {
  const response = await fetch(`${API_URL}/attendance`)
  if (!response.ok) throw new Error('Failed to fetch attendance')
  return response.json()
}

// Save attendance for a date
export async function saveAttendance(
  date: string,
  lectures: { courseId: number; status: 'Present' | 'Absent' }[]
) {
  const response = await fetch(`${API_URL}/attendance/${date}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lectures }),
  })

  if (!response.ok) throw new Error('Failed to save attendance')
  return response.json()
}
// Delete attendance for a specific date
export async function deleteAttendanceForDate(date: string) {
  const response = await fetch(`${API_URL}/attendance/${date}`, {
    method: 'DELETE',
  })

  if (!response.ok) throw new Error('Failed to delete attendance')
  return response.json()
}