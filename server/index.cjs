const express = require('express')
const Database = require('better-sqlite3')
const path = require('path')

const app = express()
const dbPath = process.env.STILLABSENT_DB_PATH || path.join(__dirname, 'stillabsent.db')
const db = new Database(dbPath)
app.use(express.json())

// Create database tables
db.exec(`
  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    credits TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    courseId INTEGER NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Present', 'Absent')),
    FOREIGN KEY (courseId) REFERENCES courses(id)
  );
`)

// Test API route
app.get('/api', (req, res) => {
  res.json({ message: 'StillAbsent server is running!' })
})
// Get all courses
app.get('/api/courses', (req, res) => {
  const courses = db.prepare(
    'SELECT * FROM courses ORDER BY id DESC'
  ).all()

  res.json(courses)
})
// Add a new course
app.post('/api/courses', (req, res) => {
  const { name, code, credits } = req.body

  if (!name || !code) {
    return res.status(400).json({
      error: 'Course name and code are required'
    })
  }

  const result = db.prepare(`
    INSERT INTO courses (name, code, credits)
    VALUES (?, ?, ?)
  `).run(name, code, credits || '')

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    name,
    code,
    credits: credits || ''
  })
})
// Update an existing course
app.put('/api/courses/:id', (req, res) => {
  const { name, code, credits } = req.body
  const id = Number(req.params.id)

  if (!name || !code) {
    return res.status(400).json({
      error: 'Course name and code are required'
    })
  }

  const result = db.prepare(`
    UPDATE courses
    SET name = ?, code = ?, credits = ?
    WHERE id = ?
  `).run(name, code, credits || '', id)

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Course not found' })
  }

  res.json({ message: 'Course updated successfully' })
})
// Delete a course
app.delete('/api/courses/:id', (req, res) => {
  const id = Number(req.params.id)

  const course = db.prepare(
    'SELECT id FROM courses WHERE id = ?'
  ).get(id)

  if (!course) {
    return res.status(404).json({ error: 'Course not found' })
  }

  const removeCourse = db.transaction(() => {
    db.prepare('DELETE FROM attendance WHERE courseId = ?').run(id)
    db.prepare('DELETE FROM courses WHERE id = ?').run(id)
  })

  removeCourse()

  res.json({ message: 'Course deleted successfully' })
})
// Get all attendance records
app.get('/api/attendance', (req, res) => {
  const records = db.prepare(`
    SELECT * FROM attendance
    ORDER BY date DESC, id DESC
  `).all()

  res.json(records)
})
// Get attendance for a specific date
app.get('/api/attendance/:date', (req, res) => {
  const { date } = req.params

  const records = db.prepare(`
    SELECT * FROM attendance
    WHERE date = ?
    ORDER BY id ASC
  `).all(date)

  res.json(records)
})
// Save attendance for a specific date
app.put('/api/attendance/:date', (req, res) => {
  const { date } = req.params
  const { lectures } = req.body

  if (!Array.isArray(lectures)) {
    return res.status(400).json({
      error: 'Lectures must be an array'
    })
  }

  const saveAttendance = db.transaction(() => {
    db.prepare(
      'DELETE FROM attendance WHERE date = ?'
    ).run(date)

    const insert = db.prepare(`
      INSERT INTO attendance (courseId, date, status)
      VALUES (?, ?, ?)
    `)

    for (const lecture of lectures) {
      if (
        !Number.isInteger(lecture.courseId) ||
        !['Present', 'Absent'].includes(lecture.status)
      ) {
        throw new Error('Invalid attendance record')
      }
const courseExists = db.prepare(
  'SELECT id FROM courses WHERE id = ?'
).get(lecture.courseId)

if (!courseExists) {
  throw new Error('Course not found')
}

insert.run(lecture.courseId, date, lecture.status)
      
    }
  })

  try {
    saveAttendance()
    res.json({ message: 'Attendance saved successfully' })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})
const PORT = 3000

if (process.env.STILLABSENT_PRODUCTION === 'true') {
  const distPath = path.join(__dirname, '../dist')

  app.use(express.static(distPath))

  app.get(/.*/, (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`StillAbsent server running on port ${PORT}`)
})

// Delete attendance for a specific date
app.delete('/api/attendance/:date', (req, res) => {
  const { date } = req.params

  const result = db.prepare(
    'DELETE FROM attendance WHERE date = ?'
  ).run(date)

  res.json({
    message: 'Attendance for this date deleted successfully',
    deleted: result.changes
  })
})