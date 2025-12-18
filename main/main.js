const { app, BrowserWindow } = require('electron');
const path = require('path');
const WindowManager = require('./WindowManager');
const { createApplicationMenu } = require('./menu');

// Disable hardware acceleration for better compatibility
app.disableHardwareAcceleration();

app.whenReady().then(() => {
  // Initialize window manager
  const windowManager = new WindowManager();

  // Set application menu
  createApplicationMenu(windowManager);

  // Create first window
  windowManager.createWindow();

  // macOS: re-create window when dock icon clicked
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      windowManager.createWindow();
    }
  });
});

// Quit when all windows closed (except macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
