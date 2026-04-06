export type { AppLocale } from '@shared/locale';

export const messages = {
  'zh-CN': {
    common: {
      appName: 'CC Switch',
      loading: '加载中',
      activate: '立即切换',
      active: '已启用',
      create: '新建',
      save: '保存',
      reset: '重置',
      delete: '删除',
      edit: '编辑',
      close: '关闭',
      cancel: '取消',
      import: '导入',
      codex: 'Codex',
      claude: 'Claude',
      all: '全部',
      success: '成功',
      failed: '失败',
      locale: '语言',
      english: 'English',
      chinese: '中文',
      idle: '空闲',
      never: '暂无'
    },
    shell: {
      title: '更顺手地切换 Claude 和 Codex 配置',
      subtitle: '保存多套配置，在桌面端一键切换，并同步写入真实本地配置文件。',
      createProfile: '新增配置',
      importProfiles: '导入本地默认配置',
      importMissingProfiles: '导入缺失的本地配置',
      paths: '本机目标路径'
    },
    filters: {
      allProviders: '全部提供方',
      activeProvider: '当前提供方'
    },
    cards: {
      profiles: '配置列表',
      runtime: '当前状态',
      targets: '同步目标',
      empty: '还没有配置。你可以手动新建，也可以导入当前本机已有的 Claude 或 Codex 配置。',
      lastSwitch: '最近一次切换',
      effectiveConfig: '内部快照',
      selected: '当前编辑',
      activeProfile: '当前启用',
      inactiveHint: '点击卡片即可编辑，右侧按钮可立即切换。',
      noActive: '尚未启用任何配置',
      ready: '当前没有失败记录，可以随时切换。',
      totalProfiles: '配置总数',
      activeNow: '当前启用',
      syncStatus: '同步状态',
      noSwitchYet: '还没有切换记录。',
      activeSummary: '{provider} / {name}'
    },
    form: {
      createTitle: '新建配置',
      editTitle: '编辑配置',
      tip: '编辑时会优先读取当前 live 配置；如果该配置已启用，保存后会立即重新同步。',
      validationError: '请先修正表单里的错误项。',
      displayName: '配置名称',
      provider: '目标客户端',
      apiBaseUrl: 'API 请求地址',
      apiKey: 'API Key',
      placeholderName: '例如：公司代理 / 自用账号',
      placeholderUrl: 'https://api.example.com/v1',
      placeholderKey: '请输入或查看当前密钥',
      helper: '密钥会在本地加密保存；编辑时会直接显示当前值，方便核对和修改。',
      claudeJson: 'Claude JSON 配置',
      claudeJsonHelp: '这里保存并回填 Claude 的 settings.json 内容，切换时会自动把 API Key 和 Base URL 写回 env。',
      codexToml: 'Codex TOML 配置',
      codexTomlHelp: '这里保存并回填 Codex 的 config.toml 内容，切换时会自动把自定义 provider 的 Base URL 写回 TOML，并把 Key 写入 auth.json。',
      configSyncHint: '原始 JSON/TOML 用于保留模型、权限和其他高级设置；上方 API Key 与 Base URL 会在同步时覆盖对应认证字段。',
      confirmDeleteTitle: '删除配置',
      confirmDeleteText: '确定删除当前配置吗？这个操作不会回滚已经写入到客户端的文件。',
      resetToNew: '切换为新建表单',
      targetHint: '切换时会直接同步到当前用户目录中的真实配置文件。'
    },
    actions: {
      created: '配置已创建。',
      updated: '配置已更新。',
      deleted: '配置已删除。',
      imported: '已导入本地配置。',
      importUnavailable: '没有发现可导入的缺失本地 Claude 或 Codex 配置。',
      importClaudeUnavailable: '没有发现可导入的本地 Claude 配置。',
      importCodexUnavailable: '没有发现可导入的本地 Codex 配置。',
      importConflict: '当前没有可导入的新配置。',
      deleteProtected: '当前启用的配置不能删除。',
      activateSuccess: '配置已同步到本机客户端。',
      refreshError: '读取桌面状态失败。'
    },
    targets: {
      codexRoot: 'Codex 根目录',
      codexAuth: 'Codex auth.json',
      codexConfig: 'Codex config.toml',
      claudeRoot: 'Claude 根目录',
      claudeSettings: 'Claude settings.json'
    }
  },
  'en-US': {
    common: {
      appName: 'CC Switch',
      loading: 'Loading',
      activate: 'Activate',
      active: 'Active',
      create: 'Create',
      save: 'Save',
      reset: 'Reset',
      delete: 'Delete',
      edit: 'Edit',
      close: 'Close',
      cancel: 'Cancel',
      import: 'Import',
      codex: 'Codex',
      claude: 'Claude',
      all: 'All',
      success: 'Success',
      failed: 'Failed',
      locale: 'Language',
      english: 'English',
      chinese: '中文',
      idle: 'Idle',
      never: 'None yet'
    },
    shell: {
      title: 'Switch Claude and Codex credentials with less friction',
      subtitle:
        'Save multiple profiles, switch them from the desktop, and sync into the real user config files.',
      createProfile: 'New profile',
      importProfiles: 'Import local defaults',
      importMissingProfiles: 'Import missing local profiles',
      paths: 'Local target paths'
    },
    filters: {
      allProviders: 'All providers',
      activeProvider: 'Active provider'
    },
    cards: {
      profiles: 'Profiles',
      runtime: 'Runtime status',
      targets: 'Sync targets',
      empty: 'No profiles yet. Create one manually or import the existing local Claude or Codex configuration.',
      lastSwitch: 'Last switch',
      effectiveConfig: 'Internal snapshot',
      selected: 'Currently editing',
      activeProfile: 'Active profile',
      inactiveHint: 'Click a card to edit it, or use the action button to switch immediately.',
      noActive: 'No active profile yet',
      ready: 'No failure is recorded right now. You can switch at any time.',
      totalProfiles: 'Total profiles',
      activeNow: 'Active now',
      syncStatus: 'Sync status',
      noSwitchYet: 'No switch has been recorded yet.',
      activeSummary: '{provider} / {name}'
    },
    form: {
      createTitle: 'Create profile',
      editTitle: 'Edit profile',
      tip: 'Editing loads the current live configuration first. Saving an active profile immediately re-syncs the live files.',
      validationError: 'Please fix the highlighted fields first.',
      displayName: 'Profile name',
      provider: 'Client target',
      apiBaseUrl: 'API base URL',
      apiKey: 'API key',
      placeholderName: 'Example: Team Proxy / Personal Account',
      placeholderUrl: 'https://api.example.com/v1',
      placeholderKey: 'View or edit the current key',
      helper: 'Keys are encrypted locally, but the editor shows the current value so you can verify and update it.',
      claudeJson: 'Claude JSON config',
      claudeJsonHelp:
        'This stores and reloads the Claude settings.json content. Activation writes the API key and base URL back into env automatically.',
      codexToml: 'Codex TOML config',
      codexTomlHelp:
        'This stores and reloads the Codex config.toml content. Activation writes the custom provider base URL into TOML and the API key into auth.json automatically.',
      configSyncHint:
        'The raw JSON/TOML keeps model, permissions, and other advanced settings. The API key and base URL fields above override the matching auth fields during sync.',
      confirmDeleteTitle: 'Delete profile',
      confirmDeleteText:
        'Delete the current profile? This will not revert files already synced into the client.',
      resetToNew: 'Reset to a new form',
      targetHint: 'Activation syncs directly into the real files inside the current user profile.'
    },
    actions: {
      created: 'Profile created.',
      updated: 'Profile updated.',
      deleted: 'Profile deleted.',
      imported: 'Imported local configuration.',
      importUnavailable: 'No missing local Claude or Codex configuration was available to import.',
      importClaudeUnavailable: 'No local Claude configuration was available to import.',
      importCodexUnavailable: 'No local Codex configuration was available to import.',
      importConflict: 'There is no new local configuration to import.',
      deleteProtected: 'The active profile cannot be deleted.',
      activateSuccess: 'The profile has been synced into the local client.',
      refreshError: 'Unable to read the desktop state.'
    },
    targets: {
      codexRoot: 'Codex root directory',
      codexAuth: 'Codex auth.json',
      codexConfig: 'Codex config.toml',
      claudeRoot: 'Claude root directory',
      claudeSettings: 'Claude settings.json'
    }
  }
} as const;
