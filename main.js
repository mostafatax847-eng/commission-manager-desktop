const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1000,
    minHeight: 650,
    backgroundColor: "#F4F5F7",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "build", "icon.ico"),
    title: "إدارة عمولات الفواتير",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // إزالة شريط القوائم تمامًا (لا حاجة له فى برنامج إدارة بهذا الشكل)
  Menu.setApplicationMenu(null);

  // تحميل الواجهة من ملف محلي فقط - بدون أي اتصال بالإنترنت أو أي CDN
  mainWindow.loadFile(path.join(__dirname, "app", "index.html"));

  // فتح أي رابط خارجي (لو حصل لاحقًا) فى المتصفح الافتراضي بدلًا من نافذة Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.on("closed", () => { mainWindow = null; });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
