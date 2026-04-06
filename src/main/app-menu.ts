import { Menu, type MenuItemConstructorOptions } from 'electron';
import type { AppLocale } from '@shared/locale';

interface MenuCopy {
  app: string;
  about: string;
  file: string;
  closeWindow: string;
  exit: string;
  edit: string;
  undo: string;
  redo: string;
  cut: string;
  copy: string;
  paste: string;
  selectAll: string;
  view: string;
  reload: string;
  forceReload: string;
  toggleDevTools: string;
  actualSize: string;
  zoomIn: string;
  zoomOut: string;
  toggleFullScreen: string;
  language: string;
  chinese: string;
  english: string;
  window: string;
  minimize: string;
  zoomWindow: string;
  bringAllToFront: string;
  help: string;
  version: string;
}

const MENU_COPY: Record<AppLocale, MenuCopy> = {
  'zh-CN': {
    app: 'CC Switch',
    about: '关于 CC Switch',
    file: '文件',
    closeWindow: '关闭窗口',
    exit: '退出',
    edit: '编辑',
    undo: '撤销',
    redo: '重做',
    cut: '剪切',
    copy: '复制',
    paste: '粘贴',
    selectAll: '全选',
    view: '视图',
    reload: '重新加载',
    forceReload: '强制重新加载',
    toggleDevTools: '切换开发者工具',
    actualSize: '实际大小',
    zoomIn: '放大',
    zoomOut: '缩小',
    toggleFullScreen: '切换全屏',
    language: '语言',
    chinese: '中文',
    english: 'English',
    window: '窗口',
    minimize: '最小化',
    zoomWindow: '缩放',
    bringAllToFront: '前置全部窗口',
    help: '帮助',
    version: '版本'
  },
  'en-US': {
    app: 'CC Switch',
    about: 'About CC Switch',
    file: 'File',
    closeWindow: 'Close Window',
    exit: 'Exit',
    edit: 'Edit',
    undo: 'Undo',
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste',
    selectAll: 'Select All',
    view: 'View',
    reload: 'Reload',
    forceReload: 'Force Reload',
    toggleDevTools: 'Toggle Developer Tools',
    actualSize: 'Actual Size',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    toggleFullScreen: 'Toggle Full Screen',
    language: 'Language',
    chinese: '中文',
    english: 'English',
    window: 'Window',
    minimize: 'Minimize',
    zoomWindow: 'Zoom',
    bringAllToFront: 'Bring All to Front',
    help: 'Help',
    version: 'Version'
  }
};

export function installApplicationMenu(options: {
  locale: AppLocale;
  appName: string;
  appVersion: string;
  onSelectLocale: (locale: AppLocale) => void;
}): void {
  const copy = MENU_COPY[options.locale];
  const template: MenuItemConstructorOptions[] = [];

  if (process.platform === 'darwin') {
    template.push({
      label: options.appName || copy.app,
      submenu: [
        { role: 'about', label: copy.about },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit', label: copy.exit }
      ]
    });
  }

  template.push(
    {
      label: copy.file,
      submenu: [
        process.platform === 'darwin'
          ? { role: 'close', label: copy.closeWindow }
          : { role: 'quit', label: copy.exit }
      ]
    },
    {
      label: copy.edit,
      submenu: [
        { role: 'undo', label: copy.undo },
        { role: 'redo', label: copy.redo },
        { type: 'separator' },
        { role: 'cut', label: copy.cut },
        { role: 'copy', label: copy.copy },
        { role: 'paste', label: copy.paste },
        { type: 'separator' },
        { role: 'selectAll', label: copy.selectAll }
      ]
    },
    {
      label: copy.view,
      submenu: [
        { role: 'reload', label: copy.reload },
        { role: 'forceReload', label: copy.forceReload },
        { type: 'separator' },
        { role: 'toggleDevTools', label: copy.toggleDevTools },
        { type: 'separator' },
        { role: 'resetZoom', label: copy.actualSize },
        { role: 'zoomIn', label: copy.zoomIn },
        { role: 'zoomOut', label: copy.zoomOut },
        { type: 'separator' },
        { role: 'togglefullscreen', label: copy.toggleFullScreen }
      ]
    },
    {
      label: copy.language,
      submenu: [
        {
          label: copy.chinese,
          type: 'radio',
          checked: options.locale === 'zh-CN',
          click: () => options.onSelectLocale('zh-CN')
        },
        {
          label: copy.english,
          type: 'radio',
          checked: options.locale === 'en-US',
          click: () => options.onSelectLocale('en-US')
        }
      ]
    },
    {
      label: copy.window,
      submenu: [
        { role: 'minimize', label: copy.minimize },
        { role: 'zoom', label: copy.zoomWindow },
        ...(process.platform === 'darwin'
          ? [
              { type: 'separator' as const },
              { role: 'front' as const, label: copy.bringAllToFront }
            ]
          : [])
      ]
    },
    {
      label: copy.help,
      submenu: [
        {
          label: `${copy.version} ${options.appVersion}`,
          enabled: false
        }
      ]
    }
  );

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
