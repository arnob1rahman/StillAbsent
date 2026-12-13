
const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')
const { fork } = require('child_process')

const isDev = !app.isPackaged
let backendProcess

app.setName('StillAbsent')

function startBackend() {
  const dbDirectory = app.getPath('userData')
  const dbPath = path.join(dbDirectory, 'stillabsent.db')

  // Preserve existing database on first launch.
  if (!fs.existsSync(dbPath)) {
    const backupPath = 'D:\\stillabsent-backup.db'

    if (fs.existsSync(backupPath)) {
      fs.copyFileSync(backupPath, dbPath)
    }
  }

  const serverPath = path.join(app.getAppPath(), 'server/index.cjs')

  backendProcess = fork(serverPath, [], {
    env: {
      ...process.env,
      STILLABSENT_DB_PATH: dbPath,
STILLABSENT_PRODUCTION: isDev ? 'false' : 'true',
ELECTRON_RUN_AS_NODE: '1',
    },
    stdio: 'inherit',
  })
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 650,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadURL('http://localhost:3000')
  }
}

async function waitForBackend() {
  for (let i = 0; i < 30; i++) {
    try {
      const response = await fetch('http://127.0.0.1:3000/api/health')

      if (response.ok) {
        return
      }
    } catch (error) {
      // Backend is still starting.
    }

    await new Promise(resolve => setTimeout(resolve, 500))
  }

  throw new Error('StillAbsent backend failed to start')
}

app.whenReady().then(async () => {
  startBackend()

  try {
    await waitForBackend()
    createWindow()
  } catch (error) {
    console.error(error)
    app.quit()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  if (backendProcess) {
    backendProcess.kill()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
